/**
 * Online meetings (Google Meet, Zoom…) for enquiries and bookings.
 *
 *   Settings → Integrations
 *     GET    /meetings/providers                    providers + this studio's connection to each
 *     POST   /meetings/providers/:provider/connect  OAuth providers: returns the sign-in URL
 *     GET    /meetings/oauth/:provider/callback     the provider sends the browser back here
 *     PUT    /meetings/providers/:provider          credentials providers: save pasted keys
 *     POST   /meetings/providers/:provider/test     live check
 *     DELETE /meetings/providers/:provider          disconnect (revoke + forget)
 *
 *   Scheduling
 *     GET    /meetings?leadId= | ?bookingId= | ?from=&to=
 *     POST   /meetings                              create at the provider, save, notify the client
 *     PATCH  /meetings/:id                          reschedule / rename
 *     DELETE /meetings/:id                          cancel at the provider, notify the client
 *
 *   POST /webhooks/:provider/:connectionId          provider → us (signed; see meetingWebhookRoutes)
 *
 * Tokens and keys never leave the server. A meeting is visible to whoever can
 * see the enquiry or booking it belongs to.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Meeting, Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { config } from "../../config.js";
import { prisma } from "../../db.js";
import { authenticate, ctxOf, guard, type TenantContext } from "../../plugins/auth.js";
import { AppError, badRequest, notFound } from "../../shared/errors.js";
import { can } from "../../shared/permissions.js";
import { audit, bookingWhere, branchWhere } from "../../shared/scope.js";
import { fmtDateTime } from "../../services/format.js";
import { queueMessage, type Recipient } from "../../services/notify.js";
import { signToken, verifyToken } from "../../services/integrations.js";
import {
  PROVIDER_IDS, PROVIDERS, asAppError, connectionData, providerOf, saveConnection, withConnection,
  type ConnectionData, type MeetingInput, type ProviderId,
} from "../../services/meetings/index.js";

const redirectUri = (provider: string) => `${config.appUrl}/api/v1/meetings/oauth/${provider}/callback`;
const webhookUrl = (provider: string, connectionId: string) => `${config.appUrl}/api/v1/webhooks/${provider}/${connectionId}`;

const meetingBody = z
  .object({
    provider: z.enum(PROVIDER_IDS as [ProviderId, ...ProviderId[]]),
    title: z.string().trim().min(2, "Enter a title").max(200),
    agenda: z.string().trim().max(2000).optional().nullable(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    leadId: z.string().optional(),
    bookingId: z.string().optional(),
    /** Extra people to invite (e.g. the photographer), besides the client. */
    guests: z.array(z.string().trim().email("Guest emails must be valid email addresses")).max(20).default([]),
    notifyClient: z.boolean().default(true),
  })
  .refine((b) => !!b.leadId !== !!b.bookingId, "Link the meeting to an enquiry or a booking")
  .refine((b) => b.endsAt > b.startsAt, "The meeting must end after it starts")
  .refine((b) => b.endsAt.getTime() - b.startsAt.getTime() <= 24 * 3600_000, "A meeting can be at most 24 hours long");

const meetingPatch = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    agenda: z.string().trim().max(2000).optional().nullable(),
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().optional(),
    notifyClient: z.boolean().default(true),
  });

/** The enquiry or booking a meeting belongs to, checked against the member's scope. */
async function linkedRecord(ctx: TenantContext, ref: { leadId?: string | null; bookingId?: string | null }) {
  if (ref.leadId) {
    if (!can(ctx.role, "leads.read")) throw new AppError(403, "FORBIDDEN", "You cannot see enquiries");
    const lead = await prisma.lead.findFirst({ where: { id: ref.leadId, organizationId: ctx.orgId, ...branchWhere(ctx) }, select: { id: true, name: true, email: true, phone: true, branchId: true } });
    if (!lead) throw notFound("Enquiry");
    return { kind: "lead" as const, id: lead.id, branchId: lead.branchId, client: { name: lead.name, email: lead.email, phone: lead.phone } as Recipient };
  }
  if (ref.bookingId) {
    if (!can(ctx.role, "bookings.read")) throw new AppError(403, "FORBIDDEN", "You cannot see bookings");
    const b = await prisma.booking.findFirst({ where: { ...bookingWhere(ctx), id: ref.bookingId }, select: { id: true, branchId: true, customer: { select: { name: true, email: true, phone: true } } } });
    if (!b) throw notFound("Booking");
    return { kind: "booking" as const, id: b.id, branchId: b.branchId, client: b.customer as Recipient };
  }
  return null;
}

