import type { Motif, Tone } from "./art";

/** Copy for the public site. Everything here describes what the app does today. */

export const NAV_LINKS = [
  { to: "/features", label: "Features" },
  { to: "/weddings", label: "Weddings" },
  { to: "/shoots", label: "Shoots" },
  { to: "/about", label: "Studio" },
] as const;

export const MARQUEE = ["Weddings", "Pre-wedding", "Haldi", "Mehndi", "Sangeet", "Reception", "Maternity", "Newborn", "Portraits", "Product", "Events"];

export interface Stage {
  no: string;
  title: string;
  lead: string;
  body: string;
  points: string[];
  tone: Tone;
  motif: Motif;
  exif: string;
}

/** The wedding journey, from first message to final payment. */
export const STAGES: Stage[] = [
  {
    no: "01", title: "The enquiry", lead: "A couple writes in.",
    body: "Instagram, WhatsApp, a referral, a call. Every enquiry lands on one board with the date, the budget and where it came from.",
    points: ["One board for every source", "Budget and event date on the card", "Assigned to someone, always"],
    tone: "dusk", motif: "message", exif: "35mm · f/2 · 1/125",
  },
  {
    no: "02", title: "The follow-up", lead: "Nobody goes quiet.",
    body: "Set the next follow-up when you log the last one. Due and overdue calls surface on the dashboard before the lead cools.",
    points: ["Follow-up reminders", "Notes on every conversation", "Lost reasons, so you learn"],
    tone: "rose", motif: "bell", exif: "50mm · f/1.8 · 1/200",
  },
  {
    no: "03", title: "The quotation", lead: "Packages, priced once.",
    body: "Quote from your package catalogue: price, hours of coverage, crew size and edited photos. Move the card to Quotation sent and keep negotiating in one place.",
    points: ["Reusable packages", "Quotation and negotiation stages", "Win it with one drag"],
    tone: "ivory", motif: "rupee", exif: "85mm · f/2.8 · 1/160",
  },
  {
    no: "04", title: "The booking", lead: "A yes becomes a date.",
    body: "Convert the enquiry into a booking without retyping. Add every function, from haldi to reception, and record the advance against it.",
    points: ["Multiple events per booking", "Tentative, confirmed, scheduled", "Advance set by the package"],
    tone: "gold", motif: "rings", exif: "85mm · f/1.4 · 1/400",
  },
  {
    no: "05", title: "The shoot", lead: "Everyone knows where to be.",
    body: "Assign photographers, cinematographers and assistants to each event. The calendar shows who is where, so two weddings never share one crew.",
    points: ["Crew per event", "Calendar by branch or by person", "Venue and timings on every phone"],
    tone: "ember", motif: "camera", exif: "24mm · f/2.8 · 1/250",
  },
  {
    no: "06", title: "The edit", lead: "Post-production with owners.",
    body: "Editing becomes a queue of tasks with owners, priorities and due dates. The booking moves to Editing so the whole studio can see it.",
    points: ["Tasks with priority and due date", "Editing status on the booking", "Nothing forgotten after the season"],
    tone: "noir", motif: "sliders", exif: "50mm · f/4 · 1/60",
  },
  {
    no: "07", title: "The selection", lead: "The couple picks their favourites.",
    body: "Open a gallery for proofing with a selection limit. You see how many they chose and what is still waiting on them.",
    points: ["Proofing galleries", "Selection limits per package", "Awaiting-selection status"],
    tone: "blush", motif: "heart", exif: "85mm · f/2 · 1/320",
  },
  {
    no: "08", title: "The delivery", lead: "Hand over. Close the books.",
    body: "Mark the work delivered, raise the final invoice and record the balance. The dashboard shows what is collected and what is still due.",
    points: ["Invoices and receipts", "Outstanding balance per booking", "Collected versus due, by month"],
    tone: "violet", motif: "gift", exif: "35mm · f/1.8 · 1/500",
  },
];

export interface ShootType {
  key: string;
  group: "Weddings" | "Family" | "Commercial";
  title: string;
  line: string;
  flow: string[];
  tone: Tone;
  motif: Motif;
  exif: string;
}

