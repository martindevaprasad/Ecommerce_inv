/**
 * Background jobs without extra infrastructure.
 *
 * The original design called for Redis + BullMQ. This app deploys to Vercel
 * (no long-lived worker) on a single PostgreSQL database, so jobs are plain
 * functions scheduled from the database instead:
 *
 *   - JobRun records each run; a job is "due" when its interval has passed
 *     since the last run, and a run in flight blocks a second one.
 *   - Local / VM / container deployments: startScheduler() ticks every minute.
 *   - Serverless: an external cron calls GET /api/v1/jobs/cron (CRON_SECRET).
 *
 * Every job is idempotent, so a missed or repeated tick is harmless.
 */
import { prisma } from "../db.js";
import { deliverOutbox, queueMessage } from "./notify.js";
import { fmtDate, fmtDateTime, inr } from "./format.js";

interface Job {
  name: string;
  description: string;
  everyMinutes: number;
  run: () => Promise<Record<string, number>>;
}

const DAY = 86400_000;

export const JOBS: Job[] = [
  {
    name: "outbox.deliver",
    description: "Send queued email and WhatsApp messages, retrying failures",
    everyMinutes: 1,
    run: () => deliverOutbox(40),
  },
  {
    name: "invoices.overdue",
    description: "Mark unpaid invoices overdue, open a follow-up task and queue a balance reminder",
    everyMinutes: 60,
    async run() {
      const now = new Date();
      const late = await prisma.invoice.findMany({
        where: { status: { in: ["ISSUED", "PARTIAL"] }, dueDate: { lt: now }, booking: { status: { not: "CANCELLED" } } },
        include: { customer: true, booking: { select: { id: true, title: true, branchId: true } } },
        take: 200,
      });
      let tasks = 0;
      let reminders = 0;
      for (const inv of late) {
        await prisma.$transaction(async (tx) => {
          await tx.invoice.update({ where: { id: inv.id }, data: { status: "OVERDUE" } });
          const open = await tx.task.count({ where: { bookingId: inv.bookingId, type: "PAYMENT_FOLLOWUP", status: { not: "DONE" } } });
          if (!open) {
            await tx.task.create({
              data: { organizationId: inv.organizationId, branchId: inv.booking.branchId, bookingId: inv.bookingId, title: `Collect balance — ${inv.booking.title}`, type: "PAYMENT_FOLLOWUP", priority: "HIGH", dueDate: new Date(now.getTime() + DAY) },
            });
            tasks++;
          }
          reminders += await queueMessage(
            tx,
            inv.organizationId,
            "invoice.overdue",
            inv.customer,
            [inv.customer.name, inv.number, inr(inv.total - inv.amountPaid), fmtDate(inv.dueDate)],
            { entity: "Invoice", entityId: inv.id, once: true },
          );
        });
      }
      return { markedOverdue: late.length, tasks, reminders };
    },
  },
  {
    name: "events.reminder",
    description: "Remind clients the day before each event",
    everyMinutes: 60,
    async run() {
      const from = new Date();
      const to = new Date(from.getTime() + 36 * 3600_000);
      const events = await prisma.bookingEvent.findMany({
        where: { startsAt: { gte: from, lte: to }, booking: { status: { in: ["CONFIRMED", "SCHEDULED"] } } },
        include: { booking: { include: { customer: true } } },
        take: 200,
      });
      let reminders = 0;
      for (const ev of events) {
        reminders += await queueMessage(
          prisma,
          ev.organizationId,
          "event.reminder",
          ev.booking.customer,
          [ev.booking.customer.name, ev.name === ev.booking.eventType ? ev.booking.title : `${ev.name} (${ev.booking.title})`, fmtDateTime(ev.startsAt), ev.venue ?? ""],
          { entity: "BookingEvent", entityId: ev.id, once: true },
        );
      }
      return { events: events.length, reminders };
    },
  },
  {
    name: "meetings.reminder",
    description: "Send the join link to clients about an hour before each online meeting",
    everyMinutes: 10,
    async run() {
      const now = Date.now();
      const meetings = await prisma.meeting.findMany({
        // Skip meetings booked at short notice: the client just got the invite.
        where: { status: "SCHEDULED", startsAt: { gte: new Date(now), lte: new Date(now + 75 * 60_000) }, createdAt: { lte: new Date(now - 2 * 3600_000) } },
        include: {
          organization: { select: { timezone: true } },
          lead: { select: { name: true, email: true, phone: true } },
          booking: { select: { customer: { select: { name: true, email: true, phone: true } } } },
        },
        take: 200,
      });
      let reminders = 0;
      for (const m of meetings) {
        const client = m.lead ?? m.booking?.customer;
        if (!client) continue;
        reminders += await queueMessage(prisma, m.organizationId, "meeting.reminder", client, [client.name, m.title, fmtDateTime(m.startsAt, m.organization.timezone), m.joinUrl], {
          entity: "Meeting",
          entityId: m.id,
          once: true,
        });
      }
      return { meetings: meetings.length, reminders };
    },
  },
  {
    name: "leads.followup",
    description: "Open a call task for every enquiry whose follow-up date has passed",
    everyMinutes: 60,
    async run() {
      const leads = await prisma.lead.findMany({
        where: { status: { notIn: ["WON", "LOST"] }, archivedAt: null, nextFollowUp: { lt: new Date() } },
        select: { id: true, name: true, organizationId: true, branchId: true, assignedToId: true, priority: true },
        take: 300,
      });
      let tasks = 0;
      for (const l of leads) {
        const title = `Follow up with ${l.name}`;
        const open = await prisma.task.count({ where: { organizationId: l.organizationId, title, type: "CALL", status: { not: "DONE" } } });
        if (open) continue;
        await prisma.task.create({ data: { organizationId: l.organizationId, branchId: l.branchId, title, type: "CALL", priority: l.priority, dueDate: new Date(), assigneeId: l.assignedToId } });
        tasks++;
      }
      return { overdueLeads: leads.length, tasks };
    },
  },
  {
    name: "quotations.expire",
    description: "Mark sent quotations as expired once their validity date passes",
    everyMinutes: 360,
    async run() {
      const r = await prisma.quotation.updateMany({ where: { status: "SENT", validUntil: { lt: new Date() } }, data: { status: "EXPIRED" } });
      return { expired: r.count };
    },
  },
  {
    name: "galleries.expire",
    description: "Archive published galleries whose share link has expired",
    everyMinutes: 720,
    async run() {
      const r = await prisma.gallery.updateMany({ where: { status: "PUBLISHED", expiresAt: { lt: new Date() } }, data: { status: "ARCHIVED" } });
      return { archived: r.count };
    },
  },
  {
    name: "housekeeping",
    description: "Delete expired sign-in sessions, old job logs, unfinished uploads and delivered messages older than 90 days",
    everyMinutes: 1440,
    async run() {
      // Uploads that never finished leave an UPLOADING row behind.
      const stale = await prisma.mediaAsset.deleteMany({ where: { status: "UPLOADING", createdAt: { lt: new Date(Date.now() - DAY) } } });
      const [sessions, runs, messages] = await Promise.all([
        prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
        prisma.jobRun.deleteMany({ where: { startedAt: { lt: new Date(Date.now() - 14 * DAY) } } }),
        prisma.outboxMessage.deleteMany({ where: { status: { in: ["SENT", "SKIPPED"] }, createdAt: { lt: new Date(Date.now() - 90 * DAY) } } }),
      ]);
      return { sessions: sessions.count, jobRuns: runs.count, messages: messages.count, staleUploads: stale.count };
    },
  },
];