async function loadMeeting(ctx: TenantContext, id: string) {
  const m = await prisma.meeting.findFirst({ where: { id, organizationId: ctx.orgId } });
  if (!m) throw notFound("Meeting");
  const record = await linkedRecord(ctx, m);
  if (!record) throw notFound("Meeting");
  return { meeting: m, record };
}

/** Zoom's host link signs in as the meeting host, so only schedulers get it. */
const present = (ctx: TenantContext, m: Meeting) => ({ ...m, hostUrl: can(ctx.role, "meetings.manage") ? m.hostUrl : null });

const orgOf = (orgId: string) => prisma.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true, timezone: true } });

function attendees(client: Recipient, guests: string[]) {
  const list = [...(client.email ? [{ email: client.email.toLowerCase(), name: client.name }] : []), ...guests.map((email) => ({ email: email.toLowerCase() }))];
  return list.filter((a, i) => list.findIndex((b) => b.email === a.email) === i);
}

export async function meetingRoutes(app: FastifyInstance) {
  // ─── Connections (Settings → Integrations) ─────────────────────────────────

  app.get("/meetings/providers", { preHandler: guard("meetings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const conns = await prisma.meetingConnection.findMany({ where: { organizationId: ctx.orgId } });
    const admin = can(ctx.role, "organization.settings.manage");
    return {
      data: PROVIDER_IDS.map((id) => {
        const p = PROVIDERS[id];
        const c = conns.find((x) => x.provider === id);
        let form: Record<string, string> | null = null;
        let hasSecret: Record<string, boolean> = {};
        if (c && admin && p.manifest.fields) {
          const d = (() => { try { return connectionData(c); } catch { return null; } })();
          if (d) {
            form = Object.fromEntries(p.manifest.fields.filter((f) => !f.secret).map((f) => [f.key, String(d[f.key] ?? "")]));
            hasSecret = Object.fromEntries(p.manifest.fields.filter((f) => f.secret).map((f) => [f.key, !!d[f.key]]));
          }
        }
        return {
          ...p.manifest,
          available: p.available(),
          connection: c
            ? {
                status: c.status,
                accountEmail: c.accountEmail,
                connectedBy: c.connectedBy,
                updatedAt: c.updatedAt,
                lastError: admin ? c.lastError : null,
                ...(admin ? { form, hasSecret, webhookUrl: p.manifest.webhooks ? webhookUrl(id, c.id) : null } : {}),
              }
            : null,
        };
      }),
    };
  });

  /** OAuth: hand back the provider's sign-in page; the browser goes there. */
  app.post("/meetings/providers/:provider/connect", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const p = providerOf((req.params as { provider: string }).provider);
    if (p.manifest.auth !== "oauth" || !p.authUrl) throw badRequest(`${p.manifest.label} is connected by entering its keys`);
    if (!p.available()) throw badRequest(`${p.manifest.label} is not set up on this server yet (missing OAuth client). See docs/INTEGRATIONS.md.`);
    // Signed and short-lived; binds the callback to this studio and this signed-in user.
    const state = signToken({ o: ctx.orgId, u: req.user!.id, p: p.manifest.id, n: randomBytes(8).toString("hex") }, 600);
    return { data: { url: p.authUrl(state, redirectUri(p.manifest.id)) } };
  });

  app.get("/meetings/oauth/:provider/callback", async (req, reply) => {
    const provider = (req.params as { provider: string }).provider;
    const q = req.query as { code?: string; state?: string; error?: string };
    const back = (result: "connected" | "error", message?: string) =>
      reply.redirect(`/settings?${new URLSearchParams({ meetings: provider, result, ...(message ? { message } : {}) })}`);

    if (q.error) return back("error", q.error === "access_denied" ? "Access was not granted" : q.error);
    const state = q.state ? verifyToken<{ o: string; u: string; p: string }>(q.state) : null;
    if (!state || state.p !== provider || !q.code) return back("error", "The sign-in link expired or was not started from this app. Try again.");
    try {
      await authenticate(req);
    } catch {
      return back("error", "Sign in to the app first, then connect again.");
    }
    // The same person who started the flow must finish it, and still be allowed to.
    const membership = await prisma.membership.findFirst({ where: { userId: req.user!.id, organizationId: state.o, status: "ACTIVE" }, select: { role: true } });
    if (req.user!.id !== state.u || !membership || !can(membership.role, "organization.settings.manage")) return back("error", "You are not allowed to connect integrations for this studio.");

    const p = providerOf(provider);
    try {
      const { data, accountEmail } = await p.exchangeCode!(q.code, redirectUri(provider));
      await saveConnection(state.o, p.manifest.id, data, accountEmail, req.user!.name);
      await prisma.auditLog.create({ data: { organizationId: state.o, actorName: req.user!.name, action: "meetings.connected", entity: "MeetingConnection", entityId: provider } });
      return back("connected");
    } catch (e) {
      req.log.warn({ err: e }, "meeting provider OAuth failed");
      return back("error", (asAppError(p, e) as Error).message.slice(0, 300));
    }
  });

  /** Credentials providers (Zoom): check the keys work, then store them sealed. Empty secrets keep the saved ones. */
  app.put("/meetings/providers/:provider", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const p = providerOf((req.params as { provider: string }).provider);
    if (p.manifest.auth !== "credentials" || !p.connectWithCredentials) throw badRequest(`${p.manifest.label} is connected by signing in`);
    const body = z.record(z.string().trim().max(500)).parse(req.body);

    const existing = await prisma.meetingConnection.findUnique({ where: { organizationId_provider: { organizationId: ctx.orgId, provider: p.manifest.id } } });
    const saved: ConnectionData = existing ? (() => { try { return connectionData(existing); } catch { return {}; } })() : {};
    const fields: Record<string, string> = {};
    for (const f of p.manifest.fields ?? []) {
      const v = body[f.key] || (f.secret ? String(saved[f.key] ?? "") : "");
      if (f.required && !v) throw badRequest(`Enter the ${f.label.toLowerCase()}`);
      fields[f.key] = v;
    }
    let result;
    try {
      result = await p.connectWithCredentials(fields);
    } catch (e) {
      const err = asAppError(p, e);
      throw new AppError(400, "BAD_CREDENTIALS", `${p.manifest.label} did not accept these details: ${err.message}`);
    }
    const conn = await saveConnection(ctx.orgId, p.manifest.id, result.data, result.accountEmail, ctx.actorName);
    await audit(ctx, "meetings.connected", "MeetingConnection", p.manifest.id);
    return { data: { accountEmail: result.accountEmail, webhookUrl: p.manifest.webhooks ? webhookUrl(p.manifest.id, conn.id) : null } };
  });

  app.post("/meetings/providers/:provider/test", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const p = providerOf((req.params as { provider: string }).provider);
    try {
      const who = await withConnection(ctx.orgId, p.manifest.id, (d, prov) => prov.whoami(d));
      return { data: { ok: true, message: `Connected to ${p.manifest.label} as ${who}` } };
    } catch (e) {
      return { data: { ok: false, message: (e as Error).message } };
    }
  });

  app.delete("/meetings/providers/:provider", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const p = providerOf((req.params as { provider: string }).provider);
    const conn = await prisma.meetingConnection.findUnique({ where: { organizationId_provider: { organizationId: ctx.orgId, provider: p.manifest.id } } });
    if (!conn) return { ok: true };
    // Best effort: tell the provider to forget us too. Meetings already created keep working there.
    try {
      if (p.revoke) await p.revoke(connectionData(conn));
    } catch {
      /* keys unreadable or provider unreachable: still forget them here */
    }
    await prisma.meetingConnection.delete({ where: { id: conn.id } });
    await audit(ctx, "meetings.disconnected", "MeetingConnection", p.manifest.id);
    return { ok: true };
  });

  // ─── Meetings ──────────────────────────────────────────────────────────────

  // Signed in is enough here: linkedRecord / the calendar branch check what the member may see.
  app.get("/meetings", { preHandler: guard() }, async (req) => {
    const ctx = ctxOf(req);
    const q = z.object({ leadId: z.string().optional(), bookingId: z.string().optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional(), branchId: z.string().optional() }).parse(req.query);
    if (q.leadId || q.bookingId) {
      await linkedRecord(ctx, q.leadId ? { leadId: q.leadId } : { bookingId: q.bookingId }); // scope check
      const rows = await prisma.meeting.findMany({ where: { organizationId: ctx.orgId, ...(q.leadId ? { leadId: q.leadId } : { bookingId: q.bookingId }) }, orderBy: { startsAt: "desc" }, take: 50 });
      return { data: rows.map((m) => present(ctx, m)) };
    }
    // Calendar view: everything in range the member can see.
    if (!can(ctx.role, "bookings.read")) throw new AppError(403, "FORBIDDEN", "Missing permission: bookings.read");
    if (!q.from || !q.to) throw badRequest("Give from and to");
    const range: Prisma.MeetingWhereInput = { organizationId: ctx.orgId, status: { not: "CANCELLED" }, startsAt: { lt: q.to }, endsAt: { gt: q.from } };
    const visible: Prisma.MeetingWhereInput[] = [{ bookingId: { not: null }, booking: bookingWhere(ctx, q.branchId) }];
    if (can(ctx.role, "leads.read")) visible.push({ leadId: { not: null }, lead: branchWhere(ctx, q.branchId) });
    const rows = await prisma.meeting.findMany({
      where: { ...range, OR: visible },
      include: { lead: { select: { id: true, name: true } }, booking: { select: { id: true, number: true, title: true } } },
      orderBy: { startsAt: "asc" },
      take: 500,
    });
    return { data: rows.map((m) => present(ctx, m)) };
  });

  app.post("/meetings", { preHandler: guard("meetings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = meetingBody.parse(req.body);
    const record = (await linkedRecord(ctx, body))!;
    const org = await orgOf(ctx.orgId);
    const p = providerOf(body.provider);
    const input: MeetingInput = { title: body.title, agenda: body.agenda, startsAt: body.startsAt, endsAt: body.endsAt, timeZone: org.timezone, attendees: attendees(record.client, body.guests) };

    // Create at the provider first: if that fails nothing is saved here.
    const created = await withConnection(ctx.orgId, body.provider, (d, prov) => prov.createMeeting(d, input));
    try {
      const meeting = await prisma.$transaction(async (tx) => {
        const m = await tx.meeting.create({
          data: {
            organizationId: ctx.orgId, branchId: record.branchId, provider: body.provider,
            externalId: created.externalId, joinUrl: created.joinUrl, hostUrl: created.hostUrl ?? null, passcode: created.passcode ?? null,
            title: body.title, agenda: body.agenda ?? null, startsAt: body.startsAt, endsAt: body.endsAt,
            leadId: record.kind === "lead" ? record.id : null, bookingId: record.kind === "booking" ? record.id : null,
            createdByName: ctx.actorName,
          },
        });
        const when = fmtDateTime(body.startsAt, org.timezone);
        if (record.kind === "lead") {
          await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: record.id, type: "MEETING", body: `${p.manifest.label} meeting scheduled for ${when}: ${body.title}`, membershipId: ctx.membershipId } });
        }
        if (body.notifyClient) {
          await queueMessage(tx, ctx.orgId, "meeting.scheduled", record.client, [record.client.name, body.title, when, created.joinUrl, org.name], { entity: "Meeting", entityId: m.id });
        }
        await audit(ctx, "meeting.created", "Meeting", m.id, tx);
        return m;
      });
      return { data: present(ctx, meeting) };
    } catch (e) {
      // Don't leave an orphan meeting in the studio's Zoom / Google calendar.
      await withConnection(ctx.orgId, body.provider, (d, prov) => prov.deleteMeeting(d, created.externalId)).catch(() => undefined);
      throw e;
    }
  });

  app.patch("/meetings/:id", { preHandler: guard("meetings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { meeting: m, record } = await loadMeeting(ctx, (req.params as { id: string }).id);
    if (m.status === "CANCELLED" || m.status === "ENDED") throw badRequest("This meeting is over or cancelled");
    const body = meetingPatch.parse(req.body);
    const startsAt = body.startsAt ?? m.startsAt;
    const endsAt = body.endsAt ?? (body.startsAt ? new Date(startsAt.getTime() + (m.endsAt.getTime() - m.startsAt.getTime())) : m.endsAt);
    if (endsAt <= startsAt) throw badRequest("The meeting must end after it starts");
    const title = body.title ?? m.title;
    const agenda = body.agenda === undefined ? m.agenda : body.agenda;
    const org = await orgOf(ctx.orgId);
    const input: MeetingInput = { title, agenda, startsAt, endsAt, timeZone: org.timezone, attendees: attendees(record.client, []) };

    const updated = await withConnection(ctx.orgId, m.provider, (d, prov) => prov.updateMeeting(d, m.externalId, input));
    const moved = startsAt.getTime() !== m.startsAt.getTime();
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.meeting.update({ where: { id: m.id }, data: { title, agenda, startsAt, endsAt, ...(updated ? { joinUrl: updated.joinUrl } : {}) } });
      if (moved && body.notifyClient) {
        await queueMessage(tx, ctx.orgId, "meeting.scheduled", record.client, [record.client.name, title, fmtDateTime(startsAt, org.timezone), row.joinUrl, org.name], { entity: "Meeting", entityId: m.id });
      }
      if (moved && record.kind === "lead") {
        await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: record.id, type: "MEETING", body: `Meeting “${title}” moved to ${fmtDateTime(startsAt, org.timezone)}`, membershipId: ctx.membershipId } });
      }
      await audit(ctx, "meeting.updated", "Meeting", m.id, tx);
      return row;
    });
    return { data: present(ctx, saved) };
  });

  app.delete("/meetings/:id", { preHandler: guard("meetings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { meeting: m, record } = await loadMeeting(ctx, (req.params as { id: string }).id);
    const notify = (req.query as { notify?: string }).notify !== "0";
    if (m.status === "CANCELLED") return { ok: true };
    if (m.status !== "ENDED") await withConnection(ctx.orgId, m.provider, (d, prov) => prov.deleteMeeting(d, m.externalId));
    const org = await orgOf(ctx.orgId);
    await prisma.$transaction(async (tx) => {
      await tx.meeting.update({ where: { id: m.id }, data: { status: "CANCELLED" } });
      if (notify && m.startsAt > new Date() && m.status === "SCHEDULED") {
        await queueMessage(tx, ctx.orgId, "meeting.cancelled", record.client, [record.client.name, m.title, fmtDateTime(m.startsAt, org.timezone), org.name], { entity: "Meeting", entityId: m.id });
      }
      if (record.kind === "lead") {
        await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: record.id, type: "MEETING", body: `Meeting “${m.title}” cancelled`, membershipId: ctx.membershipId } });
      }
      await audit(ctx, "meeting.cancelled", "Meeting", m.id, tx);
    });
    return { ok: true };
  });
}

