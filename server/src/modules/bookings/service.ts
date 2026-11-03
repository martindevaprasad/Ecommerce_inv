import type { Prisma } from "@prisma/client";
import { prisma } from "../../db.js";
import type { TenantContext } from "../../plugins/auth.js";
import { BOOKING_TRANSITIONS, type BookingStatus } from "../../shared/domain.js";
import { badRequest, conflict, notFound } from "../../shared/errors.js";
import { audit } from "../../shared/scope.js";
import { onBookingTransition } from "../automation.js";

type Tx = Prisma.TransactionClient;

export interface NewBookingInput {
  branchId: string;
  customerId: string;
  packageId?: string | null;
  title: string;
  eventType: string;
  status: "DRAFT" | "TENTATIVE" | "CONFIRMED";
  discount: number;
  addOns: number;
  notes?: string;
  deliveryDeadline?: Date;
  events: { name: string; startsAt: Date; endsAt: Date; venue?: string; city?: string }[];
  team: { membershipId: string; role: string }[];
  resourceIds: string[];
}

const TAX_RATE = 0.18;

async function nextBookingNumber(tx: Tx, orgId: string) {
  const year = new Date().getFullYear();
  const count = await tx.booking.count({ where: { organizationId: orgId, number: { startsWith: `BK-${year}-` } } });
  return `BK-${year}-${String(count + 1).padStart(5, "0")}`;
}

/**
 * Overlap check for exclusive resources. Must run inside the booking
 * transaction; on PostgreSQL an exclusion constraint makes this race-proof.
 */
export async function assertResourcesFree(tx: Tx, ctx: TenantContext, resourceIds: string[], events: { startsAt: Date; endsAt: Date }[], excludeBookingId?: string) {
  if (!resourceIds.length) return;
  const owned = await tx.resource.count({ where: { id: { in: resourceIds }, organizationId: ctx.orgId } });
  if (owned !== resourceIds.length) throw badRequest("Unknown resource");
  for (const ev of events) {
    const clash = await tx.resourceReservation.findFirst({
      where: {
        organizationId: ctx.orgId,
        resourceId: { in: resourceIds },
        status: { in: ["HELD", "CONFIRMED"] },
        startsAt: { lt: ev.endsAt },
        endsAt: { gt: ev.startsAt },
        ...(excludeBookingId ? { bookingId: { not: excludeBookingId } } : {}),
      },
      include: { resource: { select: { name: true } }, booking: { select: { number: true, title: true } } },
    });
    if (clash) {
      throw conflict(`${clash.resource.name} is already reserved by ${clash.booking.number} (${clash.booking.title}) at that time`, {
        resourceId: clash.resourceId,
        bookingNumber: clash.booking.number,
      });
    }
  }
}

export async function createBooking(ctx: TenantContext, input: NewBookingInput, tx?: Tx) {
  const run = async (tx: Tx) => {
    const customer = await tx.customer.findFirst({ where: { id: input.customerId, organizationId: ctx.orgId } });
    if (!customer) throw notFound("Customer");
    const pkg = input.packageId ? await tx.package.findFirst({ where: { id: input.packageId, organizationId: ctx.orgId } }) : null;
    if (input.packageId && !pkg) throw notFound("Package");
    const memberCount = await tx.membership.count({ where: { organizationId: ctx.orgId, id: { in: input.team.map((t) => t.membershipId) } } });
    if (memberCount !== input.team.length) throw badRequest("Unknown team member");
    if (!input.events.length) throw badRequest("Add at least one event date");
    for (const ev of input.events) if (ev.endsAt <= ev.startsAt) throw badRequest(`"${ev.name}" must end after it starts`);

    await assertResourcesFree(tx, ctx, input.resourceIds, input.events);

    // Price is frozen into the booking: later package edits never change it.
    const base = pkg?.price ?? 0;
    const subtotal = Math.max(0, base + input.addOns - input.discount);
    const taxAmount = Math.round(subtotal * TAX_RATE);
    const booking = await tx.booking.create({
      data: {
        organizationId: ctx.orgId,
        branchId: input.branchId,
        number: await nextBookingNumber(tx, ctx.orgId),
        customerId: customer.id,
        packageId: pkg?.id,
        packageSnapshot: pkg ? JSON.stringify({ name: pkg.name, price: pkg.price, hours: pkg.hours, deliverables: pkg.deliverables, advancePercent: pkg.advancePercent, addOns: input.addOns }) : null,
        title: input.title,
        eventType: input.eventType,
        status: input.status,
        totalAmount: subtotal + taxAmount,
        discount: input.discount,
        taxAmount,
        notes: input.notes,
        deliveryDeadline: input.deliveryDeadline ?? new Date(input.events[input.events.length - 1].endsAt.getTime() + 30 * 86400_000),
        events: { create: input.events.map((e) => ({ ...e, organizationId: ctx.orgId })) },
        assignments: { create: input.team.map((t) => ({ ...t, organizationId: ctx.orgId })) },
        history: { create: { organizationId: ctx.orgId, toStatus: input.status, actorName: ctx.actorName, note: "Booking created" } },
      },
    });
    if (input.resourceIds.length) {
      await tx.resourceReservation.createMany({
        data: input.resourceIds.flatMap((resourceId) =>
          input.events.map((e) => ({ organizationId: ctx.orgId, resourceId, bookingId: booking.id, startsAt: e.startsAt, endsAt: e.endsAt, status: input.status === "CONFIRMED" ? "CONFIRMED" : "HELD" })),
        ),
      });
    }
    if (input.status === "CONFIRMED") await onBookingTransition(tx, ctx, booking, "CONFIRMED");
    await audit(ctx, "booking.created", "Booking", booking.id, tx);
    return booking;
  };
  return tx ? run(tx) : prisma.$transaction(run);
}

export async function transitionBooking(ctx: TenantContext, where: Prisma.BookingWhereInput, to: BookingStatus, note?: string) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findFirst({ where });
    if (!booking) throw notFound("Booking");
    const from = booking.status as BookingStatus;
    if (!BOOKING_TRANSITIONS[from]?.includes(to)) throw conflict(`Cannot move a booking from ${from} to ${to}`);
    if (to === "CONFIRMED") {
      // Re-check holds before confirming — another booking may have taken the slot.
      const holds = await tx.resourceReservation.findMany({ where: { bookingId: booking.id } });
      await assertResourcesFree(tx, ctx, [...new Set(holds.map((h) => h.resourceId))], holds, booking.id);
      await tx.resourceReservation.updateMany({ where: { bookingId: booking.id }, data: { status: "CONFIRMED" } });
    }
    const updated = await tx.booking.update({ where: { id: booking.id }, data: { status: to } });
    await tx.bookingHistory.create({ data: { organizationId: ctx.orgId, bookingId: booking.id, fromStatus: from, toStatus: to, note, actorName: ctx.actorName } });
    await onBookingTransition(tx, ctx, booking, to);
    await audit(ctx, `booking.${to.toLowerCase()}`, "Booking", booking.id, tx);
    return updated;
  });
}