export const SHOOTS: ShootType[] = [
  { key: "wedding", group: "Weddings", title: "Wedding", line: "Three days, five functions, one booking.", flow: ["Multi-event booking", "Crew per function", "Proofing gallery", "Balance on delivery"], tone: "gold", motif: "rings", exif: "85mm · f/1.4" },
  { key: "prewedding", group: "Weddings", title: "Pre-wedding", line: "Location days planned around golden hour.", flow: ["Tentative hold on the date", "Venue on the calendar", "Selection limit", "Leads on to the wedding"], tone: "ember", motif: "sun", exif: "35mm · f/2" },
  { key: "engagement", group: "Weddings", title: "Engagement", line: "A short shoot that often becomes the wedding.", flow: ["Quick quotation", "Single event", "Client review", "Same customer, next booking"], tone: "blush", motif: "heart", exif: "50mm · f/1.8" },
  { key: "maternity", group: "Family", title: "Maternity", line: "Studio slots that fill weeks ahead.", flow: ["Calendar by photographer", "Package with edited photos", "Gallery proofing", "Customer history"], tone: "rose", motif: "moon", exif: "85mm · f/2.2" },
  { key: "newborn", group: "Family", title: "Newborn", line: "Dates that move. Bookings that keep up.", flow: ["Tentative status", "Small crew", "Editing tasks", "Delivered and paid"], tone: "ivory", motif: "star", exif: "50mm · f/2.8" },
  { key: "portraits", group: "Family", title: "Portraits and birthdays", line: "Repeat clients with a history you can see.", flow: ["Customer profile", "Lifetime value", "Past bookings and galleries", "Balance due"], tone: "dusk", motif: "portrait", exif: "70mm · f/4" },
  { key: "product", group: "Commercial", title: "Product shoot", line: "Short jobs, quick invoices.", flow: ["Brand as the customer", "Invoice and payment", "Editing queue", "Expenses per job"], tone: "noir", motif: "bottle", exif: "100mm · f/8" },
  { key: "corporate", group: "Commercial", title: "Corporate and school events", line: "Big crews, one clear schedule.", flow: ["Branch-wise crew", "Event timings and venue", "Invoices and receipts", "Net margin"], tone: "violet", motif: "building", exif: "24mm · f/5.6" },
];

export interface Feature {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  points: string[];
}

export const FEATURES: Feature[] = [
  { id: "leads", eyebrow: "Leads", title: "A pipeline you can see from across the studio", body: "Every enquiry is a card. Drag it from New to Contacted, Qualified, Quoted and Won. Budgets total up per column, and nothing waits without a follow-up date.", points: ["Board and list views", "Sources: Instagram, WhatsApp, referral, wedding planner", "Follow-ups and lost reasons"] },
  { id: "bookings", eyebrow: "Bookings and calendar", title: "Every function, crew member and venue in one place", body: "A booking holds the package, each event with its timings and venue, the crew assigned, and the money. The calendar shows the month for one branch or one person.", points: ["Multiple events per booking", "Crew assignments with roles", "Status from tentative to completed"] },
  { id: "galleries", eyebrow: "Galleries", title: "Proofing that ends with a clear list", body: "Create a gallery per booking, set how many pictures the package includes and follow the client's selection as it comes in.", points: ["Proofing and published states", "Selection limits", "Editing tasks from the gallery"] },
  { id: "finance", eyebrow: "Finance", title: "Advance, balance, done", body: "Raise invoices, record payments by mode, log expenses per shoot. See what was collected this month, what is overdue and what each job actually made.", points: ["Invoices, payments and receipts", "Outstanding and overdue at a glance", "Revenue, expenses and net margin"] },
  { id: "team", eyebrow: "Team and branches", title: "Run two cities like one studio", body: "Give owners, branch managers, sales, photographers, editors and accountants exactly the view they need, and scope anything to a branch in one tap.", points: ["Role-based access", "Branch-scoped data", "Photographers see their shoots, not your prices"] },
];

export const ROLES = [
  { title: "Owner", body: "The whole studio: pipeline, calendar, money and every branch." },
  { title: "Branch manager", body: "One city's bookings, crew and collections." },
  { title: "Sales", body: "The enquiry board, follow-ups and quotations." },
  { title: "Photographer", body: "Assigned shoots, timings and venues. No prices." },
  { title: "Editor", body: "Galleries and the editing queue." },
  { title: "Accountant", body: "Invoices, payments and expenses." },
];

export const FAQ = [
  { q: "Who is Kromac for?", a: "Photography studios that shoot weddings and other sessions and have outgrown spreadsheets and chat threads: solo photographers with an assistant, and multi-branch studios with sales, crew, editors and an accountant." },
  { q: "Does it handle weddings with several functions?", a: "Yes. A single booking holds every event, such as haldi, mehndi, sangeet, the wedding and the reception, each with its own date, venue, timings and crew." },
  { q: "Can my photographers use it on their phones?", a: "Yes. The app adapts to phones and tablets with a tab bar, bottom sheets and large touch targets, and it can be added to the home screen." },
  { q: "Can I limit what each person sees?", a: "Yes. Access is role-based. A photographer sees assigned shoots without prices, a branch manager sees one branch, and the accountant sees the finance screens." },
  { q: "Does Kromac store my photographs?", a: "Not yet. Galleries track proofing, selections and delivery status for each booking. Photo storage is planned." },
  { q: "How do I start?", a: "Sign in with your studio account. If your account has no workspace yet, Kromac takes you through setting one up." },
];
