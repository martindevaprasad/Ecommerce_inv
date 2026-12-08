/**
 * Integrations and operations: connecting photo storage, email and WhatsApp,
 * the message log, and background jobs.
 *
 * Keys entered here are encrypted before they are stored and are never sent
 * back to the browser — the API only says whether each secret is set.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { config } from "../../config.js";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { NOTIFY_EVENTS, NOTIFY_EVENT_KEYS } from "../../shared/domain.js";
import { AppError, badRequest, notFound } from "../../shared/errors.js";
import { audit } from "../../shared/scope.js";
import { JOBS, jobStatus, runDueJobs } from "../../services/jobs.js";
import { parseNotifySettings, sendEmail, sendWhatsAppTemplate, toE164, whatsappTemplateFor } from "../../services/notify.js";
import { Storage } from "../../services/storage.js";
import {
  INTEGRATION_KINDS, SECRET_FIELD, assertPublicHost, encryptionKeySet, integrationsFor, mailReady, removeIntegration, saveIntegration, whatsappReady,
  type IntegrationKind, type MailCfg, type StorageCfg, type WhatsAppCfg,
} from "../../services/integrations.js";

const blank = (v: unknown) => (typeof v === "string" && !v.trim() ? undefined : v);
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const httpsUrl = (label: string) =>
  z.preprocess(
    blank,
    z.string().trim().max(300).url(`${label} must be a full address starting with https://`).refine((u) => /^https:\/\//i.test(u) || (!config.isProd && /^http:\/\//i.test(u)), `${label} must start with https://`).transform((u) => u.replace(/\/+$/, "")).optional(),
  );

/** What each integration accepts. The secret may be left out to keep the one already saved. */
const BODY = {
  storage: z.object({
    endpoint: httpsUrl("Endpoint"),
    region: z.preprocess(blank, z.string().trim().max(40).regex(/^[a-z0-9-]+$/i, "Region looks wrong — e.g. auto or ap-south-1").default("auto")),
    bucket: z.string().trim().min(3, "Enter the bucket name").max(63).regex(/^[a-z0-9][a-z0-9.-]+$/, "Bucket names use lowercase letters, numbers, dots and hyphens"),
    accessKeyId: z.string().trim().min(4, "Enter the access key ID").max(200),
    secretAccessKey: text(400),
    publicUrl: httpsUrl("Public URL"),
    forcePathStyle: z.boolean().default(false),
  }),
  email: z.object({
    host: z.string().trim().min(3, "Enter the SMTP host").max(200).regex(/^[a-z0-9.-]+$/i, "SMTP host should be a server name like smtp.zeptomail.in"),
    port: z.coerce.number().int().min(1).max(65535).default(587),
    secure: z.boolean().default(false),
    user: text(200),
    pass: text(400),
    from: z.string().trim().min(5, "Enter the From address").max(200).regex(/[^@\s<]+@[^@\s>]+\.[^@\s>]+/, "From must contain an email address, e.g. Venus Studio <hello@venusstudio.in>"),
    replyTo: z.preprocess(blank, z.string().trim().email("Reply-to must be an email address").max(200).optional()),
  }),
  whatsapp: z.object({
    phoneNumberId: z.string().trim().regex(/^\d{6,25}$/, "The phone number ID is a long number from Meta's API Setup page — not the phone number itself"),
    accessToken: text(1000),
    apiVersion: z.preprocess(blank, z.string().trim().regex(/^v\d{1,2}\.\d$/, "API version looks like v21.0").default("v21.0")),
    language: z.preprocess(blank, z.string().trim().regex(/^[a-z]{2}(_[A-Z]{2})?$/, "Language code looks like en, en_US or ta").default("en")),
    defaultCountryCode: z.preprocess(blank, z.string().trim().regex(/^\d{1,4}$/, "Country code is digits only, e.g. 91").default("91")),
    templatePrefix: z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().max(30).regex(/^[a-z0-9_]*$/, "Prefix uses lowercase letters, numbers and underscores").default("")),
  }),
} as const;

