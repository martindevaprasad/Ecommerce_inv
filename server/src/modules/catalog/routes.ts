import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { badRequest, notFound } from "../../shared/errors.js";
import { audit } from "../../shared/scope.js";

const serviceBody = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
  description: z.string().optional(),
  basePrice: z.coerce.number().int().nonnegative(),
  unit: z.enum(["FIXED", "HOURLY", "PER_DAY", "PER_UNIT"]).default("FIXED"),
  active: z.boolean().default(true),
});

const packageBody = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  price: z.coerce.number().int().nonnegative(),
  hours: z.coerce.number().int().positive(),
  photographers: z.coerce.number().int().positive().default(1),
  deliverables: z.coerce.number().int().nonnegative(),
  advancePercent: z.coerce.number().int().min(0).max(100).default(30),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  items: z.array(z.object({ serviceId: z.string(), quantity: z.coerce.number().int().positive() })).default([]),
});

export async function catalogRoutes(app: FastifyInstance) {
  app.get("/services", { preHandler: guard("catalog.read") }, async (req) => {
    const ctx = ctxOf(req);
    return { data: await prisma.service.findMany({ where: { organizationId: ctx.orgId }, orderBy: [{ category: "asc" }, { name: "asc" }] }) };
  });

  app.post("/services", { preHandler: guard("catalog.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const service = await prisma.service.create({ data: { ...serviceBody.parse(req.body), organizationId: ctx.orgId } });
    await audit(ctx, "service.created", "Service", service.id);
    return { data: service };
  });

  app.patch("/services/:id", { preHandler: guard("catalog.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    if (!(await prisma.service.findFirst({ where: { id, organizationId: ctx.orgId } }))) throw notFound("Service");
    return { data: await prisma.service.update({ where: { id }, data: serviceBody.partial().parse(req.body) }) };
  });

  app.get("/packages", { preHandler: guard("catalog.read") }, async (req) => {
    const ctx = ctxOf(req);
    const packages = await prisma.package.findMany({
      where: { organizationId: ctx.orgId },
      include: { items: { include: { service: { select: { id: true, name: true, category: true } } } }, _count: { select: { bookings: true } } },
      orderBy: { price: "asc" },
    });
    return { data: packages };
  });

  const assertServices = async (orgId: string, items: { serviceId: string }[]) => {
    const n = await prisma.service.count({ where: { organizationId: orgId, id: { in: items.map((i) => i.serviceId) } } });
    if (n !== new Set(items.map((i) => i.serviceId)).size) throw badRequest("Unknown service in package");
  };

  app.post("/packages", { preHandler: guard("catalog.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { items, ...body } = packageBody.parse(req.body);
    await assertServices(ctx.orgId, items);
    const pkg = await prisma.package.create({ data: { ...body, organizationId: ctx.orgId, items: { create: items } } });
    await audit(ctx, "package.created", "Package", pkg.id);
    return { data: pkg };
  });

  // Editing a package never touches existing bookings — they keep their packageSnapshot.
  app.patch("/packages/:id", { preHandler: guard("catalog.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const { items, ...body } = packageBody.partial().parse(req.body);
    if (!(await prisma.package.findFirst({ where: { id, organizationId: ctx.orgId } }))) throw notFound("Package");
    if (items) await assertServices(ctx.orgId, items);
    const pkg = await prisma.$transaction(async (tx) => {
      if (items) {
        await tx.packageItem.deleteMany({ where: { packageId: id } });
        await tx.packageItem.createMany({ data: items.map((i) => ({ ...i, packageId: id })) });
      }
      return tx.package.update({ where: { id }, data: body });
    });
    await audit(ctx, "package.updated", "Package", id);
    return { data: pkg };
  });
}
