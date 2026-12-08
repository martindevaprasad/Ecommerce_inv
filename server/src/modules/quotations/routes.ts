import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard } from "../../plugins/auth.js";
import { DEFAULT_QUOTE_TERMS, QUOTATION_STATUSES, QUOTE_THEME_KEYS, type QuoteSection, type TermsSection } from "../../shared/domain.js";
import { badRequest, conflict, notFound } from "../../shared/errors.js";
import { audit, ci } from "../../shared/scope.js";
import { fmtDate, inr, nextNumber } from "../../services/format.js";
import { queueMessage } from "../../services/notify.js";

const section = z.object({
  title: z.string().trim().min(1, "Give each section a title").max(120),
  dateLabel: z.string().trim().max(120).default(""),
  items: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  amount: z.coerce.number().int().nonnegative(),
});

const termsSection = z.object({ title: z.string().trim().min(1).max(120), points: z.array(z.string().trim().min(1).max(600)).max(20) });

const quoteBody = z.object({
  clientName: z.string().trim().min(2, "Enter the client's name"),
  clientPhone: z.string().trim().optional().nullable(),
  clientEmail: z.string().trim().email().optional().nullable().or(z.literal("")),
  leadId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  branchId: z.string().optional().nullable(),
  title: z.string().trim().min(1).max(60).default("Quote"),
  heading: z.string().trim().max(80).optional().nullable(),
  theme: z.enum(QUOTE_THEME_KEYS).default("sage"),
  sections: z.array(section).min(1, "Add at least one section").max(12),
  /** null = use the studio's default terms. */
  terms: z.array(termsSection).max(20).optional().nullable(),
  showTerms: z.boolean().default(true),
  notes: z.string().trim().max(600).optional().nullable(),
  discount: z.coerce.number().int().nonnegative().default(0),
  issueDate: z.coerce.date().default(() => new Date()),
  validUntil: z.coerce.date().optional(),
});

