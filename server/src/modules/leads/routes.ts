import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { EVENT_TYPES, LEAD_SOURCES, LEAD_STATUSES, PRIORITIES } from "../../shared/domain.js";
import { conflict, forbidden, notFound } from "../../shared/errors.js";
import { can } from "../../shared/permissions.js";
import { assertBranchInOrg, audit, branchWhere, ci } from "../../shared/scope.js";
import { onLeadCreated } from "../automation.js";
import { createBooking } from "../bookings/service.js";
import { findDuplicates } from "../customers/routes.js";

const leadBody = z.object({
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  source: z.enum(LEAD_SOURCES),
  eventType: z.string().min(2),
  eventDate: z.coerce.date().optional().nullable(),
  location: z.string().optional(),
  budget: z.coerce.number().int().nonnegative().optional().nullable(),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  branchId: z.string(),
  assignedToId: z.string().optional().nullable(),
  nextFollowUp: z.coerce.date().optional().nullable(),
  notes: z.string().optional(),
});

const leadPatch = leadBody.partial().extend({
  status: z.enum(LEAD_STATUSES).optional(),
  lostReason: z.string().optional().nullable(),
});

const convertBody = z.object({
  packageId: z.string().optional().nullable(),
  title: z.string().min(2),
  eventType: z.string().default(EVENT_TYPES[0]),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  venue: z.string().optional(),
  confirm: z.boolean().default(false),
  /** When duplicates exist, the user picks one explicitly (or null to create new). */
  existingCustomerId: z.string().optional().nullable(),
});

