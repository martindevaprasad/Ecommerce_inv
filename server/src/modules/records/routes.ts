/**
 * Archive and delete.
 *
 *   Archive — hides a record from everyday lists but keeps everything about it.
 *             It can be restored at any time. This is the safe default.
 *   Delete  — permanent, and only allowed when nothing of value hangs off the
 *             record (no payments, no confirmed work). Otherwise the API says
 *             what is in the way and suggests archiving.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { conflict, notFound } from "../../shared/errors.js";
import { audit, bookingWhere, branchWhere } from "../../shared/scope.js";
import { storageFor } from "../../services/storage.js";

const archiveBody = z.object({ archived: z.boolean().default(true) });
const idOf = (req: { params: unknown }) => (req.params as { id: string }).id;

/** Bookings that have not become real work yet can be deleted outright. */
const DELETABLE_BOOKING = ["DRAFT", "TENTATIVE", "QUOTED", "CANCELLED"];
/** Bookings that are finished (or never started) can be archived. */
const ARCHIVABLE_BOOKING = [...DELETABLE_BOOKING, "DELIVERED", "COMPLETED"];

export async function recordRoutes(app: FastifyInstance) {
  // ─── Leads ─────────────────────────────────────────────────────────────────

  app.post("/leads/:id/archive", { preHandler: guard("leads.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { archived } = archiveBody.parse(req.body ?? {});
    const r = await prisma.lead.updateMany({ where: { id: idOf(req), organizationId: ctx.orgId, ...branchWhere(ctx) }, data: { archivedAt: archived ? new Date() : null } });
    if (!r.count) throw notFound("Lead");
    await audit(ctx, archived ? "lead.archived" : "lead.restored", "Lead", idOf(req));
    return { ok: true };
  });

  app.delete("/leads/:id", { preHandler: guard("leads.delete") }, async (req) => {
    const ctx = ctxOf(req);
    const id = idOf(req);
    const lead = await prisma.lead.findFirst({ where: { id, organizationId: ctx.orgId, ...branchWhere(ctx) } });
    if (!lead) throw notFound("Lead");
    if (lead.bookingId) throw conflict("This enquiry became a booking, so it is part of the client's history — archive it instead");
    await prisma.$transaction(async (tx) => {
      await tx.task.deleteMany({ where: { organizationId: ctx.orgId, bookingId: null, type: "CALL", title: `Follow up with ${lead.name}` } });
      await tx.lead.delete({ where: { id } }); // activities cascade; quotations keep their client details
      await audit(ctx, "lead.deleted", "Lead", id, tx);
    });
    return { ok: true };
  });

  // ─── Customers ─────────────────────────────────────────────────────────────

  app.post("/customers/:id/archive", { preHandler: guard("customers.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { archived } = archiveBody.parse(req.body ?? {});
    const r = await prisma.customer.updateMany({ where: { id: idOf(req), organizationId: ctx.orgId }, data: { archivedAt: archived ? new Date() : null } });
    if (!r.count) throw notFound("Customer");
    await audit(ctx, archived ? "customer.archived" : "customer.restored", "Customer", idOf(req));
    return { ok: true };
  });

  app.delete("/customers/:id", { preHandler: guard("customers.delete") }, async (req) => {
    const ctx = ctxOf(req);
    const id = idOf(req);
    const customer = await prisma.customer.findFirst({
      where: { id, organizationId: ctx.orgId },
      include: { _count: { select: { bookings: true, invoices: true, payments: true, galleries: true } } },
    });
    if (!customer) throw notFound("Customer");
    const c = customer._count;
    if (c.bookings || c.invoices || c.payments || c.galleries) {
      const what = [c.bookings && `${c.bookings} booking${c.bookings > 1 ? "s" : ""}`, c.invoices && `${c.invoices} invoice${c.invoices > 1 ? "s" : ""}`, c.payments && `${c.payments} payment${c.payments > 1 ? "s" : ""}`].filter(Boolean).join(", ");
      throw conflict(`This customer has ${what || "galleries"} on record — archive them instead`);
    }
    await prisma.$transaction(async (tx) => {
      await tx.lead.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.customer.delete({ where: { id } }); // quotations.customerId is set to null by the database
      await audit(ctx, "customer.deleted", "Customer", id, tx);
    });
    return { ok: true };
  });

  // ─── Bookings ──────────────────────────────────────────────────────────────

  app.post("/bookings/:id/archive", { preHandler: guard("bookings.update") }, async (req) => {
    const ctx = ctxOf(req);
    const id = idOf(req);
    const { archived } = archiveBody.parse(req.body ?? {});
    const booking = await prisma.booking.findFirst({ where: { ...bookingWhere(ctx), id }, select: { status: true } });
    if (!booking) throw notFound("Booking");
    if (archived && !ARCHIVABLE_BOOKING.includes(booking.status)) throw conflict("Only finished, cancelled or unconfirmed bookings can be archived — this one is still in progress");
    await prisma.booking.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await audit(ctx, archived ? "booking.archived" : "booking.restored", "Booking", id);
    return { ok: true };
  });

  app.delete("/bookings/:id", { preHandler: guard("bookings.delete") }, async (req) => {
    const ctx = ctxOf(req);
    const id = idOf(req);
    const booking = await prisma.booking.findFirst({
      where: { ...bookingWhere(ctx), id },
      include: { lead: { select: { id: true } }, _count: { select: { payments: true } }, galleries: { select: { assets: { select: { storageKey: true, previewKey: true, contentType: true } } } } },
    });
    if (!booking) throw notFound("Booking");
    if (booking._count.payments) throw conflict("Payments have been recorded against this booking — archive it instead");
    if (!DELETABLE_BOOKING.includes(booking.status)) throw conflict("A confirmed booking cannot be deleted — cancel it first, or archive it once it is complete");

    await prisma.$transaction(async (tx) => {
      if (booking.lead) {
        // The enquiry goes back to the pipeline rather than staying "won" with nothing behind it.
        await tx.lead.update({ where: { id: booking.lead.id }, data: { bookingId: null, status: "NEGOTIATION" } });
        await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: booking.lead.id, type: "STATUS", body: `Booking ${booking.number} was deleted — enquiry reopened`, membershipId: ctx.membershipId } });
      }
      await tx.quotation.updateMany({ where: { bookingId: id }, data: { bookingId: null } });
      await tx.invoice.deleteMany({ where: { bookingId: id } }); // no payments exist, items cascade
      await tx.booking.delete({ where: { id } }); // events, crew, holds, tasks, galleries and history cascade
      await audit(ctx, "booking.deleted", "Booking", id, tx);
    });
    const keys = booking.galleries.flatMap((g) => g.assets.flatMap((a) => [a.contentType ? a.storageKey : null, a.previewKey])).filter((k): k is string => !!k);
    if (keys.length) await (await storageFor(ctx.orgId)).removeObjects(keys).catch(() => undefined);
    return { ok: true };
  });

  // ─── Tasks ─────────────────────────────────────────────────────────────────

  app.delete("/tasks/:id", { preHandler: guard("tasks.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const id = idOf(req);
    const task = await prisma.task.findFirst({
      where: { id, organizationId: ctx.orgId, ...(ctx.assignmentScoped ? { assigneeId: ctx.membershipId } : branchScopeForTask(ctx)) },
      select: { id: true },
    });
    if (!task) throw notFound("Task");
    await prisma.task.delete({ where: { id } });
    return { ok: true };
  });
}

/** Tasks may have no branch at all, so branch-limited members see their branches plus unassigned ones. */
function branchScopeForTask(ctx: { branchIds: string[] | null }) {
  return ctx.branchIds ? { OR: [{ branchId: { in: ctx.branchIds } }, { branchId: null }] } : {};
}
