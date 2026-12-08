/**
 * CSV import. The browser parses the file and maps its columns to the field
 * keys in IMPORT_ENTITIES; this endpoint receives plain rows in batches.
 *
 * Built for bringing in years of old records:
 *  - dates and amounts are parsed leniently ("22.10.2026", "Rs 1,25,000/-");
 *  - every row is validated and saved on its own, so one bad row never blocks
 *    the rest — the response lists each skipped or failed row with the reason;
 *  - `dryRun` checks everything without writing;
 *  - importing the same file twice does not create duplicates;
 *  - imported records create no tasks and send no client messages.
 */
import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard, type TenantContext } from "../../plugins/auth.js";
import { BOOKING_STATUSES, BOOKING_STATUS_LABEL, EVENT_TYPES, EXPENSE_CATEGORIES, IMPORT_ENTITY_KEYS, LEAD_SOURCES, LEAD_STATUSES, LEAD_STATUS_LABEL, PAYMENT_METHODS, PRIORITIES, type ImportEntity } from "../../shared/domain.js";
import { assertBranchInOrg, audit } from "../../shared/scope.js";
import { nextNumber, parseAmount, parseLooseDate } from "../../services/format.js";
import { findDuplicates, phoneKey } from "../customers/routes.js";

type Row = Record<string, string | undefined>;
type Outcome = { status: "created" | "skipped"; note?: string };
class RowError extends Error {}

const HOUR = 3600_000;
const text = (v: string | undefined) => (v ?? "").trim();
const norm = (v: string | undefined) => text(v).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function need(row: Row, key: string, label: string) {
  const v = text(row[key]);
  if (!v) throw new RowError(`${label} is missing`);
  return v;
}

function dateOf(row: Row, key: string, label: string, required: true): Date;
function dateOf(row: Row, key: string, label: string, required?: false): Date | null;
function dateOf(row: Row, key: string, label: string, required = false) {
  const raw = text(row[key]);
  if (!raw) {
    if (required) throw new RowError(`${label} is missing`);
    return null;
  }
  const d = parseLooseDate(raw);
  if (!d || d.getFullYear() < 1990 || d.getFullYear() > 2100) throw new RowError(`${label} "${raw}" is not a date I can read (use DD.MM.YYYY or YYYY-MM-DD)`);
  return d;
}

function amountOf(row: Row, key: string, label: string) {
  const raw = text(row[key]);
  if (!raw) return null;
  const n = parseAmount(raw);
  if (n == null || n < 0) throw new RowError(`${label} "${raw}" is not an amount`);
  return n;
}

