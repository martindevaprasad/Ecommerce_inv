import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { NOTIFY_EVENT_KEYS, QUOTE_THEME_KEYS, type NotifyEvent } from "../../shared/domain.js";
import { prisma } from "../../db.js";
import { authenticate, ctxOf, guard } from "../../plugins/auth.js";
import { conflict, notFound } from "../../shared/errors.js";
import { ROLES } from "../../shared/permissions.js";
import { assertBranchInOrg, audit } from "../../shared/scope.js";

const orgBody = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
  businessType: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  country: z.string().default("India"),
  currency: z.string().default("INR"),
  timezone: z.string().default("Asia/Kolkata"),
  brandColor: z.string().optional(),
  branch: z.object({ name: z.string().min(2), code: z.string().min(2).max(5), city: z.string().min(2), state: z.string().optional(), address: z.string().optional(), phone: z.string().optional() }),
  services: z.array(z.object({ name: z.string(), category: z.string(), basePrice: z.number().int().nonnegative() })).default([]),
});

const branchBody = z.object({
  name: z.string().min(2),
  code: z.string().min(2).max(5).transform((s) => s.toUpperCase()),
  city: z.string().min(2),
  state: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
});

const inviteBody = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(ROLES),
  title: z.string().optional(),
  branchIds: z.array(z.string()).default([]),
});

const memberPatch = z.object({
  role: z.enum(ROLES).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  branchIds: z.array(z.string()).optional(),
});