/**
 * Provider → app notifications. Kept in their own plugin so the JSON parser can
 * keep the raw body, which the signature is computed over.
 */
export async function meetingWebhookRoutes(app: FastifyInstance) {
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    (req as FastifyRequest & { rawBody?: string }).rawBody = body as string;
    try {
      done(null, body ? JSON.parse(body as string) : {});
    } catch {
      done(new AppError(400, "BAD_JSON", "Body is not valid JSON"), undefined);
    }
  });

  app.post("/webhooks/:provider/:connectionId", async (req, reply) => {
    const { provider, connectionId } = req.params as { provider: string; connectionId: string };
    const p = PROVIDERS[provider as ProviderId];
    const conn = p ? await prisma.meetingConnection.findFirst({ where: { id: connectionId, provider } }) : null;
    if (!p || !conn || !p.verifyWebhook || !p.parseWebhook) return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Unknown webhook" } });

    let data: ConnectionData;
    try {
      data = connectionData(conn);
    } catch {
      return reply.status(410).send({ error: { code: "GONE", message: "Connection unreadable" } });
    }
    const raw = (req as FastifyRequest & { rawBody?: string }).rawBody ?? "";
    if (!p.verifyWebhook(data, raw, req.headers)) return reply.status(401).send({ error: { code: "BAD_SIGNATURE", message: "Signature check failed" } });

    const challenge = p.webhookChallenge?.(data, req.body);
    if (challenge) return challenge;

    for (const change of p.parseWebhook(req.body)) {
      const m = await prisma.meeting.findFirst({ where: { organizationId: conn.organizationId, provider, externalId: change.externalId } });
      if (!m) continue;
      const startsAt = change.startsAt ?? m.startsAt;
      const length = change.durationMinutes ? change.durationMinutes * 60_000 : m.endsAt.getTime() - m.startsAt.getTime();
      // A cancelled or finished meeting never comes back to life from a late "started" event.
      const status = m.status === "CANCELLED" || (m.status === "ENDED" && change.status === "STARTED") ? m.status : change.status ?? m.status;
      await prisma.meeting.update({
        where: { id: m.id },
        data: { status, startsAt, endsAt: new Date(startsAt.getTime() + length), ...(change.title ? { title: change.title } : {}) },
      });
      await prisma.auditLog.create({ data: { organizationId: conn.organizationId, actorName: p.manifest.label, action: `meeting.webhook.${(change.status ?? "updated").toLowerCase()}`, entity: "Meeting", entityId: m.id } });
    }
    return { ok: true };
  });
}