function emailOf(row: Row) {
  const e = text(row.email).toLowerCase();
  if (e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new RowError(`Email "${e}" is not valid`);
  return e || null;
}

/** Match free text against a list of codes and their labels ("Quotation sent" → QUOTED). */
function pick<T extends string>(raw: string | undefined, codes: readonly T[], labels: Partial<Record<T, string>> = {}, synonyms: Record<string, T> = {}): T | null {
  const v = norm(raw);
  if (!v) return null;
  for (const c of codes) if (norm(c) === v || norm(labels[c]) === v) return c;
  for (const [needle, code] of Object.entries(synonyms)) if (v.includes(needle)) return code;
  return null;
}

const SOURCE_SYNONYMS: Record<string, (typeof LEAD_SOURCES)[number]> = { insta: "INSTAGRAM", face: "FACEBOOK", fb: "FACEBOOK", whats: "WHATSAPP", web: "WEBSITE", google: "WEBSITE", walk: "WALK_IN", refer: "REFERRAL", friend: "REFERRAL", plan: "PLANNER", camp: "CAMPAIGN", advert: "CAMPAIGN", call: "PHONE", phone: "PHONE" };
const METHOD_SYNONYMS: Record<string, (typeof PAYMENT_METHODS)[number]> = { upi: "UPI", gpay: "UPI", "google pay": "UPI", phonepe: "UPI", paytm: "UPI", card: "CARD", neft: "BANK_TRANSFER", imps: "BANK_TRANSFER", rtgs: "BANK_TRANSFER", bank: "BANK_TRANSFER", transfer: "BANK_TRANSFER", cash: "CASH", cheque: "CHEQUE", check: "CHEQUE" };
const BOOKING_SYNONYMS: Record<string, (typeof BOOKING_STATUSES)[number]> = { complete: "COMPLETED", done: "COMPLETED", closed: "COMPLETED", deliver: "DELIVERED", cancel: "CANCELLED", confirm: "CONFIRMED", booked: "CONFIRMED", edit: "EDITING", tentative: "TENTATIVE", pending: "TENTATIVE", progress: "IN_PROGRESS" };
const LEAD_SYNONYMS: Record<string, (typeof LEAD_STATUSES)[number]> = { won: "WON", convert: "WON", booked: "WON", lost: "LOST", drop: "LOST", "not interested": "LOST", quot: "QUOTED", negot: "NEGOTIATION", contact: "CONTACTED", "follow": "CONTACTED", qualif: "QUALIFIED", consult: "CONSULTATION", meeting: "CONSULTATION", new: "NEW" };

const eventTypeOf = (raw: string | undefined) => {
  const v = text(raw);
  if (!v) return EVENT_TYPES[0];
  return EVENT_TYPES.find((e) => norm(e) === norm(v)) ?? v.slice(0, 60);
};

/** A date typed without a time lands at midnight India time; start the day at 9 am instead. */
const atNine = (d: Date) => ((d.getTime() + 330 * 60_000) % (24 * HOUR) === 0 ? new Date(d.getTime() + 9 * HOUR) : d);

interface Env {
  ctx: TenantContext;
  branchId: string;
  branchCity: string | null;
  dryRun: boolean;
}

// ─── Per-entity importers ────────────────────────────────────────────────────

async function importCustomer(row: Row, env: Env): Promise<Outcome> {
  const name = need(row, "name", "Name");
  const email = emailOf(row);
  const phone = text(row.phone) || null;
  if ((await findDuplicates(env.ctx, email, phone)).length) return { status: "skipped", note: "A customer with this phone or email already exists" };
  if (!email && !phone && (await prisma.customer.count({ where: { organizationId: env.ctx.orgId, name: { equals: name, mode: "insensitive" } } }))) {
    return { status: "skipped", note: "A customer with this name already exists (no phone or email to tell them apart)" };
  }
  if (env.dryRun) return { status: "created" };
  await prisma.customer.create({
    data: {
      organizationId: env.ctx.orgId, branchId: env.branchId, name, email, phone, city: text(row.city) || env.branchCity,
      type: /bus|corp|company/i.test(text(row.type)) ? "BUSINESS" : "INDIVIDUAL",
      source: pick(row.source, LEAD_SOURCES, {}, SOURCE_SYNONYMS) ?? (text(row.source) || null),
      tags: text(row.tags).split(/[,;|]/).map((t) => t.trim()).filter(Boolean).join(","),
      notes: text(row.notes) || null,
    },
  });
  return { status: "created" };
}

async function importLead(row: Row, env: Env): Promise<Outcome> {
  const name = need(row, "name", "Name");
  const email = emailOf(row);
  const phone = text(row.phone) || null;
  const eventDate = dateOf(row, "eventDate", "Event date");
  const createdAt = dateOf(row, "createdAt", "Enquiry date");
  const eventType = eventTypeOf(row.eventType);
  const key = phoneKey(phone);
  const twin = await prisma.lead.findFirst({
    where: {
      organizationId: env.ctx.orgId, eventType,
      OR: [
        ...(email ? [{ email }] : []),
        ...(key.length >= 8 ? [{ phone: { endsWith: key.slice(-8) } }] : []),
        ...(!email && key.length < 8 ? [{ name: { equals: name, mode: "insensitive" as const }, eventDate }] : []),
      ],
    },
    select: { id: true },
  });
  if (twin) return { status: "skipped", note: "This enquiry is already in the pipeline" };
  if (env.dryRun) return { status: "created" };
  const customers = await findDuplicates(env.ctx, email, phone);
  const status = pick(row.status, LEAD_STATUSES, LEAD_STATUS_LABEL, LEAD_SYNONYMS) ?? "NEW";
  await prisma.lead.create({
    data: {
      organizationId: env.ctx.orgId, branchId: env.branchId, name, email, phone, eventType, eventDate,
      source: pick(row.source, LEAD_SOURCES, {}, SOURCE_SYNONYMS) ?? "PHONE",
      location: text(row.location) || null,
      budget: amountOf(row, "budget", "Budget"),
      status,
      priority: pick(row.priority, PRIORITIES) ?? "MEDIUM",
      notes: text(row.notes) || null,
      customerId: customers.length === 1 ? customers[0].id : null,
      assignedToId: env.ctx.membershipId,
      ...(createdAt ? { createdAt } : {}),
      activities: { create: { organizationId: env.ctx.orgId, type: "NOTE", body: `Imported by ${env.ctx.actorName}.`, membershipId: env.ctx.membershipId } },
    },
  });
  return { status: "created" };
}

async function importBooking(row: Row, env: Env): Promise<Outcome> {
  const { ctx } = env;
  const customerName = need(row, "customerName", "Customer name");
  const email = emailOf(row);
  const phone = text(row.phone) || null;
  const startsAt = atNine(dateOf(row, "eventDate", "Event date", true));
  const endRaw = dateOf(row, "eventEndDate", "Event end date");
  let endsAt = endRaw ? new Date(atNine(endRaw).getTime() + 12 * HOUR) : new Date(startsAt.getTime() + 8 * HOUR);
  if (endsAt <= startsAt) endsAt = new Date(startsAt.getTime() + 8 * HOUR);
  const eventType = eventTypeOf(row.eventType);
  const title = text(row.title) || `${customerName} — ${eventType}`;
  const total = amountOf(row, "totalAmount", "Total amount") ?? 0;
  const paidRaw = amountOf(row, "amountPaid", "Amount paid") ?? 0;
  if (paidRaw > total && total > 0) throw new RowError(`Amount paid (${paidRaw}) is more than the total (${total})`);
  const paid = total > 0 ? paidRaw : 0;
  const paymentDate = dateOf(row, "paymentDate", "Payment date") ?? startsAt;
  const now = new Date();
  const status = pick(row.status, BOOKING_STATUSES, BOOKING_STATUS_LABEL, BOOKING_SYNONYMS) ?? (endsAt < now ? "COMPLETED" : "CONFIRMED");
  const givenNumber = text(row.bookingNumber).slice(0, 40);

  if (givenNumber && (await prisma.booking.count({ where: { organizationId: ctx.orgId, number: givenNumber } }))) return { status: "skipped", note: `Booking ${givenNumber} already exists` };
  const existing = await findDuplicates(ctx, email, phone);
  const known = existing[0] ?? (!email && !phone ? await prisma.customer.findFirst({ where: { organizationId: ctx.orgId, name: { equals: customerName, mode: "insensitive" } } }) : null);
  if (known && !givenNumber) {
    const twin = await prisma.booking.count({ where: { organizationId: ctx.orgId, customerId: known.id, events: { some: { startsAt } } } });
    if (twin) return { status: "skipped", note: "This customer already has a booking on that date" };
  }
  if (env.dryRun) return { status: "created" };

  await prisma.$transaction(async (tx) => {
    const customer = known ?? (await tx.customer.create({ data: { organizationId: ctx.orgId, branchId: env.branchId, name: customerName, email, phone, city: text(row.city) || env.branchCity, source: "IMPORT" } }));
    const number =
      givenNumber ||
      (await nextNumber(
        "BK",
        (startsWith) => tx.booking.count({ where: { organizationId: ctx.orgId, number: { startsWith } } }),
        async (n) => !!(await tx.booking.count({ where: { organizationId: ctx.orgId, number: n } })),
      ));
    const booking = await tx.booking.create({
      data: {
        organizationId: ctx.orgId, branchId: env.branchId, number, customerId: customer.id, title, eventType, status,
        totalAmount: total, discount: 0, taxAmount: 0, notes: text(row.notes) || null,
        deliveryDeadline: new Date(endsAt.getTime() + 30 * 24 * HOUR),
        createdAt: startsAt < now ? startsAt : now,
        events: { create: [{ organizationId: ctx.orgId, name: eventType, startsAt, endsAt, venue: text(row.venue) || null, city: text(row.city) || null }] },
        history: { create: { organizationId: ctx.orgId, toStatus: status, actorName: ctx.actorName, note: "Imported from CSV" } },
      },
    });
    const invoiced = total > 0 && !["DRAFT", "TENTATIVE", "QUOTED"].includes(status) && !(status === "CANCELLED" && !paid);
    if (!invoiced) return;
    const dueDate = startsAt;
    const invoice = await tx.invoice.create({
      data: {
        organizationId: ctx.orgId, bookingId: booking.id, customerId: customer.id,
        number: await nextNumber(
          "INV",
          (startsWith) => tx.invoice.count({ where: { organizationId: ctx.orgId, number: { startsWith } } }),
          async (n) => !!(await tx.invoice.count({ where: { organizationId: ctx.orgId, number: n } })),
        ),
        issueDate: startsAt < now ? startsAt : now, dueDate,
        status: status === "CANCELLED" ? (paid ? "PARTIAL" : "VOID") : paid >= total ? "PAID" : dueDate < now ? "OVERDUE" : paid > 0 ? "PARTIAL" : "ISSUED",
        subtotal: total, tax: 0, total, amountPaid: paid,
        items: { create: [{ description: title, quantity: 1, unitPrice: total, amount: total }] },
      },
    });
    if (paid > 0) {
      await tx.payment.create({
        data: {
          organizationId: ctx.orgId, invoiceId: invoice.id, bookingId: booking.id, customerId: customer.id, amount: paid,
          method: pick(row.paymentMethod, PAYMENT_METHODS, {}, METHOD_SYNONYMS) ?? "CASH",
          kind: paid >= total ? "FINAL" : "ADVANCE", reference: "Imported", paidAt: paymentDate > now ? now : paymentDate,
        },
      });
    }
  });
  return { status: "created" };
}

async function importExpense(row: Row, env: Env): Promise<Outcome> {
  const date = dateOf(row, "date", "Date", true);
  const amount = amountOf(row, "amount", "Amount");
  if (!amount) throw new RowError("Amount is missing");
  const category = pick(row.category, EXPENSE_CATEGORIES, {}, { salary: "Salaries", wage: "Salaries", rent: "Rent", camera: "Equipment", lens: "Equipment", gear: "Equipment", fuel: "Travel", petrol: "Travel", cab: "Travel", hotel: "Travel", flight: "Travel", album: "Printing & albums", print: "Printing & albums", advert: "Marketing", promo: "Marketing", subscription: "Software", adobe: "Software", freelanc: "Freelancers", electric: "Utilities", internet: "Utilities", bill: "Utilities" }) ?? "Other";
  const description = text(row.description) || text(row.category) || category;
  if (await prisma.expense.count({ where: { organizationId: env.ctx.orgId, date, amount, description } })) return { status: "skipped", note: "This expense is already recorded" };
  if (env.dryRun) return { status: "created" };
  await prisma.expense.create({ data: { organizationId: env.ctx.orgId, branchId: env.branchId, category, description: description.slice(0, 200), vendor: text(row.vendor) || null, amount, date } });
  return { status: "created" };
}

const IMPORTERS: Record<ImportEntity, (row: Row, env: Env) => Promise<Outcome>> = { customers: importCustomer, leads: importLead, bookings: importBooking, expenses: importExpense };

const friendly = (err: unknown) => {
  if (err instanceof RowError) return err.message;
  const e = err as Prisma.PrismaClientKnownRequestError;
  if (e?.code === "P2002") return "A record with these details already exists";
  return "Could not save this row";
};

export async function importRoutes(app: FastifyInstance) {
  app.post("/import/:entity", { bodyLimit: 5 * 1024 * 1024, preHandler: guard("data.import") }, async (req) => {
    const ctx = ctxOf(req);
    const { entity } = z.object({ entity: z.enum(IMPORT_ENTITY_KEYS as [ImportEntity, ...ImportEntity[]]) }).parse(req.params);
    const body = z
      .object({
        branchId: z.string(),
        dryRun: z.boolean().default(false),
        /** Row number of the first row in this batch, so messages match the spreadsheet. */
        offset: z.number().int().nonnegative().default(0),
        rows: z.array(z.record(z.string().optional())).min(1).max(250),
      })
      .parse(req.body);
    await assertBranchInOrg(ctx, body.branchId);
    const branch = await prisma.branch.findUniqueOrThrow({ where: { id: body.branchId }, select: { city: true } });
    const env: Env = { ctx, branchId: body.branchId, branchCity: branch.city, dryRun: body.dryRun };

    const result = { created: 0, skipped: 0, failed: 0, issues: [] as { row: number; kind: "skipped" | "error"; message: string }[] };
    for (let i = 0; i < body.rows.length; i++) {
      // +2: one for the header line, one because spreadsheets count from 1.
      const rowNo = body.offset + i + 2;
      try {
        const out = await IMPORTERS[entity](body.rows[i], env);
        if (out.status === "created") result.created++;
        else {
          result.skipped++;
          result.issues.push({ row: rowNo, kind: "skipped", message: out.note ?? "Skipped" });
        }
      } catch (err) {
        if (!(err instanceof RowError)) req.log.warn({ err, rowNo, entity }, "import row failed");
        result.failed++;
        result.issues.push({ row: rowNo, kind: "error", message: friendly(err) });
      }
    }
    if (!body.dryRun && result.created) await audit(ctx, `import.${entity}`, "Import", `${result.created} rows`);
    return { data: { ...result, dryRun: body.dryRun } };
  });
}