export async function organizationRoutes(app: FastifyInstance) {
  // Onboarding: any signed-in user can create an organization and becomes its owner.
  app.post("/organizations", { preHandler: authenticate }, async (req) => {
    const body = orgBody.parse(req.body);
    if (await prisma.organization.findUnique({ where: { slug: body.slug } })) throw conflict("That workspace URL is taken");
    const org = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: body.name, slug: body.slug, businessType: body.businessType, email: body.email || null, phone: body.phone,
          country: body.country, currency: body.currency, timezone: body.timezone, brandColor: body.brandColor ?? "#7c3aed",
          onboarding: "account,organization,branch" + (body.services.length ? ",services" : ""),
        },
      });
      await tx.branch.create({ data: { ...body.branch, code: body.branch.code.toUpperCase(), organizationId: org.id, isPrimary: true } });
      await tx.membership.create({ data: { organizationId: org.id, userId: req.user!.id, role: "OWNER", title: "Owner" } });
      if (body.services.length) await tx.service.createMany({ data: body.services.map((s) => ({ ...s, organizationId: org.id })) });
      await tx.auditLog.create({ data: { organizationId: org.id, actorName: req.user!.name, action: "organization.created", entity: "Organization", entityId: org.id } });
      return org;
    });
    return { data: org };
  });

  app.get("/organizations/slug-available", { preHandler: authenticate }, async (req) => {
    const slug = String((req.query as any).slug ?? "");
    return { available: !!slug && !(await prisma.organization.findUnique({ where: { slug } })) };
  });

  app.get("/organizations/current", { preHandler: guard() }, async (req) => {
    const ctx = ctxOf(req);
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.orgId } });
    const branches = await prisma.branch.findMany({
      where: { organizationId: ctx.orgId, ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
    });
    return {
      data: {
        organization: org,
        branches,
        membership: { id: ctx.membershipId, role: ctx.role, permissions: ctx.permissions, branchIds: ctx.branchIds, assignmentScoped: ctx.assignmentScoped },
      },
    };
  });

  app.patch("/organizations/current", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = orgBody
      .pick({ name: true, businessType: true, email: true, phone: true, currency: true, timezone: true, brandColor: true })
      .partial()
      .extend({
        // Printed on quotations, invoices and receipts.
        address: z.string().trim().max(300).nullable().optional(),
        gstin: z.string().trim().max(20).nullable().optional(),
        bankDetails: z.string().trim().max(400).nullable().optional(),
        // Quotation defaults.
        quoteTheme: z.enum(QUOTE_THEME_KEYS).optional(),
        quoteHeading: z.string().trim().max(80).nullable().optional(),
        quoteTerms: z.array(z.object({ title: z.string().trim().min(1).max(120), points: z.array(z.string().trim().min(1).max(600)).max(20) })).max(20).nullable().optional(),
        // Which client messages go out, per event and channel.
        notifySettings: z.record(z.enum(NOTIFY_EVENT_KEYS as [NotifyEvent, ...NotifyEvent[]]), z.object({ EMAIL: z.boolean().optional(), WHATSAPP: z.boolean().optional() })).optional(),
      })
      .parse(req.body);
    const { quoteTerms, notifySettings, ...rest } = body;
    const org = await prisma.organization.update({
      where: { id: ctx.orgId },
      data: {
        ...rest,
        ...(quoteTerms !== undefined ? { quoteTerms: quoteTerms ? JSON.stringify(quoteTerms) : null } : {}),
        ...(notifySettings !== undefined ? { notifySettings: JSON.stringify(notifySettings) } : {}),
      },
    });
    await audit(ctx, "organization.updated", "Organization", ctx.orgId);
    return { data: org };
  });

  // ─── Branches ──────────────────────────────────────────────────────────────

  app.get("/branches", { preHandler: guard("branches.read") }, async (req) => {
    const ctx = ctxOf(req);
    const branches = await prisma.branch.findMany({
      where: { organizationId: ctx.orgId, ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) },
      include: { _count: { select: { bookings: true, customers: true, memberships: true, resources: true } } },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
    });
    return { data: branches };
  });

  app.post("/branches", { preHandler: guard("branches.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = branchBody.parse(req.body);
    if (await prisma.branch.findFirst({ where: { organizationId: ctx.orgId, code: body.code } })) throw conflict(`Branch code ${body.code} already exists`);
    const branch = await prisma.branch.create({ data: { ...body, organizationId: ctx.orgId } });
    await audit(ctx, "branch.created", "Branch", branch.id);
    return { data: branch };
  });

  // ─── Team ──────────────────────────────────────────────────────────────────

  app.get("/members", { preHandler: guard() }, async (req) => {
    const ctx = ctxOf(req);
    const members = await prisma.membership.findMany({
      where: { organizationId: ctx.orgId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        branches: { include: { branch: { select: { id: true, name: true, code: true } } } },
        _count: { select: { assignments: true, tasks: { where: { status: { not: "DONE" } } } } },
      },
      orderBy: { createdAt: "asc" },
    });
    // Members limited to some branches only see colleagues who share one of them (plus org-wide staff).
    const visible = ctx.branchIds
      ? members.filter((m) => m.branchScope === "ALL" || m.branches.some((b) => ctx.branchIds!.includes(b.branchId)))
      : members;
    return { data: visible };
  });

  app.post("/members/invite", { preHandler: guard("users.invite") }, async (req) => {
    const ctx = ctxOf(req);
    const body = inviteBody.parse(req.body);
    if (body.role === "OWNER") throw conflict("Ownership cannot be granted by invitation");
    const branchIds = body.branchIds.length ? body.branchIds : [];
    for (const id of branchIds) await assertBranchInOrg(ctx, id);
    const email = body.email.toLowerCase();
    const result = await prisma.$transaction(async (tx) => {
      // Real invitations would email a one-time link; locally we create the
      // account with a random password the user resets.
      let user = await tx.user.findUnique({ where: { email } });
      if (!user) user = await tx.user.create({ data: { name: body.name, email, passwordHash: await bcrypt.hash(randomBytes(12).toString("hex"), 10) } });
      if (await tx.membership.findUnique({ where: { organizationId_userId: { organizationId: ctx.orgId, userId: user.id } } })) throw conflict("This person is already a member");
      const m = await tx.membership.create({
        data: {
          organizationId: ctx.orgId, userId: user.id, role: body.role, title: body.title, status: "ACTIVE",
          branchScope: branchIds.length ? "SELECTED" : "ALL",
          branches: { create: branchIds.map((branchId) => ({ branchId })) },
        },
      });
      await audit(ctx, "user.invited", "Membership", m.id, tx);
      return m;
    });
    return { data: result };
  });

  app.patch("/members/:id", { preHandler: guard("users.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = memberPatch.parse(req.body);
    const member = await prisma.membership.findFirst({ where: { id, organizationId: ctx.orgId } });
    if (!member) throw notFound("Member");
    if (member.role === "OWNER" && ctx.role !== "OWNER") throw conflict("Only an owner can change another owner");
    if (body.role === "OWNER" && ctx.role !== "OWNER") throw conflict("Only an owner can grant ownership");
    for (const b of body.branchIds ?? []) await assertBranchInOrg(ctx, b);
    const updated = await prisma.$transaction(async (tx) => {
      if (body.branchIds) {
        await tx.branchMembership.deleteMany({ where: { membershipId: id } });
        if (body.branchIds.length) await tx.branchMembership.createMany({ data: body.branchIds.map((branchId) => ({ membershipId: id, branchId })) });
      }
      const m = await tx.membership.update({
        where: { id },
        data: { role: body.role, status: body.status, ...(body.branchIds ? { branchScope: body.branchIds.length ? "SELECTED" : "ALL" } : {}) },
      });
      await audit(ctx, body.role ? "user.role_changed" : "user.updated", "Membership", id, tx);
      return m;
    });
    return { data: updated };
  });

  app.get("/audit", { preHandler: guard("organization.settings.manage") }, async (req) => {
    const ctx = ctxOf(req);
    return { data: await prisma.auditLog.findMany({ where: { organizationId: ctx.orgId }, orderBy: { createdAt: "desc" }, take: 100 }) };
  });
}
