import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "../../shared/domain.js";
import { badRequest, conflict, notFound } from "../../shared/errors.js";
import { assertBranchInOrg, audit, branchWhere, ci, paginate, parseLimit } from "../../shared/scope.js";
import { fmtDate, inr, nextNumber } from "../../services/format.js";
import { queueMessage } from "../../services/notify.js";
import { nextInvoiceNumber, raiseInvoice } from "../automation.js";

const paymentBody = z.object({
  invoiceId: z.string(),
  amount: z.coerce.number().int().positive(),
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().optional(),
  paidAt: z.coerce.date().default(() => new Date()),
});

const invoiceItem = z.object({
  description: z.string().trim().min(1, "Describe each line").max(200),
  quantity: z.coerce.number().int().positive().default(1),
  unitPrice: z.coerce.number().int(),
});

const raiseBody = z.object({
  bookingId: z.string(),
  /** BOOKING = the booking's own invoice (if it has none yet); ADDITIONAL = extra charges on top. */
  kind: z.enum(["BOOKING", "ADDITIONAL"]).default("ADDITIONAL"),
  items: z.array(invoiceItem).max(40).default([]),
  /** GST percentage applied to additional charges. */
  taxRate: z.coerce.number().min(0).max(28).default(18),
  dueDate: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

const expenseBody = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().trim().min(2, "Describe the expense").max(200),
  vendor: z.string().trim().max(120).optional().nullable(),
  amount: z.coerce.number().int().positive("Amount must be more than zero"),
  date: z.coerce.date(),
  branchId: z.string().optional().nullable(),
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
    const [rows, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: { customer: { select: { id: true, name: true } }, booking: { select: { id: true, number: true, title: true, branch: { select: { code: true } } } } },
        orderBy: [{ issueDate: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      }),
      prisma.invoice.count({ where }),
    ]);
    return { ...paginate(rows, limit), total };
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
        organization: { select: { name: true, email: true, phone: true, currency: true, address: true, gstin: true, bankDetails: true, brandColor: true } },
      },
    });
    if (!invoice) throw notFound("Invoice");
    return { data: invoice };
  });

  /**
   * Raise an invoice by hand. Two cases:
   *  - BOOKING: the booking's main invoice, for a booking that does not have one
   *    yet (e.g. to collect an advance before confirming, or an imported job).
   *  - ADDITIONAL: extra charges (more album pages, extra edited photos, travel).
   *    These are added to the booking's total so the balance stays correct.
   */
  app.post("/invoices", { preHandler: guard("finance.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = raiseBody.parse(req.body);
    const invoice = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({ where: { id: body.bookingId, organizationId: ctx.orgId, ...branchWhere(ctx) } });
      if (!booking) throw notFound("Booking");
      if (booking.status === "CANCELLED") throw conflict("This booking is cancelled");

      let created;
      if (body.kind === "BOOKING") {
        if (!booking.totalAmount) throw badRequest("This booking has no amount to invoice — raise an additional invoice with your own line items");
        created = await raiseInvoice(tx, ctx, booking.id);
        if (!created) throw conflict("This booking already has its invoice — raise an additional invoice for extra charges");
        if (body.dueDate || body.notes) created = await tx.invoice.update({ where: { id: created.id }, data: { dueDate: body.dueDate, notes: body.notes || null } });
      } else {
        if (!body.items.length) throw badRequest("Add at least one line");
        const items = body.items.map((i) => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPrice, amount: i.quantity * i.unitPrice }));
        const subtotal = items.reduce((s, i) => s + i.amount, 0);
        if (subtotal <= 0) throw badRequest("The invoice total must be more than zero");
        const tax = Math.round((subtotal * body.taxRate) / 100);
        created = await tx.invoice.create({
          data: {
            organizationId: ctx.orgId, bookingId: booking.id, customerId: booking.customerId, number: await nextInvoiceNumber(tx, ctx.orgId),
            kind: "ADDITIONAL", notes: body.notes || null, issueDate: new Date(), dueDate: body.dueDate ?? new Date(Date.now() + 7 * 86400_000), status: "ISSUED",
            subtotal, tax, total: subtotal + tax, items: { create: items },
          },
        });
        await tx.booking.update({ where: { id: booking.id }, data: { totalAmount: { increment: subtotal + tax }, taxAmount: { increment: tax } } });
      }
      await audit(ctx, "invoice.raised", "Invoice", created.id, tx);
      return created;
    });
    return { data: invoice };
  });

  app.patch("/invoices/:id", { preHandler: guard("finance.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z.object({ dueDate: z.coerce.date().optional(), notes: z.string().trim().max(500).optional().nullable() }).parse(req.body);
    const invoice = await prisma.invoice.findFirst({ where: { id, organizationId: ctx.orgId, booking: branchWhere(ctx) } });
    if (!invoice) throw notFound("Invoice");
    if (invoice.status === "VOID") throw conflict("A void invoice cannot be changed");
    const dueDate = body.dueDate ?? invoice.dueDate;
    const updated = await prisma.invoice.update({ where: { id }, data: { dueDate, notes: body.notes === undefined ? undefined : body.notes || null, status: invoiceStatusFor(invoice.total, invoice.amountPaid, dueDate) } });
    return { data: updated };
  });

  /** Cancel an invoice that was raised by mistake. Invoices with money against them cannot be voided. */
  app.post("/invoices/:id/void", { preHandler: guard("finance.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({ where: { id, organizationId: ctx.orgId, booking: branchWhere(ctx) } });
      if (!invoice) throw notFound("Invoice");
      if (invoice.status === "VOID") throw conflict("This invoice is already void");
      if (invoice.amountPaid > 0) throw conflict("Payments have been recorded against this invoice, so it cannot be voided");
      await tx.invoice.update({ where: { id }, data: { status: "VOID" } });
      if (invoice.kind === "ADDITIONAL") await tx.booking.update({ where: { id: invoice.bookingId }, data: { totalAmount: { decrement: invoice.total }, taxAmount: { decrement: invoice.tax } } });
      await audit(ctx, "invoice.voided", "Invoice", id, tx);
    });
    return { ok: true };
  });

  app.get("/payments", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { branchId?: string; cursor?: string; limit?: string };
    const limit = parseLimit(q.limit, 30);
    const where: Prisma.PaymentWhereInput = { organizationId: ctx.orgId, booking: branchWhere(ctx, q.branchId) };
    const [rows, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: { customer: { select: { id: true, name: true } }, booking: { select: { id: true, number: true } }, invoice: { select: { number: true } } },
        orderBy: [{ paidAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      }),
      prisma.payment.count({ where }),
    ]);
    return { ...paginate(rows, limit), total };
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
      if (invoice.status === "VOID") throw badRequest("This invoice is void");
      const receiptNumber = await nextNumber(
        "RCPT",
        (startsWith) => tx.payment.count({ where: { organizationId: ctx.orgId, receiptNumber: { startsWith } } }),
        async (number) => !!(await tx.payment.count({ where: { organizationId: ctx.orgId, receiptNumber: number } })),
      );
      const p = await tx.payment.create({
        data: {
          organizationId: ctx.orgId, invoiceId: invoice.id, bookingId: invoice.bookingId, customerId: invoice.customerId, receiptNumber,
          amount: body.amount, method: body.method, reference: body.reference, paidAt: body.paidAt,
          kind: paid >= invoice.total ? "FINAL" : invoice.amountPaid === 0 ? "ADVANCE" : "PARTIAL",
          idempotencyKey,
        },
      });
      await tx.invoice.update({ where: { id: invoice.id }, data: { amountPaid: paid, status: invoiceStatusFor(invoice.total, paid, invoice.dueDate) } });
      if (paid >= invoice.total) {
        await tx.task.updateMany({ where: { organizationId: ctx.orgId, bookingId: invoice.bookingId, type: "PAYMENT_FOLLOWUP", status: { not: "DONE" } }, data: { status: "DONE" } });
      }
      const customer = await tx.customer.findUnique({ where: { id: invoice.customerId } });
      if (customer) {
        await queueMessage(tx, ctx.orgId, "payment.received", customer, [customer.name, inr(body.amount), receiptNumber, paid >= invoice.total ? "Nil — paid in full" : inr(invoice.total - paid)], { entity: "Payment", entityId: p.id });
      }
      await audit(ctx, "payment.recorded", "Payment", p.id, tx);
      return p;
    });
    return { data: payment };
  });

  /**
   * Everything a printed receipt needs: the payment, its invoice and how much
   * had been paid on that invoice up to and including this payment.
   */
  app.get("/payments/:id", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const payment = await prisma.payment.findFirst({
      where: { id, organizationId: ctx.orgId, booking: branchWhere(ctx) },
      include: {
        customer: true,
        booking: { select: { id: true, number: true, title: true, eventType: true, branch: true, events: { orderBy: { startsAt: "asc" }, take: 1, select: { startsAt: true, venue: true } } } },
        invoice: { include: { items: true, payments: { where: { status: "SUCCEEDED" }, orderBy: [{ paidAt: "asc" }, { id: "asc" }], select: { id: true, amount: true, paidAt: true } } } },
        organization: { select: { name: true, email: true, phone: true, currency: true, address: true, gstin: true, bankDetails: true, brandColor: true } },
      },
    });
    if (!payment) throw notFound("Payment");
    const history = payment.invoice?.payments ?? [];
    const idx = history.findIndex((h) => h.id === payment.id);
    const paidToDate = history.slice(0, idx + 1).reduce((sum, h) => sum + h.amount, 0) || payment.amount;
    const total = payment.invoice?.total ?? payment.amount;
    return { data: { ...payment, receiptNumber: payment.receiptNumber ?? `RCPT-${payment.id.slice(-8).toUpperCase()}`, paidToDate, balanceAfter: Math.max(0, total - paidToDate) } };
  });

  // ─── Expenses ──────────────────────────────────────────────────────────────

  app.get("/expenses", { preHandler: guard("finance.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { branchId?: string; category?: string; q?: string };
    const rows = await prisma.expense.findMany({
      where: {
        organizationId: ctx.orgId,
        ...branchWhere(ctx, q.branchId),
        ...(q.category ? { category: q.category } : {}),
        ...(q.q ? { OR: [{ description: ci(q.q) }, { vendor: ci(q.q) }] } : {}),
      },
      include: { branch: { select: { id: true, code: true, name: true } } },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      take: 200,
    });
    return { data: rows };
  });

  app.post("/expenses", { preHandler: guard("finance.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = expenseBody.parse(req.body);
    if (body.branchId) await assertBranchInOrg(ctx, body.branchId);
    const expense = await prisma.expense.create({ data: { ...body, vendor: body.vendor || null, branchId: body.branchId || null, organizationId: ctx.orgId } });
    await audit(ctx, "expense.created", "Expense", expense.id);
    return { data: expense };
  });

  app.patch("/expenses/:id", { preHandler: guard("finance.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = expenseBody.partial().parse(req.body);
    const existing = await prisma.expense.findFirst({ where: { id, organizationId: ctx.orgId, ...branchWhere(ctx) } });
    if (!existing) throw notFound("Expense");
    if (body.branchId) await assertBranchInOrg(ctx, body.branchId);
    const expense = await prisma.expense.update({
      where: { id },
      data: { ...body, vendor: body.vendor === undefined ? undefined : body.vendor || null, branchId: body.branchId === undefined ? undefined : body.branchId || null },
    });
    await audit(ctx, "expense.updated", "Expense", id);
    return { data: expense };
  });

  app.delete("/expenses/:id", { preHandler: guard("finance.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const r = await prisma.expense.deleteMany({ where: { id, organizationId: ctx.orgId, ...branchWhere(ctx) } });
    if (!r.count) throw notFound("Expense");
    await audit(ctx, "expense.deleted", "Expense", id);
    return { ok: true };
  });
}