/** A run that never finished (crash, timeout) stops blocking after this long. */
const STALE_MS = 10 * 60_000;

async function runJob(job: Job) {
  const run = await prisma.jobRun.create({ data: { name: job.name } });
  try {
    const result = await job.run();
    await prisma.jobRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), ok: true, result: JSON.stringify(result) } });
    return { name: job.name, ok: true, result };
  } catch (err) {
    const message = String((err as Error).message ?? err).slice(0, 500);
    await prisma.jobRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), ok: false, result: message } }).catch(() => undefined);
    return { name: job.name, ok: false, result: message };
  }
}

/**
 * Run every job whose interval has elapsed. `only` forces the named jobs to
 * run now regardless of schedule (the "Run now" button).
 */
export async function runDueJobs(only?: string[]) {
  const out: { name: string; ok: boolean; result: unknown }[] = [];
  for (const job of JOBS) {
    if (only && !only.includes(job.name)) continue;
    const last = await prisma.jobRun.findFirst({ where: { name: job.name }, orderBy: { startedAt: "desc" } });
    if (last) {
      const age = Date.now() - last.startedAt.getTime();
      if (!last.finishedAt && age < STALE_MS) continue; // still running elsewhere
      // Half a minute of slack so a cron that fires slightly early still runs the job.
      if (!only && age < job.everyMinutes * 60_000 - 30_000) continue;
    }
    out.push(await runJob(job));
  }
  return out;
}

export async function jobStatus() {
  return Promise.all(
    JOBS.map(async (j) => {
      const last = await prisma.jobRun.findFirst({ where: { name: j.name, finishedAt: { not: null } }, orderBy: { startedAt: "desc" } });
      return { name: j.name, description: j.description, everyMinutes: j.everyMinutes, lastRunAt: last?.startedAt ?? null, lastOk: last?.ok ?? null, lastResult: last?.result ?? null };
    }),
  );
}

let timer: NodeJS.Timeout | undefined;
/** In-process scheduler for long-running deployments. */
export function startScheduler() {
  if (timer) return;
  const tick = () => runDueJobs().catch((err) => console.error("[jobs]", err));
  timer = setInterval(tick, 60_000);
  timer.unref();
  setTimeout(tick, 5_000).unref();
}