const parseJson = <T>(raw: string | null | undefined, fallback: T): T => {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

/** Stored JSON columns → typed fields for the client. */
type Row = Prisma.QuotationGetPayload<object>;
export const shapeQuote = <T extends Row>(q: T) => ({ ...q, sections: parseJson<QuoteSection[]>(q.sections, []), terms: parseJson<TermsSection[] | null>(q.terms, null) });

const totalOf = (sections: { amount: number }[], discount: number) => Math.max(0, sections.reduce((s, x) => s + x.amount, 0) - discount);

const include = {
  customer: { select: { id: true, name: true } },
  lead: { select: { id: true, name: true, status: true } },
  booking: { select: { id: true, number: true } },
} satisfies Prisma.QuotationInclude;

export async function quotationRoutes(app: FastifyInstance) {
  app.get("/quotations", { preHandler: guard("quotations.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { status?: string; q?: string; archived?: string; leadId?: string; customerId?: string };
    const rows = await prisma.quotation.findMany({
      where: {
        organizationId: ctx.orgId,
        archivedAt: q.archived === "1" ? { not: null } : null,
        ...(q.status ? { status: { in: q.status.split(",") } } : {}),
        ...(q.leadId ? { leadId: q.leadId } : {}),
        ...(q.customerId ? { customerId: q.customerId } : {}),
        ...(q.q ? { OR: [{ number: ci(q.q) }, { clientName: ci(q.q) }, { customer: { name: ci(q.q) } }] } : {}),
      },
      include,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
    });
    // Seeded/legacy rows have no client name of their own.
    return { data: rows.map((r) => ({ ...shapeQuote(r), clientName: r.clientName || r.customer?.name || "—" })) };
  });

  /** Studio defaults for the builder: theme, heading line and terms. */
  app.get("/quotations/defaults", { preHandler: guard("quotations.read") }, async (req) => {
    const ctx = ctxOf(req);
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { name: true, quoteTheme: true, quoteHeading: true, quoteTerms: true } });
    return { data: { theme: org.quoteTheme, heading: org.quoteHeading ?? org.name, terms: parseJson<TermsSection[]>(org.quoteTerms, DEFAULT_QUOTE_TERMS) } };
  });

  app.get("/quotations/:id", { preHandler: guard("quotations.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const row = await prisma.quotation.findFirst({ where: { id, organizationId: ctx.orgId }, include });
    if (!row) throw notFound("Quotation");
    return { data: { ...shapeQuote(row), clientName: row.clientName || row.customer?.name || "" } };
  });

  app.post("/quotations", { preHandler: guard("quotations.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = quoteBody.parse(req.body);
    const created = await prisma.$transaction(async (tx) => {
      const links = await resolveLinks(tx, ctx.orgId, body);
      const number = await nextNumber(
        "QT",
        (startsWith) => tx.quotation.count({ where: { organizationId: ctx.orgId, number: { startsWith } } }),
        async (number) => !!(await tx.quotation.count({ where: { organizationId: ctx.orgId, number } })),
      );
      const row = await tx.quotation.create({
        data: {
          organizationId: ctx.orgId,
          number,
          ...links,
          clientName: body.clientName,
          clientPhone: body.clientPhone || null,
          clientEmail: body.clientEmail ? body.clientEmail.toLowerCase() : null,
          title: body.title,
          heading: body.heading || null,
          theme: body.theme,
          sections: JSON.stringify(body.sections),
          terms: body.terms ? JSON.stringify(body.terms) : null,
          showTerms: body.showTerms,
          notes: body.notes || null,
          discount: body.discount,
          total: totalOf(body.sections, body.discount),
          issueDate: body.issueDate,
          validUntil: body.validUntil ?? new Date(body.issueDate.getTime() + 15 * 86400_000),
        },
        include,
      });
      await audit(ctx, "quotation.created", "Quotation", row.id, tx);
      return row;
    });
    return { data: shapeQuote(created) };
  });

  app.patch("/quotations/:id", { preHandler: guard("quotations.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = quoteBody.partial().parse(req.body);
    const existing = await prisma.quotation.findFirst({ where: { id, organizationId: ctx.orgId } });
    if (!existing) throw notFound("Quotation");
    if (existing.status === "ACCEPTED") throw conflict("An accepted quotation cannot be changed — duplicate it instead");
    const sections = body.sections ?? parseJson<QuoteSection[]>(existing.sections, []);
    const discount = body.discount ?? existing.discount;
    const row = await prisma.quotation.update({
      where: { id },
      data: {
        clientName: body.clientName,
        clientPhone: body.clientPhone === undefined ? undefined : body.clientPhone || null,
        clientEmail: body.clientEmail === undefined ? undefined : body.clientEmail ? body.clientEmail.toLowerCase() : null,
        title: body.title,
        heading: body.heading === undefined ? undefined : body.heading || null,
        theme: body.theme,
        sections: body.sections ? JSON.stringify(body.sections) : undefined,
        terms: body.terms === undefined ? undefined : body.terms ? JSON.stringify(body.terms) : null,
        showTerms: body.showTerms,
        notes: body.notes === undefined ? undefined : body.notes || null,
        discount: body.discount,
        total: totalOf(sections, discount),
        issueDate: body.issueDate,
        validUntil: body.validUntil,
      },
      include,
    });
    return { data: shapeQuote(row) };
  });

  /**
   * Move a quotation through its life: SENT (optionally emailing/WhatsApping
   * the client, with the PDF the browser rendered), ACCEPTED, REJECTED or back
   * to DRAFT. Sending also moves a linked enquiry to "Quotation sent".
   */
  app.post("/quotations/:id/status", { bodyLimit: 5 * 1024 * 1024, preHandler: guard("quotations.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z
      .object({
        status: z.enum(QUOTATION_STATUSES),
        notify: z.boolean().default(false),
        /** Base64 PDF (about 3 MB of PDF at most), attached to the email. */
        pdf: z.string().max(4_000_000).optional(),
      })
      .parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const quote = await tx.quotation.findFirst({ where: { id, organizationId: ctx.orgId }, include: { lead: true, customer: true } });
      if (!quote) throw notFound("Quotation");
      const row = await tx.quotation.update({ where: { id }, data: { status: body.status, ...(body.status === "SENT" ? { sentAt: new Date() } : {}) }, include });

      let queued = 0;
      if (body.status === "SENT") {
        if (quote.lead && ["NEW", "CONTACTED", "QUALIFIED", "CONSULTATION"].includes(quote.lead.status)) {
          await tx.lead.update({ where: { id: quote.lead.id }, data: { status: "QUOTED" } });
        }
        if (quote.leadId) {
          await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: quote.leadId, type: "STATUS", body: `Quotation ${quote.number} sent — ${inr(quote.total)}`, membershipId: ctx.membershipId } });
        }
        if (body.notify) {
          const to = { name: quote.clientName || quote.customer?.name || "", email: quote.clientEmail ?? quote.customer?.email ?? quote.lead?.email, phone: quote.clientPhone ?? quote.customer?.phone ?? quote.lead?.phone };
          if (!to.email && !to.phone) throw badRequest("Add the client's email or phone number before sending");
          const org = await tx.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { name: true } });
          queued = await queueMessage(tx, ctx.orgId, "quotation.sent", to, [to.name, org.name, quote.number, inr(quote.total), fmtDate(quote.validUntil)], {
            entity: "Quotation",
            entityId: quote.id,
            attachment: body.pdf ? { filename: `${quote.number}.pdf`, content: body.pdf, contentType: "application/pdf" } : undefined,
          });
        }
      }
      if (body.status === "ACCEPTED" && quote.leadId) {
        await tx.leadActivity.create({ data: { organizationId: ctx.orgId, leadId: quote.leadId, type: "STATUS", body: `Quotation ${quote.number} accepted`, membershipId: ctx.membershipId } });
      }
      await audit(ctx, `quotation.${body.status.toLowerCase()}`, "Quotation", id, tx);
      return { row, queued };
    });
    return { data: shapeQuote(result.row), queued: result.queued };
  });

  app.post("/quotations/:id/duplicate", { preHandler: guard("quotations.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const src = await prisma.quotation.findFirst({ where: { id, organizationId: ctx.orgId } });
    if (!src) throw notFound("Quotation");
    const number = await nextNumber(
      "QT",
      (startsWith) => prisma.quotation.count({ where: { organizationId: ctx.orgId, number: { startsWith } } }),
      async (number) => !!(await prisma.quotation.count({ where: { organizationId: ctx.orgId, number } })),
    );
    const { id: _id, createdAt: _c, sentAt: _s, archivedAt: _a, bookingId: _b, ...rest } = src;
    const now = new Date();
    const row = await prisma.quotation.create({ data: { ...rest, number, status: "DRAFT", issueDate: now, validUntil: new Date(now.getTime() + 15 * 86400_000) }, include });
    return { data: shapeQuote(row) };
  });

  app.post("/quotations/:id/archive", { preHandler: guard("quotations.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const { archived } = z.object({ archived: z.boolean().default(true) }).parse(req.body ?? {});
    const r = await prisma.quotation.updateMany({ where: { id, organizationId: ctx.orgId }, data: { archivedAt: archived ? new Date() : null } });
    if (!r.count) throw notFound("Quotation");
    return { ok: true };
  });

  app.delete("/quotations/:id", { preHandler: guard("quotations.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const quote = await prisma.quotation.findFirst({ where: { id, organizationId: ctx.orgId } });
    if (!quote) throw notFound("Quotation");
    if (quote.status === "ACCEPTED") throw conflict("An accepted quotation is part of the client's record — archive it instead");
    await prisma.quotation.delete({ where: { id } });
    await audit(ctx, "quotation.deleted", "Quotation", id);
    return { ok: true };
  });
}

/** Validate the lead/customer/branch a quotation points at, and inherit the customer from the lead. */
async function resolveLinks(tx: Prisma.TransactionClient, orgId: string, body: { leadId?: string | null; customerId?: string | null; branchId?: string | null }) {
  let { leadId = null, customerId = null, branchId = null } = body;
  if (leadId) {
    const lead = await tx.lead.findFirst({ where: { id: leadId, organizationId: orgId }, select: { customerId: true, branchId: true } });
    if (!lead) throw notFound("Lead");
    customerId ??= lead.customerId;
    branchId ??= lead.branchId;
  }
  if (customerId && !(await tx.customer.count({ where: { id: customerId, organizationId: orgId } }))) throw notFound("Customer");
  if (branchId && !(await tx.branch.count({ where: { id: branchId, organizationId: orgId } }))) throw notFound("Branch");
  return { leadId, customerId, branchId };
}
