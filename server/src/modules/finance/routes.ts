import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { PAYMENT_METHODS } from "../../shared/domain.js";
import { badRequest, notFound } from "../../shared/errors.js";
import { audit, branchWhere, ci, paginate, parseLimit } from "../../shared/scope.js";

const paymentBody = z.object({
  invoiceId: z.string(),
  amount: z.coerce.number().int().positive(),
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().optional(),
  paidAt: z.coerce.date().default(() => new Date()),
});

const invoiceStatusFor = (total: number, paid: number, due: Date) =>
  paid >= total ? "PAID" : due < new Date() ? "OVERDUE" : paid > 0 ? "PARTIAL" : "ISSUED";

export async function financeRoutes(app: FastifyInstance) {
  app.get("/finance/summary", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { branchId } = req.query as { branchId?: string };
    const bw = branchWhere(ctx, branchId);
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const [inv, pay, exp, overdue] = await Promise.all([
      prisma.invoice.aggregate({ where: { organizationId: ctx.orgId, booking: bw, status: { not: "VOID" } }, _sum: { total: true, amountPaid: true, tax: true } }),
      prisma.payment.aggregate({ where: { organizationId: ctx.orgId, booking: bw, status: "SUCCEEDED", paidAt: { gte: yearStart } }, _sum: { amount: true } }),
      prisma.expense.aggregate({ where: { organizationId: ctx.orgId, ...bw, date: { gte: yearStart } }, _sum: { amount: true } }),
      prisma.invoice.aggregate({ where: { organizationId: ctx.orgId, booking: bw, status: "OVERDUE" }, _sum: { total: true, amountPaid: true }, _count: true }),
    ]);
    const expensesByCategory = await prisma.expense.groupBy({
      by: ["category"],
      where: { organizationId: ctx.orgId, ...bw, date: { gte: yearStart } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    });
    return {
      data: {
        invoiced: inv._sum.total ?? 0,
        collected: inv._sum.amountPaid ?? 0,
        outstanding: (inv._sum.total ?? 0) - (inv._sum.amountPaid ?? 0),
        taxCollected: inv._sum.tax ?? 0,
        collectedThisYear: pay._sum.amount ?? 0,
        expensesThisYear: exp._sum.amount ?? 0,
        overdueAmount: (overdue._sum.total ?? 0) - (overdue._sum.amountPaid ?? 0),
        overdueCount: overdue._count,
        expensesByCategory: expensesByCategory.map((e) => ({ category: e.category, amount: e._sum.amount ?? 0 })),
      },
    };
  });

  app.get("/invoices", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { status?: string; branchId?: string; q?: string; cursor?: string; limit?: string };
    const limit = parseLimit(q.limit, 30);
    const where: Prisma.InvoiceWhereInput = {
      organizationId: ctx.orgId,
      booking: branchWhere(ctx, q.branchId),
      ...(q.status ? { status: { in: q.status.split(",") } } : {}),
      ...(q.q ? { OR: [{ number: ci(q.q) }, { customer: { name: ci(q.q) } }] } : {}),
    };
    const rows = await prisma.invoice.findMany({
      where,
      include: { customer: { select: { id: true, name: true } }, booking: { select: { id: true, number: true, title: true, branch: { select: { code: true } } } } },
      orderBy: [{ issueDate: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    return paginate(rows, limit);
  });

  app.get("/invoices/:id", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const invoice = await prisma.invoice.findFirst({
      where: { id, organizationId: ctx.orgId, booking: branchWhere(ctx) },
      include: {
        items: true,
        payments: { orderBy: { paidAt: "desc" } },
        customer: true,
        booking: { select: { id: true, number: true, title: true, branch: true } },
        organization: { select: { name: true, email: true, phone: true, currency: true } },
      },
    });
    if (!invoice) throw notFound("Invoice");
    return { data: invoice };
  });

  app.get("/payments", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { branchId?: string; cursor?: string; limit?: string };
    const limit = parseLimit(q.limit, 30);
    const rows = await prisma.payment.findMany({
      where: { organizationId: ctx.orgId, booking: branchWhere(ctx, q.branchId) },
      include: { customer: { select: { id: true, name: true } }, booking: { select: { id: true, number: true } }, invoice: { select: { number: true } } },
      orderBy: [{ paidAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    return paginate(rows, limit);
  });

  /**
   * Record an offline payment. Honors the Idempotency-Key header: a retried
   * request returns the original payment instead of recording it twice.
   */
  app.post("/payments", { preHandler: guard("payments.record") }, async (req) => {
    const ctx = ctxOf(req);
    const body = paymentBody.parse(req.body);
    const key = req.headers["idempotency-key"];
    const idempotencyKey = typeof key === "string" && key ? key : null;
    if (idempotencyKey) {
      const existing = await prisma.payment.findUnique({ where: { organizationId_idempotencyKey: { organizationId: ctx.orgId, idempotencyKey } } });
      if (existing) return { data: existing, replayed: true };
    }
    const payment = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({ where: { id: body.invoiceId, organizationId: ctx.orgId, booking: branchWhere(ctx) } });
      if (!invoice) throw notFound("Invoice");
      const balance = invoice.total - invoice.amountPaid;
      if (body.amount > balance) throw badRequest(`Amount exceeds the outstanding balance of ${balance}`);
      const paid = invoice.amountPaid + body.amount;
      const p = await tx.payment.create({
        data: {
          organizationId: ctx.orgId, invoiceId: invoice.id, bookingId: invoice.bookingId, customerId: invoice.customerId,
          amount: body.amount, method: body.method, reference: body.reference, paidAt: body.paidAt,
          kind: paid >= invoice.total ? "FINAL" : invoice.amountPaid === 0 ? "ADVANCE" : "PARTIAL",
          idempotencyKey,
        },
      });
      await tx.invoice.update({ where: { id: invoice.id }, data: { amountPaid: paid, status: invoiceStatusFor(invoice.total, paid, invoice.dueDate) } });
      if (paid >= invoice.total) {
        await tx.task.updateMany({ where: { organizationId: ctx.orgId, bookingId: invoice.bookingId, type: "PAYMENT_FOLLOWUP", status: { not: "DONE" } }, data: { status: "DONE" } });
      }
      await audit(ctx, "payment.recorded", "Payment", p.id, tx);
      return p;
    });
    return { data: payment };
  });

  app.get("/expenses", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { branchId?: string };
    const rows = await prisma.expense.findMany({
      where: { organizationId: ctx.orgId, ...branchWhere(ctx, q.branchId) },
      include: { branch: { select: { code: true } } },
      orderBy: { date: "desc" },
      take: 100,
    });
    return { data: rows };
  });

  app.get("/quotations", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const rows = await prisma.quotation.findMany({
      where: { organizationId: ctx.orgId },
      include: { customer: { select: { id: true, name: true } }, booking: { select: { id: true, number: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { data: rows };
  });
}
