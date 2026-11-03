/**
 * Loads prisma/seed-data/*.json into the database.
 * Regenerate the JSON with `npm run seed:generate` (dates shift to today).
 */
import "../src/env.js";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DIR = join(dirname(fileURLToPath(import.meta.url)), "seed-data");
const load = <T = any>(name: string): T[] => JSON.parse(readFileSync(join(DIR, `${name}.json`), "utf8"));
const DEMO_PASSWORD = "password123";

async function main() {
  console.log("Clearing existing data…");
  // Children before parents so restrictive foreign keys never block.
  for (const model of [
    "mediaAsset", "gallery", "task", "leadActivity", "lead", "payment", "invoiceItem", "invoice",
    "expense", "quotation", "resourceReservation", "bookingHistory", "bookingAssignment", "bookingEvent",
    "booking", "resource", "customer", "packageItem", "package", "service", "branchMembership",
    "membership", "branch", "auditLog", "session", "organization", "user",
  ] as const) {
    await (prisma[model] as any).deleteMany();
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await prisma.organization.createMany({ data: load("organizations") });
  await prisma.branch.createMany({ data: load("branches") });
  await prisma.user.createMany({ data: load("users").map((u) => ({ ...u, passwordHash })) });

  const memberships = load("memberships");
  await prisma.membership.createMany({ data: memberships.map(({ branches, ...m }) => m) });
  await prisma.branchMembership.createMany({
    data: memberships.flatMap((m) => m.branches.map((branchId: string) => ({ membershipId: m.id, branchId }))),
  });

  await prisma.service.createMany({ data: load("services") });
  const packages = load("packages");
  await prisma.package.createMany({ data: packages.map(({ items, ...p }) => p) });
  await prisma.packageItem.createMany({
    data: packages.flatMap((p) => p.items.map(([serviceId, quantity]: [string, number]) => ({ packageId: p.id, serviceId, quantity }))),
  });
  await prisma.resource.createMany({ data: load("resources") });
  await prisma.customer.createMany({ data: load("customers") });

  await prisma.booking.createMany({ data: load("bookings") });
  await prisma.bookingEvent.createMany({ data: load("bookingEvents") });
  await prisma.bookingAssignment.createMany({ data: load("assignments") });
  await prisma.bookingHistory.createMany({ data: load("bookingHistory") });
  await prisma.resourceReservation.createMany({ data: load("reservations") });
  await prisma.quotation.createMany({ data: load("quotations") });

  const invoices = load("invoices");
  await prisma.invoice.createMany({ data: invoices.map(({ items, ...i }) => i) });
  await prisma.invoiceItem.createMany({
    data: invoices.flatMap((inv) => inv.items.map((it: any) => ({ ...it, invoiceId: inv.id }))),
  });
  await prisma.payment.createMany({ data: load("payments") });
  await prisma.expense.createMany({ data: load("expenses") });

  await prisma.lead.createMany({ data: load("leads") });
  await prisma.leadActivity.createMany({ data: load("leadActivities") });
  await prisma.task.createMany({ data: load("tasks") });
  await prisma.gallery.createMany({ data: load("galleries") });
  await prisma.mediaAsset.createMany({ data: load("mediaAssets") });
  await prisma.auditLog.createMany({ data: load("auditLogs") });

  const counts = {
    organizations: await prisma.organization.count(),
    users: await prisma.user.count(),
    customers: await prisma.customer.count(),
    leads: await prisma.lead.count(),
    bookings: await prisma.booking.count(),
    invoices: await prisma.invoice.count(),
    galleries: await prisma.gallery.count(),
    mediaAssets: await prisma.mediaAsset.count(),
  };
  console.log("Seeded:", counts);
  console.log(`\nLog in with any demo account, password "${DEMO_PASSWORD}" — e.g. arjun@lenscraft.in (owner)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
