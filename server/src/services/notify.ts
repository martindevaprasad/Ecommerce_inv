/**
 * Client messages (email + WhatsApp) through a transactional outbox.
 *
 *   1. queueMessage() writes OutboxMessage rows inside the caller's transaction,
 *      so a message exists if and only if the change that caused it committed.
 *   2. The "outbox.deliver" background job sends pending rows and retries
 *      failures with backoff (1, 2, 4, 8 minutes), then marks them FAILED.
 *
 * A channel with no credentials marks its messages SKIPPED rather than failing,
 * so the app works the same before and after the providers are connected.
 */
import type { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { prisma } from "../db.js";
import { integrationsFor, mailReady, whatsappReady, type MailCfg, type WhatsAppCfg } from "./integrations.js";
import { NOTIFY_EVENTS, type NotifyChannel, type NotifyEvent, type NotifySettings } from "../shared/domain.js";

type Tx = Prisma.TransactionClient;

export interface Recipient {
  name: string;
  email?: string | null;
  phone?: string | null;
}

export interface Attachment {
  filename: string;
  /** Base64 without the data: prefix. */
  content: string;
  contentType?: string;
}

const MAX_ATTEMPTS = 5;

/** Digits only, with the studio's default country code added to bare 10-digit numbers. */
export function toE164(phone: string, countryCode = "91") {
  let d = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10) d = countryCode.replace(/\D/g, "") + d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

const firstName = (n: string) => n.trim().split(/\s+/)[0] || "there";

/**
 * Message wording per event. `p` is the ordered parameter list documented in
 * NOTIFY_EVENTS — the same values fill the WhatsApp template variables.
 */
const COPY: Record<NotifyEvent, (p: string[], studio: string) => { subject: string; body: string }> = {
  "quotation.sent": (p, s) => ({ subject: `Your quotation ${p[2]} from ${s}`, body: `Thank you for considering ${s}. Your quotation ${p[2]} for ${p[3]} is attached. It is valid until ${p[4]}.\n\nReply to this message if you would like any changes.` }),
  "booking.confirmed": (p, s) => ({ subject: `Booking confirmed — ${p[1]}`, body: `Your booking "${p[1]}" with ${s} is confirmed for ${p[2]}.\n\nWe will be in touch before the day to confirm the timeline.` }),
  "payment.received": (p, s) => ({ subject: `Payment received — receipt ${p[2]}`, body: `We have received your payment of ${p[1]}. Receipt number: ${p[2]}.\nBalance due: ${p[3]}.\n\nThank you — ${s}` }),
  "event.reminder": (p, s) => ({ subject: `Reminder: ${p[1]} tomorrow`, body: `A reminder that ${p[1]} is on ${p[2]}${p[3] ? ` at ${p[3]}` : ""}. Our team will arrive ahead of time.\n\nSee you there — ${s}` }),
  "gallery.proofing": (p, s) => ({ subject: `Your photos are ready for selection — ${p[1]}`, body: `Your photos from "${p[1]}" are ready. Please share your selections with us so we can start the final edit.\n\n— ${s}` }),
  "gallery.published": (p, s) => ({ subject: `Your final gallery is ready — ${p[1]}`, body: `Your final gallery "${p[1]}" has been delivered. Thank you for choosing ${s}.` }),
  "meeting.scheduled": (p, s) => ({ subject: `Online meeting: ${p[1]} — ${p[2]}`, body: `${s} has scheduled an online meeting with you: "${p[1]}" on ${p[2]}.\n\nJoin here: ${p[3]}\n\nReply to this message if the time does not suit you.` }),
  "meeting.reminder": (p, s) => ({ subject: `Starting soon: ${p[1]}`, body: `A reminder that "${p[1]}" starts at ${p[2]}.\n\nJoin here: ${p[3]}\n\n— ${s}` }),
  "meeting.cancelled": (p, s) => ({ subject: `Meeting cancelled — ${p[1]}`, body: `The online meeting "${p[1]}" on ${p[2]} has been cancelled. We will be in touch to find another time.\n\n— ${s}` }),
  "invoice.overdue": (p, s) => ({ subject: `Payment reminder — invoice ${p[1]}`, body: `This is a gentle reminder that ${p[2]} is due on invoice ${p[1]} (due date ${p[3]}).\n\nPlease ignore this message if you have already paid. — ${s}` }),
};

export function renderMessage(event: NotifyEvent, params: string[], studio: string) {
  const { subject, body } = COPY[event](params, studio);
  return { subject, body: `Hi ${firstName(params[0] ?? "")},\n\n${body}` };
}

export function parseNotifySettings(raw: string | null | undefined): NotifySettings {
  try {
    return raw ? (JSON.parse(raw) as NotifySettings) : {};
  } catch {
    return {};
  }
}

/**
 * Queue one message per channel the client can be reached on. Returns how many
 * rows were written. `once` skips events already queued for the same entity
 * (used by reminder jobs so a reminder is never sent twice).
 */
export async function queueMessage(
  tx: Tx,
  orgId: string,
  event: NotifyEvent,
  to: Recipient,
  params: string[],
  opts: { entity?: string; entityId?: string; attachment?: Attachment; once?: boolean; channels?: NotifyChannel[] } = {},
) {
  const org = await tx.organization.findUnique({ where: { id: orgId }, select: { name: true, notifySettings: true } });
  if (!org) return 0;
  const settings = parseNotifySettings(org.notifySettings)[event] ?? {};
  const { subject, body } = renderMessage(event, params, org.name);

  const targets: { channel: NotifyChannel; address: string }[] = [];
  const want = (ch: NotifyChannel) => (!opts.channels || opts.channels.includes(ch)) && settings[ch] !== false;
  if (to.email && want("EMAIL")) targets.push({ channel: "EMAIL", address: to.email.toLowerCase() });
  const phone = to.phone ? toE164(to.phone, (await integrationsFor(orgId)).whatsapp.defaultCountryCode) : null;
  if (phone && want("WHATSAPP")) targets.push({ channel: "WHATSAPP", address: phone });

  let written = 0;
  for (const t of targets) {
    if (opts.once && opts.entityId && (await tx.outboxMessage.count({ where: { entityId: opts.entityId, event, channel: t.channel } }))) continue;
    await tx.outboxMessage.create({
      data: {
        organizationId: orgId,
        channel: t.channel,
        event,
        toAddress: t.address,
        toName: to.name,
        subject,
        body,
        payload: JSON.stringify({ params, ...(t.channel === "EMAIL" && opts.attachment ? { attachment: opts.attachment } : {}) }),
        entity: opts.entity,
        entityId: opts.entityId,
      },
    });
    written++;
  }
  return written;
}

// ─── Delivery ────────────────────────────────────────────────────────────────

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// One SMTP transport per distinct set of credentials, reused across sends.
const transports = new Map<string, import("nodemailer").Transporter>();
async function mailer(c: MailCfg) {
  const id = createHash("sha1").update([c.host, c.port, c.secure, c.user, c.pass].join("|")).digest("hex");
  let transport = transports.get(id);
  if (!transport) {
    const nodemailer = await import("nodemailer");
    if (transports.size > 100) transports.clear();
    transport = nodemailer.createTransport({
      host: c.host,
      port: c.port,
      secure: c.secure,
      connectionTimeout: 15_000,
      ...(c.user ? { auth: { user: c.user, pass: c.pass } } : {}),
    });
    transports.set(id, transport);
  }
  return transport;
}

export async function sendEmail(c: MailCfg, to: string, subject: string, body: string, attachment?: Attachment) {
  const t = await mailer(c);
  await t.sendMail({
    from: c.from,
    to,
    replyTo: c.replyTo,
    subject,
    text: body,
    html: `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.6;color:#1f2330">${escapeHtml(body).replace(/\n/g, "<br>")}</div>`,
    attachments: attachment ? [{ filename: attachment.filename, content: Buffer.from(attachment.content, "base64"), contentType: attachment.contentType ?? "application/pdf" }] : [],
  });
}

/** Sends an approved template message. `params` fill {{1}}, {{2}}… of the template body, in order. */
export async function sendWhatsAppTemplate(w: WhatsAppCfg, to: string, template: string, params: string[]) {
  const res = await fetch(`https://graph.facebook.com/${w.apiVersion}/${w.phoneNumberId}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${w.accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: template,
        language: { code: w.language },
        // Template variables cannot contain newlines or tabs.
        components: params.length ? [{ type: "body", parameters: params.map((text) => ({ type: "text", text: String(text).replace(/\s+/g, " ").trim() || "-" })) }] : [],
      },
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { message?: string; code?: number } } | null;
    throw new Error(`WhatsApp ${res.status}: ${data?.error?.message ?? res.statusText}${data?.error?.code ? ` (code ${data.error.code})` : ""}`);
  }
}

export const whatsappTemplateFor = (event: NotifyEvent, prefix = "") => prefix + NOTIFY_EVENTS[event].template;

/** Send up to `limit` due messages. Safe to call repeatedly and from several instances. */
export async function deliverOutbox(limit = 25) {
  const due = await prisma.outboxMessage.findMany({ where: { status: "PENDING", scheduledAt: { lte: new Date() } }, orderBy: { scheduledAt: "asc" }, take: limit });
  const tally = { sent: 0, failed: 0, skipped: 0, retrying: 0 };
  for (const m of due) {
    // Claim the row first so a second runner cannot send it too.
    const claimed = await prisma.outboxMessage.updateMany({ where: { id: m.id, status: "PENDING", attempts: m.attempts }, data: { attempts: m.attempts + 1 } });
    if (!claimed.count) continue;

    // Each studio sends through its own connection.
    const cfg = await integrationsFor(m.organizationId);
    const configured = m.channel === "EMAIL" ? mailReady(cfg.mail) : whatsappReady(cfg.whatsapp);
    if (!configured) {
      await prisma.outboxMessage.update({ where: { id: m.id }, data: { status: "SKIPPED", lastError: `${m.channel === "EMAIL" ? "Email" : "WhatsApp"} is not connected`, payload: stripAttachment(m.payload) } });
      tally.skipped++;
      continue;
    }
    try {
      const payload = (m.payload ? JSON.parse(m.payload) : {}) as { params?: string[]; attachment?: Attachment };
      if (m.channel === "EMAIL") await sendEmail(cfg.mail, m.toAddress, m.subject ?? "", m.body, payload.attachment);
      else await sendWhatsAppTemplate(cfg.whatsapp, m.toAddress, whatsappTemplateFor(m.event as NotifyEvent, cfg.whatsapp.templatePrefix), payload.params ?? []);
      await prisma.outboxMessage.update({ where: { id: m.id }, data: { status: "SENT", sentAt: new Date(), lastError: null, payload: stripAttachment(m.payload) } });
      tally.sent++;
    } catch (err) {
      const attempts = m.attempts + 1;
      const giveUp = attempts >= MAX_ATTEMPTS;
      await prisma.outboxMessage.update({
        where: { id: m.id },
        data: {
          status: giveUp ? "FAILED" : "PENDING",
          lastError: String((err as Error).message ?? err).slice(0, 500),
          scheduledAt: new Date(Date.now() + 2 ** (attempts - 1) * 60_000),
          ...(giveUp ? { payload: stripAttachment(m.payload) } : {}),
        },
      });
      giveUp ? tally.failed++ : tally.retrying++;
    }
  }
  return tally;
}

/** Attachments are only needed until the message is sent; drop them to keep the table small. */
function stripAttachment(payload: string | null) {
  if (!payload || !payload.includes('"attachment"')) return payload;
  try {
    const { attachment: _drop, ...rest } = JSON.parse(payload);
    return JSON.stringify(rest);
  } catch {
    return payload;
  }
}
