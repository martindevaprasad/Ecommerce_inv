import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard, type TenantContext } from "../../plugins/auth.js";
import { notFound } from "../../shared/errors.js";
import { storageFor } from "../../services/storage.js";
import { assertBranchInOrg, audit, bookingWhere, branchWhere, ci, paginate, parseLimit } from "../../shared/scope.js";

const customerBody = z.object({
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  city: z.string().optional(),
  type: z.enum(["INDIVIDUAL", "BUSINESS"]).default("INDIVIDUAL"),
  source: z.string().optional(),
  tags: z.array(z.string()).default([]),
  notes: z.string().optional(),
  branchId: z.string().optional(),
});

/** Normalise phone numbers to their last 10 digits for duplicate matching. */
export const phoneKey = (p?: string | null) => (p ?? "").replace(/\D/g, "").slice(-10);

/** Customers are organization-wide; duplicates match on email or phone. */
export async function findDuplicates(ctx: TenantContext, email?: string | null, phone?: string | null, tx: Prisma.TransactionClient = prisma) {
  const or: Prisma.CustomerWhereInput[] = [];
  if (email) or.push({ email: email.toLowerCase() });
  const key = phoneKey(phone);
  if (key.length >= 8) or.push({ phone: { endsWith: key.slice(-8) } });
  if (!or.length) return [];
  const rows = await tx.customer.findMany({ where: { organizationId: ctx.orgId, OR: or }, take: 5 });
  return rows.filter((c) => (email && c.email?.toLowerCase() === email.toLowerCase()) || (key && phoneKey(c.phone) === key));
}

export async function customerRoutes(app: FastifyInstance) {
  app.get("/customers", { preHandler: guard("customers.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { q?: string; branchId?: string; type?: string; cursor?: string; limit?: string; archived?: string };
    const limit = parseLimit(q.limit);
    const where: Prisma.CustomerWhereInput = {
      organizationId: ctx.orgId,
      archivedAt: q.archived === "1" ? { not: null } : null,
      ...branchWhere(ctx, q.branchId),
      ...(q.type ? { type: q.type } : {}),
      ...(q.q ? { OR: [{ name: ci(q.q) }, { email: ci(q.q) }, { phone: ci(q.q) }] } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
        include: {
          branch: { select: { name: true, code: true } },
          _count: { select: { bookings: true } },
          invoices: { select: { total: true, amountPaid: true } },
        },
      }),
      prisma.customer.count({ where }),
    ]);
    const shaped = rows.map(({ invoices, ...c }) => ({
      ...c,
      lifetimeValue: invoices.reduce((s, i) => s + i.total, 0),
      outstanding: invoices.reduce((s, i) => s + (i.total - i.amountPaid), 0),
    }));
    return { ...paginate(shaped, limit), total };
  });

  app.get("/customers/duplicates", { preHandler: guard("customers.read") }, async (req) => {
    const { email, phone } = req.query as { email?: string; phone?: string };
    return { data: await findDuplicates(ctxOf(req), email, phone) };
  });

  app.post("/customers", { preHandler: guard("customers.create") }, async (req) => {
    const ctx = ctxOf(req);
    const body = customerBody.parse(req.body);
    if (body.branchId) await assertBranchInOrg(ctx, body.branchId);
    const customer = await prisma.customer.create({
      data: { ...body, email: body.email ? body.email.toLowerCase() : null, tags: body.tags.join(","), organizationId: ctx.orgId },
    });
    await audit(ctx, "customer.created", "Customer", customer.id);
    return { data: customer };
  });

  app.get("/customers/:id", { preHandler: guard("customers.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const customer = await prisma.customer.findFirst({
      where: { id, organizationId: ctx.orgId },
      include: { branch: { select: { id: true, name: true } } },
    });
    if (!customer) throw notFound("Customer");
    const bookingScope = bookingWhere(ctx);
    const [bookings, leads, invoices, payments, galleries] = await Promise.all([
      prisma.booking.findMany({
        where: { ...bookingScope, customerId: id },
        include: { events: { orderBy: { startsAt: "asc" }, take: 1 }, branch: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.lead.findMany({ where: { organizationId: ctx.orgId, customerId: id }, orderBy: { createdAt: "desc" } }),
      ctx.permissions.includes("finance.read")
        ? prisma.invoice.findMany({ where: { organizationId: ctx.orgId, customerId: id }, orderBy: { issueDate: "desc" } })
        : [],
      ctx.permissions.includes("finance.read")
        ? prisma.payment.findMany({ where: { organizationId: ctx.orgId, customerId: id }, orderBy: { paidAt: "desc" } })
        : [],
      prisma.gallery.findMany({ where: { organizationId: ctx.orgId, customerId: id }, include: { _count: { select: { assets: true } } } }),
    ]);
    return { data: { customer, bookings, leads, invoices, payments, galleries: await (await storageFor(ctx.orgId)).withCovers(galleries) } };
  });

  app.patch("/customers/:id", { preHandler: guard("customers.update") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = customerBody.partial().parse(req.body);
    const existing = await prisma.customer.findFirst({ where: { id, organizationId: ctx.orgId } });
    if (!existing) throw notFound("Customer");
    if (body.branchId) await assertBranchInOrg(ctx, body.branchId);
    const customer = await prisma.customer.update({
      where: { id },
      data: { ...body, email: body.email === undefined ? undefined : body.email || null, tags: body.tags?.join(",") },
    });
    await audit(ctx, "customer.updated", "Customer", id);
    return { data: customer };
  });
}