export async function integrationRoutes(app: FastifyInstance) {
  app.get("/integrations", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { notifySettings: true } });
    const since = new Date(Date.now() - 30 * 86400_000);
    const counts = await prisma.outboxMessage.groupBy({ by: ["status"], where: { organizationId: ctx.orgId, createdAt: { gte: since } }, _count: true });
    const cfg = await integrationsFor(ctx.orgId);
    // Form values are only echoed for settings saved in the app; server-level defaults stay on the server.
    const saved = (kind: IntegrationKind) => cfg.source[kind] === "app";
    const meta = (kind: IntegrationKind) => ({ source: cfg.source[kind], savedAt: cfg.savedAt[kind]?.at ?? null, savedBy: cfg.savedAt[kind]?.by ?? null, unreadable: cfg.unreadable.includes(kind) });
    const s = cfg.storage, m = cfg.mail, w = cfg.whatsapp;
    return {
      data: {
        storage: {
          ...new Storage(s).info(), ...meta("storage"), hasSecret: saved("storage") && !!s.secretAccessKey,
          form: saved("storage") ? { endpoint: s.endpoint ?? "", region: s.region, bucket: s.bucket ?? "", accessKeyId: s.accessKeyId ?? "", publicUrl: s.publicUrl ?? "", forcePathStyle: s.forcePathStyle } : null,
        },
        email: {
          configured: mailReady(m), host: mailReady(m) ? m.host! : null, from: m.from ?? null, ...meta("email"), hasSecret: saved("email") && !!m.pass,
          form: saved("email") ? { host: m.host ?? "", port: m.port, secure: m.secure, user: m.user ?? "", from: m.from ?? "", replyTo: m.replyTo ?? "" } : null,
        },
        whatsapp: {
          configured: whatsappReady(w), phoneNumberId: whatsappReady(w) ? w.phoneNumberId! : null, language: w.language, templatePrefix: w.templatePrefix, ...meta("whatsapp"), hasSecret: saved("whatsapp") && !!w.accessToken,
          form: saved("whatsapp") ? { phoneNumberId: w.phoneNumberId ?? "", apiVersion: w.apiVersion, language: w.language, defaultCountryCode: w.defaultCountryCode, templatePrefix: w.templatePrefix } : null,
        },
        encryptionKeySet,
        notifySettings: parseNotifySettings(org.notifySettings),
        events: NOTIFY_EVENT_KEYS.map((key) => ({ key, label: NOTIFY_EVENTS[key].label, template: whatsappTemplateFor(key, w.templatePrefix), params: NOTIFY_EVENTS[key].params })),
        messages30d: Object.fromEntries(counts.map((c) => [c.status, c._count])),
        jobs: { mode: config.jobs.inProcess ? "in-process" : "cron", cronConfigured: !!config.jobs.cronSecret, list: await jobStatus() },
      },
    };
  });

  /** Save one integration's settings. Leave the secret empty to keep the one already saved. */
  app.put("/integrations/:kind", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const kind = (req.params as { kind: string }).kind as IntegrationKind;
    if (!INTEGRATION_KINDS.includes(kind)) throw notFound("Integration");
    const body = BODY[kind].parse(req.body) as Record<string, unknown>;

    const current = await integrationsFor(ctx.orgId);
    const secretField = SECRET_FIELD[kind];
    const existing = current.source[kind] === "app" ? ((kind === "storage" ? current.storage : kind === "email" ? current.mail : current.whatsapp) as unknown as Record<string, unknown>)[secretField] : undefined;
    const secret = (body[secretField] as string | undefined) ?? (existing as string | undefined);

    if (kind === "storage") {
      const b = body as Partial<StorageCfg>;
      if (!secret) throw badRequest("Enter the secret access key");
      if (b.endpoint) assertPublicHost(new URL(b.endpoint).hostname, "Endpoint");
    } else if (kind === "email") {
      const b = body as Partial<MailCfg>;
      assertPublicHost(b.host!, "SMTP host");
      if (b.user && !secret) throw badRequest("Enter the SMTP password");
      if (b.port === 465) b.secure = true; // port 465 is always implicit TLS
    } else if (!secret) throw badRequest("Enter the access token");

    await saveIntegration(ctx.orgId, kind, { ...body, [secretField]: secret }, ctx.actorName);
    await audit(ctx, "integration.saved", "Integration", kind);
    return { ok: true };
  });

  /** Disconnect: forget the saved keys. The deployment default (if any) applies again. */
  app.delete("/integrations/:kind", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const kind = (req.params as { kind: string }).kind as IntegrationKind;
    if (!INTEGRATION_KINDS.includes(kind)) throw notFound("Integration");
    if (await removeIntegration(ctx.orgId, kind)) await audit(ctx, "integration.removed", "Integration", kind);
    return { ok: true };
  });

  /** Live connection check: reach the bucket, or send a test message to the address given. */
  app.post("/integrations/test", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = z.object({ target: z.enum(["storage", "email", "whatsapp"]), to: z.string().trim().optional() }).parse(req.body);
    const cfg = await integrationsFor(ctx.orgId);
    if (body.target === "storage") return { data: await new Storage(cfg.storage).check() };
    try {
      if (body.target === "email") {
        if (!mailReady(cfg.mail)) return { data: { ok: false, message: "Email is not connected yet — enter the SMTP details and save" } };
        if (!body.to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.to)) throw badRequest("Enter an email address to send the test to");
        const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { name: true } });
        await sendEmail(cfg.mail, body.to, `Test email from ${org.name}`, `This is a test message from ${org.name}.\n\nIf you can read this, outgoing email is working.`);
        return { data: { ok: true, message: `Test email sent to ${body.to}` } };
      }
      if (!whatsappReady(cfg.whatsapp)) return { data: { ok: false, message: "WhatsApp is not connected yet — enter the phone number ID and access token, then save" } };
      const to = body.to ? toE164(body.to, cfg.whatsapp.defaultCountryCode) : null;
      if (!to) throw badRequest("Enter a mobile number with country code");
      // "hello_world" is the template Meta pre-approves on every new WhatsApp Business account (English, US).
      await sendWhatsAppTemplate({ ...cfg.whatsapp, language: "en_US" }, to, "hello_world", []);
      return { data: { ok: true, message: `Test message ("hello_world" template) sent to +${to}` } };
    } catch (err) {
      if (err instanceof AppError) throw err;
      return { data: { ok: false, message: String((err as Error).message ?? err).slice(0, 300) } };
    }
  });

  app.get("/outbox", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { status?: string };
    const rows = await prisma.outboxMessage.findMany({
      where: { organizationId: ctx.orgId, ...(q.status ? { status: q.status } : {}) },
      select: { id: true, channel: true, event: true, toAddress: true, toName: true, subject: true, status: true, attempts: true, lastError: true, createdAt: true, sentAt: true },
      orderBy: { createdAt: "desc" },
      take: 60,
    });
    return { data: rows };
  });

  app.post("/outbox/:id/retry", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const r = await prisma.outboxMessage.updateMany({ where: { id, organizationId: ctx.orgId, status: { in: ["FAILED", "SKIPPED"] } }, data: { status: "PENDING", attempts: 0, lastError: null, scheduledAt: new Date() } });
    if (!r.count) throw notFound("Message");
    return { ok: true };
  });

  app.post("/jobs/run", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { name } = z.object({ name: z.string().optional() }).parse(req.body ?? {});
    if (name && !JOBS.some((j) => j.name === name)) throw notFound("Job");
    const results = await runDueJobs(name ? [name] : JOBS.map((j) => j.name));
    await audit(ctx, "jobs.run", "Job", name ?? "all");
    return { data: results };
  });

  /**
   * Scheduler entry point for serverless deployments. Point any cron service
   * (Vercel Cron, GitHub Actions, cron-job.org, an uptime pinger) at this URL
   * with "Authorization: Bearer <CRON_SECRET>". Runs whichever jobs are due.
   */
  app.get("/jobs/cron", async (req) => {
    const secret = config.jobs.cronSecret;
    if (!secret) throw new AppError(503, "NOT_CONFIGURED", "Set CRON_SECRET to enable the cron endpoint");
    const header = req.headers.authorization ?? "";
    const given = header.startsWith("Bearer ") ? header.slice(7) : String((req.query as { key?: string }).key ?? "");
    if (given !== secret) throw new AppError(401, "UNAUTHENTICATED", "Invalid cron secret");
    const results = await runDueJobs();
    return { ok: true, ran: results.map((r) => ({ name: r.name, ok: r.ok })) };
  });
}
