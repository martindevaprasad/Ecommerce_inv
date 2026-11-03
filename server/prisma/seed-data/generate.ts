/**
 * Generates realistic dummy data as JSON files in this folder.
 * Deterministic (seeded PRNG) so diffs stay stable; dates are relative to the
 * BASE_DATE env var or today. Run: npm run seed:generate, then npm run db:seed.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_DATE ? new Date(process.env.BASE_DATE) : new Date();
BASE.setHours(0, 0, 0, 0);

// mulberry32 — tiny deterministic PRNG
let seed = 20261030;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
const pad = (n: number, w = 3) => String(n).padStart(w, "0");
const days = (n: number, hour = 0) => {
  const d = new Date(BASE);
  d.setDate(d.getDate() + n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const addHours = (iso: string, h: number) => new Date(new Date(iso).getTime() + h * 3600_000).toISOString();
const round = (n: number, to = 500) => Math.round(n / to) * to;

const FIRST = ["Aarav", "Aditi", "Akash", "Ananya", "Arjun", "Bhavya", "Deepak", "Divya", "Gautham", "Harini", "Ishaan", "Janani", "Karthik", "Kavya", "Lakshmi", "Madhan", "Meera", "Naveen", "Nithya", "Pooja", "Pranav", "Rahul", "Ramya", "Sanjay", "Shalini", "Siddharth", "Sneha", "Surya", "Swathi", "Tarun", "Varun", "Vidya", "Vignesh", "Yamini", "Abdul", "Fathima", "Joseph", "Mary", "Rohan", "Sara"];
const LAST = ["Krishnan", "Iyer", "Menon", "Raman", "Subramanian", "Pillai", "Nair", "Reddy", "Sharma", "Rao", "Natarajan", "Chandran", "Shankar", "Varghese", "Khan", "Joseph", "Balaji", "Ganesan", "Mohan", "Prakash"];
const VENUES: Record<string, string[]> = {
  Chennai: ["ITC Grand Chola", "The Leela Palace", "Taj Coromandel", "Sri Mahal Kalyana Mandapam", "Hyatt Regency", "Courtyard by Marriott", "ECR Beach Resort"],
  Coimbatore: ["Le Meridien", "Vivanta Coimbatore", "Codissia Hall", "Sree Annapoorna Mahal", "Radisson Blu"],
  Madurai: ["Heritage Madurai", "The Gateway Hotel", "Meenakshi Mahal", "Fortune Pandiyan"],
  Bengaluru: ["The Oberoi", "ITC Gardenia", "Taj West End", "Studio Floor A", "Cubbon Park", "Whitefield Office Park"],
};

// ─── Organizations, branches, users ──────────────────────────────────────────

const organizations = [
  { id: "org_lenscraft", name: "LensCraft Photography", slug: "lenscraft", businessType: "Wedding Photography", email: "hello@lenscraft.in", phone: "+91 44 4000 1200", country: "India", currency: "INR", timezone: "Asia/Kolkata", plan: "GROWTH", brandColor: "#7c3aed", onboarding: "account,organization,branch,services,packages,team,import" },
  { id: "org_pixelstory", name: "Pixel Story Studios", slug: "pixelstory", businessType: "Portrait & Commercial", email: "studio@pixelstory.in", phone: "+91 80 4100 7788", country: "India", currency: "INR", timezone: "Asia/Kolkata", plan: "STARTER", brandColor: "#0891b2", onboarding: "account,organization,branch,services" },
];

const branches = [
  { id: "br_chn", organizationId: "org_lenscraft", name: "Chennai Studio", code: "CHN", city: "Chennai", state: "Tamil Nadu", address: "14 Khader Nawaz Khan Rd, Nungambakkam", phone: "+91 44 4000 1200", isPrimary: true },
  { id: "br_cbe", organizationId: "org_lenscraft", name: "Coimbatore Studio", code: "CBE", city: "Coimbatore", state: "Tamil Nadu", address: "220 Race Course Rd", phone: "+91 422 400 5511", isPrimary: false },
  { id: "br_mdu", organizationId: "org_lenscraft", name: "Madurai Studio", code: "MDU", city: "Madurai", state: "Tamil Nadu", address: "9 Bypass Rd, Ellis Nagar", phone: "+91 452 400 8833", isPrimary: false },
  { id: "br_blr", organizationId: "org_pixelstory", name: "Indiranagar Studio", code: "BLR", city: "Bengaluru", state: "Karnataka", address: "100 Feet Rd, Indiranagar", phone: "+91 80 4100 7788", isPrimary: true },
];

// All demo accounts use the password "password123" (hashed by seed.ts).
const users = [
  { id: "usr_arjun", name: "Arjun Menon", email: "arjun@lenscraft.in", phone: "+91 98400 11111" },
  { id: "usr_priya", name: "Priya Raman", email: "priya@lenscraft.in", phone: "+91 98400 22222" },
  { id: "usr_karthik", name: "Karthik Subramanian", email: "karthik@lenscraft.in", phone: "+91 98400 33333" },
  { id: "usr_divya", name: "Divya Natarajan", email: "divya@lenscraft.in", phone: "+91 98400 44444" },
  { id: "usr_vikram", name: "Vikram Rao", email: "vikram@lenscraft.in", phone: "+91 98400 55555" },
  { id: "usr_sneha", name: "Sneha Iyer", email: "sneha@lenscraft.in", phone: "+91 98400 66666" },
  { id: "usr_lokesh", name: "Lokesh Pandian", email: "lokesh@lenscraft.in", phone: "+91 98400 77777" },
  { id: "usr_rahul", name: "Rahul Das", email: "rahul@lenscraft.in", phone: "+91 98400 88888" },
  { id: "usr_meena", name: "Meena Krishnan", email: "meena@lenscraft.in", phone: "+91 98400 99999" },
  { id: "usr_anitha", name: "Anitha Joseph", email: "anitha@lenscraft.in", phone: "+91 98401 12121" },
  { id: "usr_neha", name: "Neha Kapoor", email: "neha@pixelstory.in", phone: "+91 99000 10101" },
  { id: "usr_ravi", name: "Ravi Shetty", email: "ravi@pixelstory.in", phone: "+91 99000 20202" },
  { id: "usr_asha", name: "Asha Gowda", email: "asha@pixelstory.in", phone: "+91 99000 30303" },
];

const memberships = [
  { id: "mem_arjun", organizationId: "org_lenscraft", userId: "usr_arjun", role: "OWNER", title: "Founder & Lead Photographer", branchScope: "ALL", branches: [] as string[] },
  { id: "mem_priya", organizationId: "org_lenscraft", userId: "usr_priya", role: "BRANCH_MANAGER", title: "Chennai Branch Manager", branchScope: "SELECTED", branches: ["br_chn"] },
  { id: "mem_karthik", organizationId: "org_lenscraft", userId: "usr_karthik", role: "SALES_MANAGER", title: "Head of Sales", branchScope: "ALL", branches: [] },
  { id: "mem_divya", organizationId: "org_lenscraft", userId: "usr_divya", role: "SALES_EXECUTIVE", title: "Sales Executive", branchScope: "SELECTED", branches: ["br_cbe"] },
  { id: "mem_vikram", organizationId: "org_lenscraft", userId: "usr_vikram", role: "PHOTOGRAPHER", title: "Senior Photographer", branchScope: "SELECTED", branches: ["br_cbe"] },
  { id: "mem_sneha", organizationId: "org_lenscraft", userId: "usr_sneha", role: "PHOTOGRAPHER", title: "Candid Photographer", branchScope: "SELECTED", branches: ["br_chn"] },
  { id: "mem_lokesh", organizationId: "org_lenscraft", userId: "usr_lokesh", role: "PHOTOGRAPHER", title: "Cinematographer", branchScope: "SELECTED", branches: ["br_mdu"] },
  { id: "mem_rahul", organizationId: "org_lenscraft", userId: "usr_rahul", role: "EDITOR", title: "Lead Editor", branchScope: "ALL", branches: [] },
  { id: "mem_meena", organizationId: "org_lenscraft", userId: "usr_meena", role: "ACCOUNTANT", title: "Accounts", branchScope: "ALL", branches: [] },
  { id: "mem_anitha", organizationId: "org_lenscraft", userId: "usr_anitha", role: "COORDINATOR", title: "Studio Coordinator", branchScope: "SELECTED", branches: ["br_chn"] },
  // Arjun also helps run a second organization — demonstrates org switching.
  { id: "mem_arjun_px", organizationId: "org_pixelstory", userId: "usr_arjun", role: "ADMIN", title: "Consulting Partner", branchScope: "ALL", branches: [] },
  { id: "mem_neha", organizationId: "org_pixelstory", userId: "usr_neha", role: "OWNER", title: "Founder", branchScope: "ALL", branches: [] },
  { id: "mem_ravi", organizationId: "org_pixelstory", userId: "usr_ravi", role: "PHOTOGRAPHER", title: "Studio Photographer", branchScope: "ALL", branches: [] },
  { id: "mem_asha", organizationId: "org_pixelstory", userId: "usr_asha", role: "SALES_EXECUTIVE", title: "Client Relations", branchScope: "ALL", branches: [] },
];

// ─── Catalog ─────────────────────────────────────────────────────────────────

const services = [
  ["svc_wed", "org_lenscraft", "Wedding photography", "Photography", 40000, "PER_DAY"],
  ["svc_cand", "org_lenscraft", "Candid photography", "Photography", 25000, "PER_DAY"],
  ["svc_cine", "org_lenscraft", "Cinematography", "Video", 45000, "PER_DAY"],
  ["svc_prew", "org_lenscraft", "Pre-wedding shoot", "Photography", 30000, "FIXED"],
  ["svc_drone", "org_lenscraft", "Drone coverage", "Video", 12000, "PER_DAY"],
  ["svc_album", "org_lenscraft", "Premium album (40 sheets)", "Prints", 18000, "FIXED"],
  ["svc_mat", "org_lenscraft", "Maternity shoot", "Photography", 15000, "FIXED"],
  ["svc_new", "org_lenscraft", "Newborn shoot", "Photography", 12000, "FIXED"],
  ["svc_px_port", "org_pixelstory", "Studio portrait session", "Photography", 6000, "HOURLY"],
  ["svc_px_head", "org_pixelstory", "Corporate headshots", "Photography", 1500, "PER_UNIT"],
  ["svc_px_prod", "org_pixelstory", "Product photography", "Commercial", 800, "PER_UNIT"],
  ["svc_px_event", "org_pixelstory", "Corporate event coverage", "Photography", 25000, "PER_DAY"],
].map(([id, organizationId, name, category, basePrice, unit]) => ({ id, organizationId, name, category, basePrice, unit, description: null }));

const packages = [
  { id: "pkg_ess", organizationId: "org_lenscraft", name: "Essential", description: "One photographer, 6 hours, 300 edited photographs", price: 15000, hours: 6, photographers: 1, deliverables: 300, advancePercent: 30, featured: false, items: [["svc_wed", 1]] },
  { id: "pkg_prem", organizationId: "org_lenscraft", name: "Premium", description: "Two photographers, candid + traditional, online gallery", price: 35000, hours: 10, photographers: 2, deliverables: 600, advancePercent: 30, featured: true, items: [["svc_wed", 1], ["svc_cand", 1]] },
  { id: "pkg_comp", organizationId: "org_lenscraft", name: "Wedding Complete", description: "Multi-event coverage, cinematography, drone and premium album", price: 85000, hours: 24, photographers: 3, deliverables: 1500, advancePercent: 40, featured: true, items: [["svc_wed", 2], ["svc_cand", 2], ["svc_cine", 1], ["svc_drone", 1], ["svc_album", 1]] },
  { id: "pkg_prewed", organizationId: "org_lenscraft", name: "Pre-wedding Story", description: "Half-day outdoor shoot with 2 looks", price: 30000, hours: 5, photographers: 1, deliverables: 120, advancePercent: 50, featured: false, items: [["svc_prew", 1]] },
  { id: "pkg_little", organizationId: "org_lenscraft", name: "Little Moments", description: "Maternity or newborn studio session", price: 12000, hours: 3, photographers: 1, deliverables: 60, advancePercent: 50, featured: false, items: [["svc_new", 1]] },
  { id: "pkg_px_port", organizationId: "org_pixelstory", name: "Portrait Hour", description: "1 hour studio session, 20 retouched images", price: 6000, hours: 1, photographers: 1, deliverables: 20, advancePercent: 100, featured: true, items: [["svc_px_port", 1]] },
  { id: "pkg_px_team", organizationId: "org_pixelstory", name: "Team Headshots (25)", description: "On-site headshots for up to 25 people", price: 32000, hours: 4, photographers: 1, deliverables: 25, advancePercent: 50, featured: false, items: [["svc_px_head", 25]] },
  { id: "pkg_px_cat", organizationId: "org_pixelstory", name: "Catalogue Batch (50)", description: "50 SKU white-background product images", price: 38000, hours: 8, photographers: 1, deliverables: 50, advancePercent: 50, featured: false, items: [["svc_px_prod", 50]] },
];

const resources = [
  { id: "res_chn_a", organizationId: "org_lenscraft", branchId: "br_chn", name: "Studio Floor A", type: "STUDIO" },
  { id: "res_chn_b", organizationId: "org_lenscraft", branchId: "br_chn", name: "Studio Floor B", type: "STUDIO" },
  { id: "res_chn_drone", organizationId: "org_lenscraft", branchId: "br_chn", name: "DJI Mavic 3 Pro", type: "EQUIPMENT" },
  { id: "res_cbe_a", organizationId: "org_lenscraft", branchId: "br_cbe", name: "Main Studio", type: "STUDIO" },
  { id: "res_cbe_van", organizationId: "org_lenscraft", branchId: "br_cbe", name: "Crew Van", type: "VEHICLE" },
  { id: "res_mdu_a", organizationId: "org_lenscraft", branchId: "br_mdu", name: "Studio Room", type: "STUDIO" },
  { id: "res_blr_a", organizationId: "org_pixelstory", branchId: "br_blr", name: "Cyclorama Studio", type: "STUDIO" },
  { id: "res_blr_light", organizationId: "org_pixelstory", branchId: "br_blr", name: "Profoto lighting kit", type: "EQUIPMENT" },
];

// ─── Customers ───────────────────────────────────────────────────────────────

type Customer = { id: string; organizationId: string; branchId: string; name: string; email: string; phone: string; city: string; type: string; source: string; tags: string; notes: string | null; createdAt: string };
const customers: Customer[] = [];
const orgBranches = (org: string) => branches.filter((b) => b.organizationId === org);
const SOURCES = ["WEBSITE", "PHONE", "WHATSAPP", "INSTAGRAM", "FACEBOOK", "WALK_IN", "REFERRAL", "PLANNER", "CAMPAIGN"];
const COMPANIES = ["Zentrix Labs", "Kaveri Textiles", "Nimbus Foods", "Orbit Fintech", "Saffron Retail", "Trident Motors", "BlueLeaf Organics", "Quantum Interiors"];

function makeCustomers(org: string, n: number, prefix: string) {
  for (let i = 1; i <= n; i++) {
    const br = pick(orgBranches(org));
    const business = org === "org_pixelstory" && chance(0.4);
    const first = pick(FIRST);
    const last = pick(LAST);
    const name = business ? pick(COMPANIES) : `${first} ${last}`;
    const handle = name.toLowerCase().replace(/[^a-z]+/g, ".");
    customers.push({
      id: `cus_${prefix}_${pad(i)}`,
      organizationId: org,
      branchId: br.id,
      name,
      email: `${handle}${i}@${business ? "company.in" : pick(["gmail.com", "outlook.com", "yahoo.co.in"])}`,
      phone: `+91 9${int(100000000, 999999999)}`,
      city: br.city,
      type: business ? "BUSINESS" : "INDIVIDUAL",
      source: pick(SOURCES),
      tags: [chance(0.3) ? "VIP" : "", chance(0.25) ? "Repeat" : "", chance(0.2) ? "Destination" : ""].filter(Boolean).join(","),
      notes: chance(0.3) ? pick(["Prefers WhatsApp communication.", "Referred by previous client.", "Wants traditional + candid mix.", "Budget sensitive; offer EMI on album.", "Very particular about skin tones in edits."]) : null,
      createdAt: days(-int(20, 360), 10),
    });
  }
}
makeCustomers("org_lenscraft", 72, "lc");
makeCustomers("org_pixelstory", 22, "px");

// ─── Bookings, events, assignments, finance, galleries, tasks ────────────────

const bookings: any[] = [];
const bookingEvents: any[] = [];
const assignments: any[] = [];
const history: any[] = [];
const reservations: any[] = [];
const invoices: any[] = [];
const payments: any[] = [];
const quotations: any[] = [];
const galleries: any[] = [];
const mediaAssets: any[] = [];
const tasks: any[] = [];

const crew: Record<string, string[]> = {
  br_chn: ["mem_sneha", "mem_arjun"],
  br_cbe: ["mem_vikram"],
  br_mdu: ["mem_lokesh"],
  br_blr: ["mem_ravi"],
};
const editors: Record<string, string> = { org_lenscraft: "mem_rahul", org_pixelstory: "mem_ravi" };
const ownerOf: Record<string, string> = { org_lenscraft: "mem_arjun", org_pixelstory: "mem_neha" };

function statusForOffset(offset: number): string {
  if (offset > 45) return pick(["TENTATIVE", "QUOTED", "CONFIRMED", "CONFIRMED"]);
  if (offset > 7) return pick(["CONFIRMED", "SCHEDULED", "SCHEDULED"]);
  if (offset >= 0) return "SCHEDULED";
  if (offset > -10) return pick(["IN_PROGRESS", "EDITING"]);
  if (offset > -30) return pick(["EDITING", "AWAITING_SELECTION", "CLIENT_REVIEW"]);
  if (offset > -60) return pick(["CLIENT_REVIEW", "DELIVERED", "DELIVERED"]);
  return pick(["DELIVERED", "COMPLETED", "COMPLETED", "COMPLETED"]);
}
const FLOW = ["DRAFT", "TENTATIVE", "CONFIRMED", "SCHEDULED", "IN_PROGRESS", "EDITING", "CLIENT_REVIEW", "DELIVERED", "COMPLETED"];

function makeBookings(org: string, n: number, prefix: string) {
  const orgCustomers = customers.filter((c) => c.organizationId === org);
  const orgPackages = packages.filter((p) => p.organizationId === org);
  const year = new Date(BASE).getFullYear();
  for (let i = 1; i <= n; i++) {
    const id = `bk_${prefix}_${pad(i)}`;
    const customer = pick(orgCustomers);
    const branchId = customer.branchId;
    const city = branches.find((b) => b.id === branchId)!.city;
    const pkg = pick(orgPackages);
    const offset = int(-240, 120);
    const status = chance(0.05) ? "CANCELLED" : statusForOffset(offset);
    const eventType =
      org === "org_pixelstory"
        ? pkg.id === "pkg_px_cat" ? "Product shoot" : pkg.id === "pkg_px_team" ? "Corporate event" : "Portrait"
        : pkg.id === "pkg_prewed" ? "Pre-wedding" : pkg.id === "pkg_little" ? pick(["Maternity", "Newborn"]) : pick(["Wedding", "Wedding", "Engagement"]);
    const discount = chance(0.3) ? round(pkg.price * pick([0.05, 0.1])) : 0;
    const addOns = chance(0.35) ? pick([8000, 12000, 18000]) : 0;
    const subtotal = pkg.price + addOns - discount;
    const tax = Math.round(subtotal * 0.18);
    const total = subtotal + tax;
    const firstName = customer.name.split(" ")[0];
    const title = eventType === "Wedding" ? `${firstName}'s Wedding` : `${firstName} — ${eventType}`;
    const createdAt = days(offset - int(20, 90), 11);

    bookings.push({
      id, organizationId: org, branchId, number: `BK-${year}-${prefix.toUpperCase()}${pad(i, 4)}`,
      customerId: customer.id, packageId: pkg.id,
      packageSnapshot: JSON.stringify({ name: pkg.name, price: pkg.price, hours: pkg.hours, deliverables: pkg.deliverables, advancePercent: pkg.advancePercent, addOns }),
      title, eventType, status, totalAmount: total, discount, taxAmount: tax,
      deliveryDeadline: days(offset + 30, 18),
      notes: chance(0.4) ? pick(["Bride's family wants group photos before muhurtham.", "Venue has restricted drone zones.", "Client requested golden-hour couple portraits.", "Two-camera setup for stage.", "Coordinate with planner for timeline."]) : null,
      createdAt,
    });

    // Events: weddings span multiple days
    const evNames = eventType === "Wedding" ? ["Mehendi", "Reception", "Muhurtham"].slice(0, int(1, 3)) : [eventType];
    evNames.forEach((name, idx) => {
      const start = days(offset + idx, name === "Reception" ? 18 : name === "Muhurtham" ? 6 : int(9, 16));
      bookingEvents.push({
        id: `ev_${prefix}_${pad(i)}_${idx}`, organizationId: org, bookingId: id, name,
        startsAt: start, endsAt: addHours(start, Math.min(pkg.hours, 6)),
        venue: pick(VENUES[city]), city,
      });
    });

    // Studio sessions reserve a studio resource
    const studio = resources.find((r) => r.branchId === branchId && r.type === "STUDIO");
    if (studio && ["Portrait", "Maternity", "Newborn", "Product shoot"].includes(eventType) && status !== "CANCELLED") {
      const ev = bookingEvents[bookingEvents.length - 1];
      reservations.push({ id: `rsv_${id}`, organizationId: org, resourceId: studio.id, bookingId: id, startsAt: ev.startsAt, endsAt: ev.endsAt, status: "CONFIRMED" });
    }

    // Team
    const team = new Set<string>([pick(crew[branchId])]);
    if (pkg.photographers > 1 && org === "org_lenscraft") team.add(pick(["mem_sneha", "mem_vikram", "mem_lokesh"]));
    [...team].forEach((m, idx) => assignments.push({ id: `asg_${id}_${idx}`, organizationId: org, bookingId: id, membershipId: m, role: idx === 0 ? "LEAD_PHOTOGRAPHER" : "PHOTOGRAPHER" }));
    const postShoot = ["EDITING", "AWAITING_SELECTION", "CLIENT_REVIEW", "DELIVERED", "COMPLETED"].includes(status);
    if (postShoot && !team.has(editors[org])) assignments.push({ id: `asg_${id}_ed`, organizationId: org, bookingId: id, membershipId: editors[org], role: "EDITOR" });

    // Status history up to current status
    const stopAt = FLOW.indexOf(status);
    const steps = status === "CANCELLED" ? ["DRAFT", "TENTATIVE", "CANCELLED"] : FLOW.slice(0, stopAt >= 0 ? stopAt + 1 : 3);
    steps.forEach((s, idx) => {
      history.push({ id: `bh_${id}_${idx}`, organizationId: org, bookingId: id, fromStatus: idx ? steps[idx - 1] : null, toStatus: s, actorName: idx < 3 ? "Karthik Subramanian" : "System", note: null, createdAt: new Date(new Date(createdAt).getTime() + idx * 86400_000 * 3).toISOString() });
    });

    // Quotation
    quotations.push({ id: `qt_${id}`, organizationId: org, number: `QT-${year}-${prefix.toUpperCase()}${pad(i, 4)}`, customerId: customer.id, bookingId: id, status: status === "QUOTED" ? "SENT" : status === "TENTATIVE" ? "DRAFT" : status === "CANCELLED" ? "REJECTED" : "ACCEPTED", total, validUntil: days(offset - 10), createdAt });

    // Invoice + payments for committed bookings
    const committed = !["TENTATIVE", "QUOTED", "CANCELLED", "DRAFT"].includes(status);
    if (committed) {
      const invId = `inv_${id}`;
      const advance = round(total * (pkg.advancePercent / 100), 100);
      let paid = 0;
      const pay = (amount: number, kind: string, at: string, n: number) => {
        payments.push({ id: `pay_${id}_${n}`, organizationId: org, invoiceId: invId, bookingId: id, customerId: customer.id, amount, method: pick(["UPI", "UPI", "BANK_TRANSFER", "CARD", "CASH"]), kind, reference: `TXN${int(10000000, 99999999)}`, status: "SUCCEEDED", paidAt: at });
        paid += amount;
      };
      pay(advance, "ADVANCE", days(Math.min(offset - 15, -1), 12), 1);
      if (offset < -5) pay(round((total - advance) * 0.5, 100), "PARTIAL", days(Math.min(offset + 2, -1), 15), 2);
      if (["DELIVERED", "COMPLETED"].includes(status) && chance(0.75)) pay(total - paid, "FINAL", days(Math.min(offset + 25, -1), 16), 3);
      const dueDate = days(offset + 20);
      const invStatus = paid >= total ? "PAID" : new Date(dueDate) < BASE ? "OVERDUE" : paid > 0 ? "PARTIAL" : "ISSUED";
      invoices.push({
        id: invId, organizationId: org, number: `INV-${year}-${prefix.toUpperCase()}${pad(i, 4)}`, bookingId: id, customerId: customer.id,
        issueDate: days(Math.min(offset - 15, -int(1, 20))), dueDate, status: invStatus, subtotal, tax, total, amountPaid: paid,
        items: [
          { description: `${pkg.name} package`, quantity: 1, unitPrice: pkg.price, amount: pkg.price },
          ...(addOns ? [{ description: "Add-ons (extra hours / prints)", quantity: 1, unitPrice: addOns, amount: addOns }] : []),
          ...(discount ? [{ description: "Discount", quantity: 1, unitPrice: -discount, amount: -discount }] : []),
        ],
      });
    }

    // Gallery once shooting is done
    if (postShoot) {
      const gid = `gal_${id}`;
      const gStatus = ["DELIVERED", "COMPLETED"].includes(status) ? "PUBLISHED" : ["AWAITING_SELECTION", "CLIENT_REVIEW"].includes(status) ? "PROOFING" : "PROCESSING";
      const count = int(14, 30);
      for (let a = 0; a < count; a++) {
        const portrait = chance(0.4);
        const key = `${prefix}${i}x${a}`;
        const [w, h] = portrait ? [800, 1200] : [1200, 800];
        mediaAssets.push({
          id: `ma_${id}_${a}`, organizationId: org, galleryId: gid, fileName: `IMG_${int(1000, 9999)}.CR3`,
          storageKey: `${org}/galleries/${gid}/originals/${key}.cr3`, previewUrl: `https://picsum.photos/seed/${key}/${w / 2}/${h / 2}`,
          width: w * 5, height: h * 5, sizeBytes: int(18, 42) * 1_000_000,
          status: gStatus === "PROCESSING" && a > count - 4 ? "PROCESSING" : "READY",
          selected: gStatus !== "PROCESSING" && chance(0.35), comment: chance(0.06) ? pick(["Please brighten this one", "Love this!", "Crop a little tighter", "Can we remove the sign in the back?"]) : null,
          createdAt: days(offset + 2, 9),
        });
      }
      galleries.push({
        id: gid, organizationId: org, bookingId: id, customerId: customer.id, title: `${title} — Gallery`, status: gStatus,
        coverUrl: `https://picsum.photos/seed/${prefix}${i}x0/800/533`, selectionLimit: gStatus === "PROOFING" ? int(40, 120) : null,
        publishedAt: gStatus === "PUBLISHED" ? days(offset + 25) : null, expiresAt: gStatus === "PUBLISHED" ? days(offset + 210) : null, createdAt: days(offset + 2),
      });
    }

    // Operational tasks
    const lead = [...team][0];
    const t = (title: string, type: string, due: number, assignee: string, st: string, pr = "MEDIUM") =>
      tasks.push({ id: `tsk_${id}_${type.toLowerCase()}`, organizationId: org, branchId, bookingId: id, title, type, status: st, priority: pr, dueDate: days(due, 18), assigneeId: assignee, createdAt });
    if (["CONFIRMED", "SCHEDULED"].includes(status)) {
      t(`Confirm venue & timeline — ${title}`, "VENUE", offset - 7, "mem_anitha", offset - 7 < 0 ? "DONE" : "TODO");
      t(`Prepare equipment — ${title}`, "EQUIPMENT", offset - 1, lead, "TODO", offset < 10 ? "HIGH" : "MEDIUM");
    }
    if (["IN_PROGRESS", "EDITING"].includes(status)) t(`Upload originals — ${title}`, "UPLOAD", offset + 2, lead, status === "EDITING" ? "DONE" : "IN_PROGRESS", "HIGH");
    if (["EDITING", "AWAITING_SELECTION"].includes(status)) t(`Edit selects — ${title}`, "EDITING", offset + 21, editors[org], status === "EDITING" ? "IN_PROGRESS" : "TODO", "HIGH");
    if (status === "CLIENT_REVIEW") t(`Deliver final gallery — ${title}`, "DELIVERY", offset + 30, editors[org], "TODO", "HIGH");
    const inv = invoices.find((x) => x.bookingId === id);
    if (inv && inv.status === "OVERDUE") t(`Collect balance — ${customer.name}`, "PAYMENT_FOLLOWUP", int(-3, 4), org === "org_lenscraft" ? "mem_meena" : ownerOf[org], "TODO", "HIGH");
  }
}
makeBookings("org_lenscraft", 90, "lc");
makeBookings("org_pixelstory", 18, "px");

// ─── Leads ───────────────────────────────────────────────────────────────────

const leads: any[] = [];
const leadActivities: any[] = [];
const salesFor: Record<string, string[]> = {
  br_chn: ["mem_karthik", "mem_priya"],
  br_cbe: ["mem_divya", "mem_karthik"],
  br_mdu: ["mem_karthik"],
  br_blr: ["mem_asha", "mem_neha"],
};
const LEAD_FLOW = ["NEW", "CONTACTED", "QUALIFIED", "CONSULTATION", "QUOTED", "NEGOTIATION"];

function makeLeads(org: string, n: number, prefix: string) {
  const orgBookings = bookings.filter((b) => b.organizationId === org && b.status !== "CANCELLED");
  const usedBookings = new Set<string>();
  for (let i = 1; i <= n; i++) {
    const br = pick(orgBranches(org));
    const r = rand();
    let status = r < 0.18 ? "WON" : r < 0.3 ? "LOST" : LEAD_FLOW[Math.min(Math.floor(rand() * 7), 5)];
    let bookingId: string | null = null;
    let customerId: string | null = null;
    let name = `${pick(FIRST)} ${pick(LAST)}`;
    if (status === "WON") {
      const b = orgBookings.find((x) => !usedBookings.has(x.id) && x.branchId === br.id) ?? orgBookings.find((x) => !usedBookings.has(x.id));
      if (b) {
        usedBookings.add(b.id);
        bookingId = b.id;
        customerId = b.customerId;
        name = customers.find((c) => c.id === b.customerId)!.name;
      } else status = "NEGOTIATION";
    }
    const eventType = org === "org_pixelstory" ? pick(["Portrait", "Corporate event", "Product shoot"]) : pick(["Wedding", "Wedding", "Wedding", "Engagement", "Pre-wedding", "Maternity", "Newborn", "Birthday"]);
    const created = -int(1, 120);
    const open = !["WON", "LOST"].includes(status);
    const id = `ld_${prefix}_${pad(i)}`;
    const assigned = pick(salesFor[br.id]);
    leads.push({
      id, organizationId: org, branchId: br.id, customerId, name,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@gmail.com`, phone: `+91 9${int(100000000, 999999999)}`,
      source: pick(SOURCES), eventType, eventDate: days(int(15, 220)), location: pick(VENUES[br.city]),
      budget: eventType === "Wedding" ? round(int(40000, 250000), 5000) : round(int(6000, 60000), 1000),
      status, priority: pick(["LOW", "MEDIUM", "MEDIUM", "HIGH"]), assignedToId: assigned,
      nextFollowUp: open ? days(int(-4, 10), int(10, 17)) : null,
      lostReason: status === "LOST" ? pick(["Budget too low", "Booked another studio", "Date unavailable", "No response", "Event postponed"]) : null,
      notes: chance(0.5) ? pick(["Looking for candid-heavy coverage.", "Asked for sample albums.", "Wants drone at reception.", "Comparing with two other studios.", "Needs quote by this week."]) : null,
      bookingId, createdAt: days(created, int(9, 20)),
    });
    const acts = int(1, 4);
    for (let a = 0; a < acts; a++) {
      leadActivities.push({
        id: `la_${id}_${a}`, organizationId: org, leadId: id, membershipId: assigned,
        type: a === 0 ? "NOTE" : pick(["CALL", "WHATSAPP", "EMAIL", "MEETING"]),
        body: a === 0 ? `Enquiry received for ${eventType.toLowerCase()}.` : pick(["Called — interested, wants package details.", "Shared portfolio link on WhatsApp.", "Sent quotation PDF.", "Studio visit scheduled.", "Follow-up: discussing with family.", "Negotiating on album add-on."]),
        createdAt: days(created + a * int(1, 5), int(10, 19)),
      });
    }
  }
}
makeLeads("org_lenscraft", 96, "lc");
makeLeads("org_pixelstory", 26, "px");

// Standalone sales tasks
leads.filter((l) => l.nextFollowUp).slice(0, 30).forEach((l) => {
  tasks.push({ id: `tsk_${l.id}`, organizationId: l.organizationId, branchId: l.branchId, bookingId: null, title: `Follow up with ${l.name}`, type: "CALL", status: "TODO", priority: l.priority, dueDate: l.nextFollowUp, assigneeId: l.assignedToId, createdAt: l.createdAt });
});

// ─── Expenses ────────────────────────────────────────────────────────────────

const expenses: any[] = [];
const EXP = [["Rent", 20000, 35000], ["Salaries", 40000, 70000], ["Equipment", 2000, 15000], ["Travel", 3000, 10000], ["Freelancers", 4000, 15000], ["Marketing", 2000, 8000], ["Printing & albums", 3000, 10000], ["Software", 1000, 3000]] as const;
branches.forEach((br) => {
  for (let m = 0; m < 9; m++) {
    EXP.forEach(([category, lo, hi], idx) => {
      if (chance(0.15) && idx > 2) return;
      const scale = br.organizationId === "org_pixelstory" ? 0.3 : br.code === "CHN" ? 0.7 : 0.45;
      expenses.push({ id: `exp_${br.id}_${m}_${idx}`, organizationId: br.organizationId, branchId: br.id, category, description: `${category} — ${br.city}`, amount: round(int(lo, hi) * scale, 100), date: days(-m * 30 - int(0, 25), 12) });
    });
  }
});

// ─── Audit log samples ───────────────────────────────────────────────────────

const auditLogs = [
  { organizationId: "org_lenscraft", actorName: "Arjun Menon", action: "organization.created", entity: "Organization", entityId: "org_lenscraft", createdAt: days(-365) },
  { organizationId: "org_lenscraft", actorName: "Arjun Menon", action: "branch.created", entity: "Branch", entityId: "br_cbe", createdAt: days(-300) },
  { organizationId: "org_lenscraft", actorName: "Arjun Menon", action: "user.invited", entity: "Membership", entityId: "mem_priya", createdAt: days(-290) },
  { organizationId: "org_lenscraft", actorName: "Arjun Menon", action: "branch.created", entity: "Branch", entityId: "br_mdu", createdAt: days(-150) },
  { organizationId: "org_pixelstory", actorName: "Neha Kapoor", action: "organization.created", entity: "Organization", entityId: "org_pixelstory", createdAt: days(-200) },
];

// ─── Write ───────────────────────────────────────────────────────────────────

const files: Record<string, unknown> = {
  organizations, branches, users, memberships, services, packages, resources, customers,
  bookings, bookingEvents, assignments, bookingHistory: history, reservations, quotations,
  invoices, payments, expenses, leads, leadActivities, tasks, galleries, mediaAssets, auditLogs,
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify(data, null, 2) + "\n");
}
console.log(`Generated seed JSON relative to ${BASE.toDateString()}:`);
for (const [name, data] of Object.entries(files)) console.log(`  ${name.padEnd(16)} ${(data as unknown[]).length}`);
