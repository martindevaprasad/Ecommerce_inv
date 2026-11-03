import type { FastifyInstance } from "fastify";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { ACTIVE_BOOKING_STATUSES } from "../../shared/domain.js";
import { can } from "../../shared/permissions.js";
import { bookingWhere, branchWhere, ci } from "../../shared/scope.js";

function monthsAgo(n: number) {
  const d = new Date();
  d.setMonth(d.getMonth() - n, 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Sum values into the last 6 calendar months (oldest first). */
function bucket(rows: [Date, number][]) {
  const out = Array(6).fill(0) as number[];
  const now = new Date();
  for (const [d, v] of rows) {
    const i = 5 - ((now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth());
    if (i >= 0 && i < 6) out[i] += v;
  }
  return out;
}

/**
 * Each widget is its own endpoint so the UI can render them independently
 * (and slow ones never block fast ones). Heavy analytics would move to
 * precomputed daily summaries once data grows.
 */
export async function dashboardRoutes(app: FastifyInstance) {
  app.get("/dashboard/kpis", { preHandler: guard("dashboard.view") }, async (req) => {
    const ctx = ctxOf(req);
    const { branchId } = req.query as { branchId?: string };
    const bw = bookingWhere(ctx, branchId);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const in30 = new Date(Date.now() + 30 * 86400_000);
    const seeSales = can(ctx.role, "leads.read") && !ctx.assignmentScoped;
    const seeMoney = can(ctx.role, "finance.read");
    const lw = { organizationId: ctx.orgId, ...(ctx.assignmentScoped ? {} : branchWhere(ctx, branchId)) };

    const [newLeads, wonLeads, closedLeads, activeBookings, upcomingShoots, editing, galleriesPending, collected, outstanding, monthExpenses] = await Promise.all([
      seeSales ? prisma.lead.count({ where: { ...lw, createdAt: { gte: monthStart } } }) : null,
      seeSales ? prisma.lead.count({ where: { ...lw, status: "WON", updatedAt: { gte: new Date(Date.now() - 90 * 86400_000) } } }) : null,
      seeSales ? prisma.lead.count({ where: { ...lw, status: { in: ["WON", "LOST"] }, updatedAt: { gte: new Date(Date.now() - 90 * 86400_000) } } }) : null,
      prisma.booking.count({ where: { ...bw, status: { in: ACTIVE_BOOKING_STATUSES } } }),
      prisma.bookingEvent.count({ where: { organizationId: ctx.orgId, startsAt: { gte: now, lte: in30 }, booking: { ...bw, status: { not: "CANCELLED" } } } }),
      prisma.booking.count({ where: { ...bw, status: { in: ["EDITING", "AWAITING_SELECTION", "CLIENT_REVIEW"] } } }),
      prisma.gallery.count({ where: { organizationId: ctx.orgId, status: { in: ["PROCESSING", "PROOFING"] }, booking: bw } }),
      seeMoney ? prisma.payment.aggregate({ where: { organizationId: ctx.orgId, booking: bw, paidAt: { gte: monthStart } }, _sum: { amount: true } }) : null,
      seeMoney ? prisma.invoice.aggregate({ where: { organizationId: ctx.orgId, booking: bw, status: { in: ["ISSUED", "PARTIAL", "OVERDUE"] } }, _sum: { total: true, amountPaid: true } }) : null,
      seeMoney ? prisma.expense.aggregate({ where: { organizationId: ctx.orgId, ...branchWhere(ctx, branchId), date: { gte: monthStart } }, _sum: { amount: true } }) : null,
    ]);

    // 6-month trend series for sparklines + month-over-month deltas.
    const start = monthsAgo(5);
    const [leadRows, bookingRows, payRows, eventRows] = await Promise.all([
      seeSales ? prisma.lead.findMany({ where: { ...lw, createdAt: { gte: start } }, select: { createdAt: true } }) : [],
      prisma.booking.findMany({ where: { ...bw, createdAt: { gte: start } }, select: { createdAt: true } }),
      seeMoney ? prisma.payment.findMany({ where: { organizationId: ctx.orgId, booking: bw, paidAt: { gte: start } }, select: { paidAt: true, amount: true } }) : [],
      prisma.bookingEvent.findMany({ where: { organizationId: ctx.orgId, startsAt: { gte: start, lte: in30 }, booking: { ...bw, status: { not: "CANCELLED" } } }, select: { startsAt: true } }),
    ]);
    const trends = {
      leads: bucket(leadRows.map((r) => [r.createdAt, 1])),
      bookings: bucket(bookingRows.map((r) => [r.createdAt, 1])),
      collected: bucket(payRows.map((r) => [r.paidAt, r.amount])),
      shoots: bucket(eventRows.map((r) => [r.startsAt, 1])),
    };
    const delta = (s: number[]) => (s[4] ? ((s[5] - s[4]) / s[4]) * 100 : null);

    return {
      data: {
        trends,
        deltas: { leads: seeSales ? delta(trends.leads) : null, collected: seeMoney ? delta(trends.collected) : null, bookings: delta(trends.bookings) },
        newLeads,
        conversionRate: closedLeads ? Math.round(((wonLeads ?? 0) / closedLeads) * 100) : null,
        activeBookings,
        upcomingShoots,
        inPostProduction: editing,
        galleriesPending,
        collectedThisMonth: collected?._sum.amount ?? null,
        outstanding: outstanding ? (outstanding._sum.total ?? 0) - (outstanding._sum.amountPaid ?? 0) : null,
        expensesThisMonth: monthExpenses?._sum.amount ?? null,
      },
    };
  });

  app.get("/dashboard/revenue", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { branchId } = req.query as { branchId?: string };
    const start = new Date();
    start.setMonth(start.getMonth() - 5, 1);
    start.setHours(0, 0, 0, 0);
    const [payments, expenses] = await Promise.all([
      prisma.payment.findMany({ where: { organizationId: ctx.orgId, booking: branchWhere(ctx, branchId), paidAt: { gte: start } }, select: { amount: true, paidAt: true } }),
      prisma.expense.findMany({ where: { organizationId: ctx.orgId, ...branchWhere(ctx, branchId), date: { gte: start } }, select: { amount: true, date: true } }),
    ]);
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(start);
      d.setMonth(start.getMonth() + i);
      return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en-US", { month: "short" }), revenue: 0, expenses: 0 };
    });
    const idx = (d: Date) => months.findIndex((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`);
    payments.forEach((p) => { const i = idx(p.paidAt); if (i >= 0) months[i].revenue += p.amount; });
    expenses.forEach((e) => { const i = idx(e.date); if (i >= 0) months[i].expenses += e.amount; });
    return { data: months };
  });

  app.get("/dashboard/pipeline", { preHandler: guard("leads.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { branchId } = req.query as { branchId?: string };
    const where = { organizationId: ctx.orgId, ...branchWhere(ctx, branchId) };
    const [byStatus, bySource, followUps] = await Promise.all([
      prisma.lead.groupBy({ by: ["status"], where, _count: true, _sum: { budget: true } }),
      prisma.lead.groupBy({ by: ["source"], where: { ...where, createdAt: { gte: new Date(Date.now() - 180 * 86400_000) } }, _count: true }),
      prisma.lead.findMany({
        where: { ...where, status: { notIn: ["WON", "LOST"] }, nextFollowUp: { lte: new Date(Date.now() + 86400_000) } },
        select: { id: true, name: true, eventType: true, nextFollowUp: true, priority: true, phone: true },
        orderBy: { nextFollowUp: "asc" },
        take: 6,
      }),
    ]);
    return {
      data: {
        byStatus: byStatus.map((s) => ({ status: s.status, count: s._count, value: s._sum.budget ?? 0 })),
        bySource: bySource.map((s) => ({ source: s.source, count: s._count })).sort((a, b) => b.count - a.count),
        followUps,
      },
    };
  });

  app.get("/dashboard/schedule", { preHandler: guard("bookings.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { branchId } = req.query as { branchId?: string };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const events = await prisma.bookingEvent.findMany({
      where: { organizationId: ctx.orgId, startsAt: { gte: today }, booking: { ...bookingWhere(ctx, branchId), status: { not: "CANCELLED" } } },
      include: {
        booking: {
          select: {
            id: true, number: true, title: true, status: true,
            customer: { select: { name: true, phone: true } },
            branch: { select: { code: true } },
            assignments: { select: { role: true, membership: { select: { user: { select: { name: true } } } } } },
          },
        },
      },
      orderBy: { startsAt: "asc" },
      take: 8,
    });
    return { data: events };
  });

  app.get("/dashboard/branches", { preHandler: guard("reports.view") }, async (req) => {
    const ctx = ctxOf(req);
    const branches = await prisma.branch.findMany({ where: { organizationId: ctx.orgId, ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) }, select: { id: true, name: true, code: true } });
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const rows = await Promise.all(
      branches.map(async (b) => {
        const [rev, bookings, leads, won] = await Promise.all([
          prisma.payment.aggregate({ where: { organizationId: ctx.orgId, booking: { branchId: b.id }, paidAt: { gte: yearStart } }, _sum: { amount: true } }),
          prisma.booking.count({ where: { organizationId: ctx.orgId, branchId: b.id, status: { in: ACTIVE_BOOKING_STATUSES } } }),
          prisma.lead.count({ where: { organizationId: ctx.orgId, branchId: b.id, status: { in: ["WON", "LOST"] } } }),
          prisma.lead.count({ where: { organizationId: ctx.orgId, branchId: b.id, status: "WON" } }),
        ]);
        return { ...b, revenue: rev._sum.amount ?? 0, activeBookings: bookings, conversion: leads ? Math.round((won / leads) * 100) : 0 };
      }),
    );
    return { data: rows.sort((a, b) => b.revenue - a.revenue) };
  });

  // ─── Activity feed: what changed recently across modules ───────────────────

  app.get("/dashboard/activity", { preHandler: guard("dashboard.view") }, async (req) => {
    const ctx = ctxOf(req);
    const { branchId } = req.query as { branchId?: string };
    const bw = bookingWhere(ctx, branchId);
    const past = { lte: new Date() };
    const [history, leadActs, payments] = await Promise.all([
      prisma.bookingHistory.findMany({
        where: { organizationId: ctx.orgId, booking: bw, createdAt: past },
        include: { booking: { select: { id: true, title: true, number: true } } },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      can(ctx.role, "leads.read") && !ctx.assignmentScoped
        ? prisma.leadActivity.findMany({
            where: { organizationId: ctx.orgId, lead: branchWhere(ctx, branchId), createdAt: past },
            include: { lead: { select: { id: true, name: true } }, membership: { select: { user: { select: { name: true } } } } },
            orderBy: { createdAt: "desc" },
            take: 12,
          })
        : [],
      can(ctx.role, "finance.read")
        ? prisma.payment.findMany({ where: { organizationId: ctx.orgId, booking: bw, paidAt: past }, include: { customer: { select: { name: true } }, booking: { select: { id: true } } }, orderBy: { paidAt: "desc" }, take: 8 })
        : [],
    ]);
    const items = [
      ...history.map((h) => ({ id: h.id, kind: "booking", actor: h.actorName ?? "System", text: h.fromStatus ? `moved ${h.booking.title} to ${h.toStatus}` : `created ${h.booking.title}`, status: h.toStatus, href: `/bookings/${h.booking.id}`, at: h.createdAt })),
      ...leadActs.map((a) => ({ id: a.id, kind: "lead", actor: a.membership?.user.name ?? "System", text: `${a.type === "STATUS" ? "" : `logged ${a.type.toLowerCase()} · `}${a.lead.name}: ${a.body}`, status: a.type, href: `/leads?lead=${a.lead.id}`, at: a.createdAt })),
      ...payments.map((p) => ({ id: p.id, kind: "payment", actor: p.customer.name, text: `paid ₹${p.amount.toLocaleString("en-IN")} via ${p.method.replace("_", " ")}`, status: p.kind, href: `/bookings/${p.booking.id}`, at: p.paidAt })),
    ]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, 14);
    return { data: items };
  });

  // ─── Notifications: actionable items for the signed-in member ─────────────

  app.get("/notifications", { preHandler: guard() }, async (req) => {
    const ctx = ctxOf(req);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const [tasks, followUps, overdue, proofing] = await Promise.all([
      prisma.task.findMany({
        where: { organizationId: ctx.orgId, assigneeId: ctx.membershipId, status: { not: "DONE" }, dueDate: { lte: endOfToday } },
        select: { id: true, title: true, dueDate: true, bookingId: true },
        orderBy: { dueDate: "asc" },
        take: 8,
      }),
      can(ctx.role, "leads.read")
        ? prisma.lead.findMany({ where: { organizationId: ctx.orgId, assignedToId: ctx.membershipId, status: { notIn: ["WON", "LOST"] }, nextFollowUp: { lte: endOfToday } }, select: { id: true, name: true, nextFollowUp: true }, take: 6 })
        : [],
      can(ctx.role, "finance.read")
        ? prisma.invoice.aggregate({ where: { organizationId: ctx.orgId, booking: branchWhere(ctx), status: "OVERDUE" }, _count: true, _sum: { total: true, amountPaid: true } })
        : null,
      can(ctx.role, "media.publish")
        ? prisma.gallery.findMany({ where: { organizationId: ctx.orgId, status: "PROOFING", booking: bookingWhere(ctx) }, select: { id: true, title: true, _count: { select: { assets: { where: { selected: true } } } } }, take: 4 })
        : [],
    ]);
    const now = new Date();
    const items = [
      ...tasks.map((t) => ({ id: `t-${t.id}`, tone: t.dueDate! < now ? "red" : "amber", title: t.dueDate! < now ? "Overdue task" : "Due today", body: t.title, href: t.bookingId ? `/bookings/${t.bookingId}` : "/tasks", at: t.dueDate })),
      ...followUps.map((l) => ({ id: `l-${l.id}`, tone: "blue", title: "Follow-up due", body: `Call back ${l.name}`, href: `/leads?lead=${l.id}`, at: l.nextFollowUp })),
      ...(overdue && overdue._count
        ? [{ id: "inv-overdue", tone: "red", title: `${overdue._count} overdue invoices`, body: `₹${((overdue._sum.total ?? 0) - (overdue._sum.amountPaid ?? 0)).toLocaleString("en-IN")} outstanding past due date`, href: "/finance?tab=invoices", at: now }]
        : []),
      ...proofing.filter((g) => g._count.assets > 0).map((g) => ({ id: `g-${g.id}`, tone: "green", title: "Client selections in", body: `${g._count.assets} photos picked · ${g.title}`, href: `/galleries/${g.id}`, at: now })),
    ];
    return { data: items };
  });

  // ─── Global search (⌘K) ────────────────────────────────────────────────────

  app.get("/search", { preHandler: guard() }, async (req) => {
    const ctx = ctxOf(req);
    const q = String((req.query as { q?: string }).q ?? "").trim();
    if (q.length < 2) return { data: { customers: [], bookings: [], leads: [] } };
    const [customers, bookings, leads] = await Promise.all([
      can(ctx.role, "customers.read")
        ? prisma.customer.findMany({ where: { organizationId: ctx.orgId, OR: [{ name: ci(q) }, { email: ci(q) }, { phone: ci(q) }] }, select: { id: true, name: true, email: true, phone: true }, take: 5 })
        : [],
      can(ctx.role, "bookings.read")
        ? prisma.booking.findMany({ where: { ...bookingWhere(ctx), OR: [{ title: ci(q) }, { number: ci(q) }, { customer: { name: ci(q) } }] }, select: { id: true, number: true, title: true, status: true }, take: 5 })
        : [],
      can(ctx.role, "leads.read")
        ? prisma.lead.findMany({ where: { organizationId: ctx.orgId, ...branchWhere(ctx), OR: [{ name: ci(q) }, { phone: ci(q) }, { email: ci(q) }] }, select: { id: true, name: true, status: true, eventType: true }, take: 5 })
        : [],
    ]);
    return { data: { customers, bookings, leads } };
  });
}
