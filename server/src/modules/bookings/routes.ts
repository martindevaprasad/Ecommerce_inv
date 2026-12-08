import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { ASSIGNMENT_ROLES, BOOKING_STATUSES, BOOKING_TRANSITIONS, type BookingStatus } from "../../shared/domain.js";
import { badRequest, conflict, forbidden, notFound } from "../../shared/errors.js";
import { storageFor } from "../../services/storage.js";
import { can } from "../../shared/permissions.js";
import { assertBranchInOrg, audit, bookingWhere, ci, paginate, parseLimit } from "../../shared/scope.js";
import { createBooking, transitionBooking } from "./service.js";

const eventInput = z.object({
  name: z.string().min(1),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  venue: z.string().optional(),
  city: z.string().optional(),
});

const bookingBody = z.object({
  branchId: z.string(),
  customerId: z.string(),
  packageId: z.string().optional().nullable(),
  title: z.string().min(2),
  eventType: z.string().min(2),
  status: z.enum(["DRAFT", "TENTATIVE", "CONFIRMED"]).default("TENTATIVE"),
  discount: z.coerce.number().int().nonnegative().default(0),
  addOns: z.coerce.number().int().nonnegative().default(0),
  notes: z.string().optional(),
  events: z.array(eventInput).min(1),
  team: z.array(z.object({ membershipId: z.string(), role: z.enum(ASSIGNMENT_ROLES) })).default([]),
  resourceIds: z.array(z.string()).default([]),
});