export async function leadRoutes(app: FastifyInstance) {
  app.get("/leads", { preHandler: guard("leads.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { q?: string; branchId?: string; status?: string; mine?: string; archived?: string };
    const where: Prisma.LeadWhereInput = {
      organizationId: ctx.orgId,
      archivedAt: q.archived === "1" ? { not: null } : null,
      ...branchWhere(ctx, q.branchId),
      ...(q.status ? { status: q.status } : {}),
      ...(q.mine === "1" ? { assignedToId: ctx.membershipId } : {}),
      ...(q.q ? { OR: [{ name: ci(q.q) }, { email: ci(q.q) }, { phone: ci(q.q) }, { location: ci(q.q) }] } : {}),
    };
    // Kanban needs every open lead; closed ones are capped to the recent 60 days.
    const sixtyDaysAgo = new Date(Date.now() - 60 * 86400_000);
    const leads = await prisma.lead.findMany({
      where: { AND: [where, { OR: [{ status: { notIn: ["WON", "LOST"] } }, { updatedAt: { gte: sixtyDaysAgo } }, { createdAt: { gte: sixtyDaysAgo } }] }] },
      include: {
        assignedTo: { select: { id: true, user: { select: { name: true } } } },
        branch: { select: { name: true, code: true } },
        _count: { select: { activities: true } },
      },
      orderBy: [{ nextFollowUp: "asc" }, { createdAt: "desc" }],
      take: 500,
    });
    return { data: leads };
  });

  app.post("/leads", { preHandler: guard("leads.create") }, async (req) => {
    const ctx = ctxOf(req);
    const body = leadBody.parse(req.body);
    await assertBranchInOrg(ctx, body.branchId);
    const lead = await prisma.$transaction(async (tx) => {
      const dupes = await findDuplicates(ctx, body.email, body.phone, tx);
      const lead = await tx.lead.create({
        data: {
          ...body,
          email: body.email ? body.email.toLowerCase() : null,
          organizationId: ctx.orgId,
          assignedToId: body.assignedToId ?? ctx.membershipId,
          customerId: dupes.length === 1 ? dupes[0].id : null,
          activities: { create: { organizationId: ctx.orgId, type: "NOTE", body: `Enquiry created by ${ctx.actorName}.`, membershipId: ctx.membershipId } },
        },
      });
      await onLeadCreated(tx, ctx, lead);
      await audit(ctx, "lead.created", "Lead", lead.id, tx);
      return lead;
    });
    return { data: lead };
  });

  app.get("/leads/:id", { preHandler: guard("leads.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const lead = await prisma.lead.findFirst({
      where: { id, organizationId: ctx.orgId, ...branchWhere(ctx) },
      include: {
        assignedTo: { select: { id: true, user: { select: { name: true } } } },
        branch: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
        booking: { select: { id: true, number: true, status: true } },
        activities: { orderBy: { createdAt: "desc" }, include: { membership: { select: { user: { select: { name: true } } } } } },
      },
    });
    if (!lead) throw notFound("Lead");
    const duplicates = lead.customerId ? [] : await findDuplicates(ctx, lead.email, lead.phone);
    return { data: { ...lead, duplicates } };
  });

  app.patch("/leads/:id", { preHandler: guard("leads.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = leadPatch.parse(req.body);
    const lead = await prisma.lead.findFirst({ where: { id, organizationId: ctx.orgId, ...branchWhere(ctx) } });
    if (!lead) throw notFound("Lead");
    if (body.assignedToId !== undefined && body.assignedToId !== lead.assignedToId && !can(ctx.role, "leads.assign")) throw forbidden("You cannot reassign leads");
    if (body.status === "WON" && !lead.bookingId) throw conflict("Convert the lead to a booking to mark it won");
    if (body.branchId) await assertBranchInOrg(ctx, body.branchId);
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.lead.update({ where: { id }, data: { ...body, email: body.email === undefined ? undefined : body.email || null } });
      if (body.status && body.status !== lead.status) {
        await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: id, type: "STATUS", body: `Moved to ${body.status}${body.lostReason ? ` — ${body.lostReason}` : ""}`, membershipId: ctx.membershipId } });
      }
      return u;
    });
    return { data: updated };
  });

  app.post("/leads/:id/activities", { preHandler: guard("leads.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z.object({ type: z.enum(["NOTE", "CALL", "WHATSAPP", "EMAIL", "MEETING"]), body: z.string().min(1), nextFollowUp: z.coerce.date().optional() }).parse(req.body);
    const lead = await prisma.lead.findFirst({ where: { id, organizationId: ctx.orgId, ...branchWhere(ctx) } });
    if (!lead) throw notFound("Lead");
    const activity = await prisma.$transaction(async (tx) => {
      const a = await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: id, type: body.type, body: body.body, membershipId: ctx.membershipId } });
      const patch: Prisma.LeadUpdateInput = {};
      if (body.nextFollowUp) patch.nextFollowUp = body.nextFollowUp;
      if (lead.status === "NEW" && body.type !== "NOTE") patch.status = "CONTACTED";
      if (Object.keys(patch).length) await tx.lead.update({ where: { id }, data: patch });
      return a;
    });
    return { data: activity };
  });

  /**
   * Lead → customer + booking. Reuses an existing customer when the user picks
   * one (or exactly one duplicate matches) so conversions never duplicate people.
   */
  app.post("/leads/:id/convert", { preHandler: guard("leads.convert", "bookings.create") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = convertBody.parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findFirst({ where: { id, organizationId: ctx.orgId, ...branchWhere(ctx) } });
      if (!lead) throw notFound("Lead");
      if (lead.bookingId) throw conflict("This lead is already converted");

      let customerId = body.existingCustomerId ?? lead.customerId;
      if (customerId) {
        const c = await tx.customer.findFirst({ where: { id: customerId, organizationId: ctx.orgId } });
        if (!c) throw notFound("Customer");
      } else if (body.existingCustomerId === undefined) {
        const dupes = await findDuplicates(ctx, lead.email, lead.phone, tx);
        if (dupes.length > 1) throw conflict("Several customers match this lead — choose one", { duplicates: dupes });
        customerId = dupes[0]?.id ?? null;
      }
      if (!customerId) {
        const branch = await tx.branch.findUniqueOrThrow({ where: { id: lead.branchId } });
        const c = await tx.customer.create({
          data: { organizationId: ctx.orgId, branchId: lead.branchId, name: lead.name, email: lead.email, phone: lead.phone, city: branch.city, source: lead.source },
        });
        customerId = c.id;
      }

      const booking = await createBooking(
        ctx,
        {
          branchId: lead.branchId,
          customerId,
          packageId: body.packageId,
          title: body.title,
          eventType: body.eventType,
          status: body.confirm ? "CONFIRMED" : "TENTATIVE",
          discount: 0,
          addOns: 0,
          events: [{ name: body.eventType, startsAt: body.startsAt, endsAt: body.endsAt, venue: body.venue ?? lead.location ?? undefined }],
          team: [],
          resourceIds: [],
        },
        tx,
      );
      await tx.lead.update({ where: { id }, data: { status: "WON", customerId, bookingId: booking.id, nextFollowUp: null } });
      await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: id, type: "STATUS", body: `Converted to booking ${booking.number}`, membershipId: ctx.membershipId } });
      await tx.task.updateMany({ where: { organizationId: ctx.orgId, bookingId: null, type: "CALL", title: `Follow up with ${lead.name}`, status: { not: "DONE" } }, data: { status: "DONE" } });
      return booking;
    });
    return { data: result };
  });
}
