/**
 * Workflow automations, run inside the same transaction as the triggering
 * change so they commit or roll back together. Side effects that talk to the
 * outside world (email, WhatsApp) would be written to an outbox table here and
 * delivered by a BullMQ worker; this local build records them as tasks only.
 */
import type { Prisma } from "@prisma/client";
import type { BookingStatus } from "../shared/domain.js";
import type { TenantContext } from "../plugins/auth.js";

type Tx = Prisma.TransactionClient;
const inDays = (n: number) => new Date(Date.now() + n * 86400_000);

export async function onLeadCreated(tx: Tx, ctx: TenantContext, lead: { id: string; name: string; branchId: string; assignedToId: string | null; priority: string }) {
  await tx.task.create({
    data: {
      organizationId: ctx.orgId, branchId: lead.branchId, title: `Follow up with ${lead.name}`, type: "CALL",
      priority: lead.priority, dueDate: inDays(1), assigneeId: lead.assignedToId,
    },
  });
}

/** A confirmed booking gets one invoice built from its frozen package snapshot. */
async function raiseInvoice(tx: Tx, ctx: TenantContext, bookingId: string) {
  if (await tx.invoice.count({ where: { bookingId } })) return;
  const b = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
  const snap = b.packageSnapshot ? (JSON.parse(b.packageSnapshot) as { name: string; price: number; addOns?: number }) : null;
  const items = [
    ...(snap ? [{ description: `${snap.name} package`, quantity: 1, unitPrice: snap.price, amount: snap.price }] : []),
    ...(snap?.addOns ? [{ description: "Add-ons", quantity: 1, unitPrice: snap.addOns, amount: snap.addOns }] : []),
    ...(b.discount ? [{ description: "Discount", quantity: 1, unitPrice: -b.discount, amount: -b.discount }] : []),
  ];
  if (!items.length) items.push({ description: b.title, quantity: 1, unitPrice: b.totalAmount - b.taxAmount, amount: b.totalAmount - b.taxAmount });
  const year = new Date().getFullYear();
  const n = await tx.invoice.count({ where: { organizationId: ctx.orgId, number: { startsWith: `INV-${year}-` } } });
  await tx.invoice.create({
    data: {
      organizationId: ctx.orgId, bookingId, customerId: b.customerId, number: `INV-${year}-${String(n + 1).padStart(5, "0")}`,
      issueDate: new Date(), dueDate: inDays(7), status: "ISSUED",
      subtotal: b.totalAmount - b.taxAmount, tax: b.taxAmount, total: b.totalAmount,
      items: { create: items },
    },
  });
}

export async function onBookingTransition(tx: Tx, ctx: TenantContext, booking: { id: string; title: string; branchId: string }, to: BookingStatus) {
  const assignments = await tx.bookingAssignment.findMany({ where: { bookingId: booking.id } });
  const lead = assignments.find((a) => a.role === "LEAD_PHOTOGRAPHER")?.membershipId ?? null;
  const editor = assignments.find((a) => a.role === "EDITOR")?.membershipId ?? null;
  const firstEvent = await tx.bookingEvent.findFirst({ where: { bookingId: booking.id }, orderBy: { startsAt: "asc" } });
  const base = { organizationId: ctx.orgId, branchId: booking.branchId, bookingId: booking.id };
  const before = (d: number) => (firstEvent ? new Date(firstEvent.startsAt.getTime() - d * 86400_000) : inDays(d));

  const plans: Partial<Record<BookingStatus, Prisma.TaskUncheckedCreateInput[]>> = {
    CONFIRMED: [
      { ...base, title: `Confirm venue & timeline — ${booking.title}`, type: "VENUE", dueDate: before(7) },
      { ...base, title: `Prepare equipment — ${booking.title}`, type: "EQUIPMENT", dueDate: before(1), assigneeId: lead },
    ],
    IN_PROGRESS: [{ ...base, title: `Upload originals — ${booking.title}`, type: "UPLOAD", priority: "HIGH", dueDate: inDays(2), assigneeId: lead }],
    EDITING: [{ ...base, title: `Edit selects — ${booking.title}`, type: "EDITING", priority: "HIGH", dueDate: inDays(14), assigneeId: editor }],
    CLIENT_REVIEW: [{ ...base, title: `Deliver final gallery — ${booking.title}`, type: "DELIVERY", priority: "HIGH", dueDate: inDays(7), assigneeId: editor }],
  };
  const toCreate = plans[to];
  if (toCreate?.length) await tx.task.createMany({ data: toCreate });

  if (to === "CONFIRMED") await raiseInvoice(tx, ctx, booking.id);

  if (to === "CANCELLED") {
    await tx.invoice.updateMany({ where: { bookingId: booking.id, amountPaid: 0 }, data: { status: "VOID" } });
    await tx.resourceReservation.updateMany({ where: { bookingId: booking.id }, data: { status: "RELEASED" } });
    await tx.task.updateMany({ where: { bookingId: booking.id, status: { not: "DONE" } }, data: { status: "DONE" } });
  }
}