export async function bookingRoutes(app: FastifyInstance) {
  app.get("/bookings", { preHandler: guard("bookings.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { q?: string; status?: string; branchId?: string; cursor?: string; limit?: string; when?: "upcoming" | "past"; archived?: string };
    const limit = parseLimit(q.limit);
    const now = new Date();
    const where: Prisma.BookingWhereInput = {
      ...bookingWhere(ctx, q.branchId),
      archivedAt: q.archived === "1" ? { not: null } : null,
      ...(q.status ? { status: { in: q.status.split(",") } } : {}),
      ...(q.when === "upcoming" ? { events: { some: { startsAt: { gte: now } } } } : {}),
      ...(q.when === "past" ? { events: { every: { startsAt: { lt: now } } } } : {}),
      ...(q.q ? { OR: [{ title: ci(q.q) }, { number: ci(q.q) }, { customer: { name: ci(q.q) } }] } : {}),
    };
    const [rows, total, statusCounts] = await Promise.all([
      prisma.booking.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          branch: { select: { name: true, code: true } },
          events: { orderBy: { startsAt: "asc" }, select: { startsAt: true, venue: true, name: true } },
          assignments: { select: { role: true, membership: { select: { id: true, user: { select: { name: true } } } } } },
          invoices: { select: { total: true, amountPaid: true } },
        },
      }),
      prisma.booking.count({ where }),
      prisma.booking.groupBy({ by: ["status"], where: { ...bookingWhere(ctx, q.branchId), archivedAt: null }, _count: true }),
    ]);
    const showMoney = can(ctx.role, "finance.read");
    const shaped = rows.map(({ invoices, ...b }) => ({
      ...b,
      paid: showMoney ? invoices.reduce((s, i) => s + i.amountPaid, 0) : null,
      totalAmount: showMoney || can(ctx.role, "bookings.create") ? b.totalAmount : null,
    }));
    return { ...paginate(shaped, limit), total, statusCounts: Object.fromEntries(statusCounts.map((s) => [s.status, s._count])) };
  });

  app.post("/bookings", { preHandler: guard("bookings.create") }, async (req) => {
    const ctx = ctxOf(req);
    const body = bookingBody.parse(req.body);
    await assertBranchInOrg(ctx, body.branchId);
    if (body.status === "CONFIRMED" && !can(ctx.role, "bookings.update")) throw forbidden("You can create tentative bookings only");
    const booking = await createBooking(ctx, body);
    return { data: booking };
  });

  app.get("/bookings/:id", { preHandler: guard("bookings.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const showMoney = can(ctx.role, "finance.read");
    const booking = await prisma.booking.findFirst({
      where: { ...bookingWhere(ctx), id },
      include: {
        customer: true,
        branch: { select: { id: true, name: true, city: true } },
        package: { select: { id: true, name: true } },
        events: { orderBy: { startsAt: "asc" } },
        assignments: { include: { membership: { select: { id: true, title: true, role: true, user: { select: { name: true, email: true, phone: true } } } } } },
        reservations: { include: { resource: { select: { name: true, type: true } } } },
        tasks: { orderBy: [{ status: "asc" }, { dueDate: "asc" }], include: { assignee: { select: { user: { select: { name: true } } } } } },
        galleries: { include: { _count: { select: { assets: true } } } },
        history: { orderBy: { createdAt: "desc" } },
        invoices: showMoney ? { include: { items: true } } : false,
        payments: showMoney ? { orderBy: { paidAt: "desc" } } : false,
        lead: { select: { id: true, source: true } },
      },
    });
    if (!booking) throw notFound("Booking");
    const allowed = BOOKING_TRANSITIONS[booking.status as BookingStatus].filter((to) =>
      to === "CANCELLED" ? can(ctx.role, "bookings.cancel") : can(ctx.role, "bookings.update"),
    );
    const paid = showMoney ? (booking.payments ?? []).reduce((s, p) => s + p.amount, 0) : null;
    return {
      data: {
        ...booking,
        galleries: await (await storageFor(ctx.orgId)).withCovers(booking.galleries),
        packageSnapshot: booking.packageSnapshot ? JSON.parse(booking.packageSnapshot) : null,
        // Photographers see the shoot brief, not the commercials.
        totalAmount: showMoney || can(ctx.role, "bookings.create") ? booking.totalAmount : null,
        paid,
        allowedTransitions: allowed,
      },
    };
  });

  app.patch("/bookings/:id", { preHandler: guard("bookings.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z.object({ title: z.string().min(2).optional(), notes: z.string().optional().nullable(), deliveryDeadline: z.coerce.date().optional() }).parse(req.body);
    const booking = await prisma.booking.findFirst({ where: { ...bookingWhere(ctx), id } });
    if (!booking) throw notFound("Booking");
    const updated = await prisma.booking.update({ where: { id }, data: body });
    await audit(ctx, "booking.updated", "Booking", id);
    return { data: updated };
  });

  app.post("/bookings/:id/transition", { preHandler: guard("bookings.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z.object({ to: z.enum(BOOKING_STATUSES), note: z.string().optional() }).parse(req.body);
    const needed = body.to === "CANCELLED" ? "bookings.cancel" : "bookings.update";
    if (!can(ctx.role, needed)) throw forbidden(`Missing permission: ${needed}`);
    const updated = await transitionBooking(ctx, { ...bookingWhere(ctx), id }, body.to, body.note);
    return { data: updated };
  });

  app.post("/bookings/:id/assignments", { preHandler: guard("bookings.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z.object({ membershipId: z.string(), role: z.enum(ASSIGNMENT_ROLES) }).parse(req.body);
    const booking = await prisma.booking.findFirst({ where: { ...bookingWhere(ctx), id }, include: { events: true } });
    if (!booking) throw notFound("Booking");
    const member = await prisma.membership.findFirst({ where: { id: body.membershipId, organizationId: ctx.orgId, status: "ACTIVE" }, include: { user: true } });
    if (!member) throw badRequest("Unknown team member");
    if (await prisma.bookingAssignment.findUnique({ where: { bookingId_membershipId: { bookingId: id, membershipId: member.id } } })) throw conflict("Already assigned");

    // Staff double-booking is a warning, not a hard block: studios often share crews.
    const clashes = await prisma.bookingEvent.findMany({
      where: {
        organizationId: ctx.orgId,
        bookingId: { not: id },
        booking: { status: { notIn: ["CANCELLED", "COMPLETED"] }, assignments: { some: { membershipId: member.id } } },
        OR: booking.events.map((e) => ({ startsAt: { lt: e.endsAt }, endsAt: { gt: e.startsAt } })),
      },
      include: { booking: { select: { number: true, title: true } } },
    });
    const a = await prisma.bookingAssignment.create({ data: { organizationId: ctx.orgId, bookingId: id, membershipId: member.id, role: body.role } });
    await audit(ctx, "booking.assigned", "Booking", id);
    return { data: a, warnings: clashes.map((c) => `${member.user.name} is also on ${c.booking.number} (${c.booking.title}) at an overlapping time`) };
  });

  app.delete("/bookings/:id/assignments/:assignmentId", { preHandler: guard("bookings.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { id, assignmentId } = req.params as { id: string; assignmentId: string };
    const deleted = await prisma.bookingAssignment.deleteMany({ where: { id: assignmentId, bookingId: id, organizationId: ctx.orgId } });
    if (!deleted.count) throw notFound("Assignment");
    await audit(ctx, "booking.unassigned", "Booking", id);
    return { ok: true };
  });

  // ─── Calendar ──────────────────────────────────────────────────────────────

  app.get("/calendar", { preHandler: guard("bookings.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = z.object({ from: z.coerce.date(), to: z.coerce.date(), branchId: z.string().optional(), memberId: z.string().optional() }).parse(req.query);
    const events = await prisma.bookingEvent.findMany({
      where: {
        organizationId: ctx.orgId,
        startsAt: { lt: q.to },
        endsAt: { gt: q.from },
        booking: {
          ...bookingWhere(ctx, q.branchId),
          status: { not: "CANCELLED" },
          ...(q.memberId ? { assignments: { some: { membershipId: q.memberId } } } : {}),
        },
      },
      include: {
        booking: {
          select: {
            id: true, number: true, title: true, status: true, eventType: true,
            branch: { select: { code: true, name: true } },
            customer: { select: { name: true } },
            assignments: { select: { membership: { select: { user: { select: { name: true } } } } } },
          },
        },
      },
      orderBy: { startsAt: "asc" },
    });
    return { data: events };
  });

  app.get("/resources", { preHandler: guard("bookings.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { branchId?: string };
    return { data: await prisma.resource.findMany({ where: { organizationId: ctx.orgId, ...(q.branchId ? { branchId: q.branchId } : {}) }, orderBy: { name: "asc" } }) };
  });
}
