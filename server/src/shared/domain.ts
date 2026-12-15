// Domain vocabulary shared by the API and the web app (imported via @shared).
// Keep this file dependency-free.

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "CONSULTATION",
  "QUOTED",
  "NEGOTIATION",
  "WON",
  "LOST",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  CONSULTATION: "Consultation",
  QUOTED: "Quotation sent",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

export const LEAD_SOURCES = [
  "WEBSITE",
  "PHONE",
  "WHATSAPP",
  "INSTAGRAM",
  "FACEBOOK",
  "WALK_IN",
  "REFERRAL",
  "PLANNER",
  "CAMPAIGN",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_SOURCE_LABEL: Record<LeadSource, string> = {
  WEBSITE: "Website",
  PHONE: "Phone call",
  WHATSAPP: "WhatsApp",
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  WALK_IN: "Walk-in",
  REFERRAL: "Referral",
  PLANNER: "Wedding planner",
  CAMPAIGN: "Campaign",
};

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const EVENT_TYPES = [
  "Wedding",
  "Pre-wedding",
  "Engagement",
  "Maternity",
  "Newborn",
  "Portrait",
  "Corporate event",
  "Product shoot",
  "Birthday",
  "School",
] as const;

// ─── Booking lifecycle ───────────────────────────────────────────────────────

export const BOOKING_STATUSES = [
  "DRAFT",
  "TENTATIVE",
  "QUOTED",
  "CONFIRMED",
  "SCHEDULED",
  "IN_PROGRESS",
  "EDITING",
  "AWAITING_SELECTION",
  "CLIENT_REVIEW",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  DRAFT: "Draft",
  TENTATIVE: "Tentative",
  QUOTED: "Quoted",
  CONFIRMED: "Confirmed",
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In progress",
  EDITING: "Editing",
  AWAITING_SELECTION: "Awaiting selection",
  CLIENT_REVIEW: "Client review",
  DELIVERED: "Delivered",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

// Explicit transitions — anything not listed here is rejected by the API.
export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  DRAFT: ["TENTATIVE", "QUOTED", "CONFIRMED", "CANCELLED"],
  TENTATIVE: ["QUOTED", "CONFIRMED", "CANCELLED"],
  QUOTED: ["CONFIRMED", "TENTATIVE", "CANCELLED"],
  CONFIRMED: ["SCHEDULED", "CANCELLED"],
  SCHEDULED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["EDITING"],
  EDITING: ["AWAITING_SELECTION", "CLIENT_REVIEW"],
  AWAITING_SELECTION: ["EDITING", "CLIENT_REVIEW"],
  CLIENT_REVIEW: ["EDITING", "DELIVERED"],
  DELIVERED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

// Statuses that hold resources / count as committed work.
export const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  "CONFIRMED",
  "SCHEDULED",
  "IN_PROGRESS",
  "EDITING",
  "AWAITING_SELECTION",
  "CLIENT_REVIEW",
];

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_TYPES = [
  "CALL",
  "QUOTATION",
  "VENUE",
  "EQUIPMENT",
  "UPLOAD",
  "SELECTION",
  "EDITING",
  "REVIEW",
  "DELIVERY",
  "PAYMENT_FOLLOWUP",
] as const;

export const TASK_TYPE_LABEL: Record<(typeof TASK_TYPES)[number], string> = {
  CALL: "Call customer",
  QUOTATION: "Prepare quotation",
  VENUE: "Confirm venue",
  EQUIPMENT: "Prepare equipment",
  UPLOAD: "Upload originals",
  SELECTION: "Photo selection",
  EDITING: "Edit images",
  REVIEW: "Quality review",
  DELIVERY: "Deliver gallery",
  PAYMENT_FOLLOWUP: "Payment follow-up",
};

export const INVOICE_STATUSES = ["DRAFT", "ISSUED", "PARTIAL", "PAID", "OVERDUE", "VOID"] as const;
export const PAYMENT_METHODS = ["UPI", "CARD", "BANK_TRANSFER", "CASH", "CHEQUE"] as const;
export const GALLERY_STATUSES = ["PROCESSING", "PROOFING", "PUBLISHED", "ARCHIVED"] as const;
export const ASSIGNMENT_ROLES = ["LEAD_PHOTOGRAPHER", "PHOTOGRAPHER", "VIDEOGRAPHER", "EDITOR", "ASSISTANT"] as const;

export const ASSIGNMENT_ROLE_LABEL: Record<(typeof ASSIGNMENT_ROLES)[number], string> = {
  LEAD_PHOTOGRAPHER: "Lead photographer",
  PHOTOGRAPHER: "Photographer",
  VIDEOGRAPHER: "Videographer",
  EDITOR: "Editor",
  ASSISTANT: "Assistant",
};

// ─── Quotations ──────────────────────────────────────────────────────────────

export const QUOTATION_STATUSES = ["DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED"] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

/** One block of a quotation: an event (or group of events) with its own price. */
export interface QuoteSection {
  title: string;
  /** Free text so "13.03.2027 to 14.03.2027" works as well as a single day. */
  dateLabel: string;
  items: string[];
  amount: number;
}

export interface TermsSection {
  title: string;
  points: string[];
}

export const QUOTE_THEME_KEYS = [
  "sage", "thoranam", "kuthuvilakku", "pattu", "thamarai", "kolam", "gopuram", "malligai", "kalasam", "mehendi",
  "bells", "dove", "nikah", "qandeel", "valaikaapu", "confetti", "lights", "kids", "studio",
] as const;
export type QuoteThemeKey = (typeof QUOTE_THEME_KEYS)[number];

/** Starting terms for a new studio; each studio edits its own copy in Settings. */
export const DEFAULT_QUOTE_TERMS: TermsSection[] = [
  { title: "Booking confirmation", points: ["Your booking will be confirmed once the advance payment is received and confirmation is shared through WhatsApp or email."] },
  {
    title: "Payment terms",
    points: [
      "An advance deposit of 50% is required at the time of booking.",
      "We request the next 40% payment on the event day.",
      "The remaining 10% balance should be cleared before final delivery.",
      "Kindly note that all soft copies will be shared only after the second payment is done.",
    ],
  },
  { title: "Delivery timeline", points: ["Photo gallery: 10–15 working days.", "Wedding films / videos: 30 to 45 working days.", "Albums: 30–45 working days after the selection of photos from your side."] },
  {
    title: "Deliverables & final output",
    points: ["All final deliverables (soft copies, albums, pen drives or online links) will be provided only after full payment is cleared.", "All raw files will be given only on your own hard disk, if provided."],
  },
  {
    title: "Album revisions",
    points: [
      "Additional selected photos will be charged separately.",
      "The album package includes one comprehensive revision round, during which all corrections, changes and preferences may be shared together.",
      "Any additional revisions or changes requested beyond the included round may involve additional charges.",
    ],
  },
  {
    title: "Videography revisions",
    points: [
      "Each videography package includes one round of refinements to fine-tune music, pacing and sequencing.",
      "Kindly share your preferences within 7 days of receiving the preview; once approved, the final film will be treated as complete and no further changes can be made.",
    ],
  },
  { title: "Social media & portfolio usage", points: ["We may showcase selected photos or videos on our social media platforms and website.", "No monetary claims can be made for promotional usage."] },
];

// ─── Finance ─────────────────────────────────────────────────────────────────

export const EXPENSE_CATEGORIES = ["Rent", "Salaries", "Equipment", "Travel", "Marketing", "Printing & albums", "Software", "Freelancers", "Utilities", "Other"] as const;

export const PAYMENT_KIND_LABEL: Record<string, string> = { ADVANCE: "Advance", PARTIAL: "Part payment", FINAL: "Final payment", REFUND: "Refund" };

// ─── Client messages ─────────────────────────────────────────────────────────

export const NOTIFY_CHANNELS = ["EMAIL", "WHATSAPP"] as const;
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];

/**
 * Every message the app can send to a client. `template` is the default
 * WhatsApp template name; `params` documents the order of its body variables.
 */
export const NOTIFY_EVENTS = {
  "quotation.sent": { label: "Quotation sent", template: "quotation_sent", params: ["client name", "studio name", "quotation number", "total amount", "valid until"] },
  "booking.confirmed": { label: "Booking confirmed", template: "booking_confirmed", params: ["client name", "booking title", "event date", "studio name"] },
  "payment.received": { label: "Payment receipt", template: "payment_received", params: ["client name", "amount", "receipt number", "balance due"] },
  "event.reminder": { label: "Event reminder (day before)", template: "event_reminder", params: ["client name", "event name", "event date and time", "venue"] },
  "gallery.proofing": { label: "Photos ready for selection", template: "gallery_selection", params: ["client name", "gallery title", "studio name"] },
  "gallery.published": { label: "Final gallery delivered", template: "gallery_delivered", params: ["client name", "gallery title", "studio name"] },
  "invoice.overdue": { label: "Balance reminder", template: "payment_reminder", params: ["client name", "invoice number", "balance due", "due date"] },
  "meeting.scheduled": { label: "Online meeting invite", template: "meeting_invite", params: ["client name", "meeting title", "date and time", "join link", "studio name"] },
  "meeting.reminder": { label: "Online meeting reminder (1 hour before)", template: "meeting_reminder", params: ["client name", "meeting title", "date and time", "join link"] },
  "meeting.cancelled": { label: "Online meeting cancelled", template: "meeting_cancelled", params: ["client name", "meeting title", "date and time", "studio name"] },
} as const;
export type NotifyEvent = keyof typeof NOTIFY_EVENTS;
export const NOTIFY_EVENT_KEYS = Object.keys(NOTIFY_EVENTS) as NotifyEvent[];

/** Stored on the organization as JSON; a missing key means "on". */
export type NotifySettings = Partial<Record<NotifyEvent, Partial<Record<NotifyChannel, boolean>>>>;

// ─── CSV import ──────────────────────────────────────────────────────────────

export interface ImportField {
  key: string;
  label: string;
  required?: boolean;
  hint?: string;
  /** Lower-case column headings that map to this field automatically. */
  aliases: readonly string[];
}

/** What can be imported, and the columns each import understands. */
export const IMPORT_ENTITIES = {
  customers: {
    label: "Customers",
    description: "Your client list. Rows matching an existing phone or email are skipped.",
    fields: [
      { key: "name", label: "Name", required: true, aliases: ["name", "customer", "customer name", "client", "client name", "full name"] },
      { key: "phone", label: "Phone", aliases: ["phone", "mobile", "phone number", "mobile number", "contact", "contact number", "whatsapp"] },
      { key: "email", label: "Email", aliases: ["email", "e-mail", "email address", "mail"] },
      { key: "city", label: "City", aliases: ["city", "town", "location", "place"] },
      { key: "type", label: "Type", hint: "Individual or Business", aliases: ["type", "customer type"] },
      { key: "source", label: "Source", aliases: ["source", "lead source", "how did they find us", "referred by"] },
      { key: "tags", label: "Tags", hint: "Separated by commas", aliases: ["tags", "labels"] },
      { key: "notes", label: "Notes", aliases: ["notes", "remarks", "comments"] },
    ],
  },
  leads: {
    label: "Enquiries",
    description: "Open or past enquiries. No follow-up tasks are created for imported rows.",
    fields: [
      { key: "name", label: "Name", required: true, aliases: ["name", "customer", "customer name", "client", "client name", "lead", "lead name"] },
      { key: "phone", label: "Phone", aliases: ["phone", "mobile", "phone number", "mobile number", "contact", "contact number", "whatsapp"] },
      { key: "email", label: "Email", aliases: ["email", "e-mail", "email address"] },
      { key: "eventType", label: "Event type", hint: "Wedding, Engagement, Portrait…", aliases: ["event type", "event", "function", "shoot type", "type", "service"] },
      { key: "eventDate", label: "Event date", aliases: ["event date", "date", "function date", "shoot date", "wedding date"] },
      { key: "location", label: "Location", aliases: ["location", "venue", "city", "place"] },
      { key: "budget", label: "Budget", aliases: ["budget", "amount", "quote", "quoted amount", "value"] },
      { key: "source", label: "Source", aliases: ["source", "lead source", "channel", "referred by"] },
      { key: "status", label: "Status", hint: "New, Contacted, Quoted, Won, Lost…", aliases: ["status", "stage", "lead status"] },
      { key: "priority", label: "Priority", aliases: ["priority"] },
      { key: "createdAt", label: "Enquiry date", aliases: ["enquiry date", "inquiry date", "created", "created at", "received on", "lead date"] },
      { key: "notes", label: "Notes", aliases: ["notes", "remarks", "comments", "requirement", "requirements"] },
    ],
  },
  bookings: {
    label: "Past and current bookings",
    description: "Your order history. Each row creates the booking, its customer (if new), an invoice and the payment already received. No tasks or client messages are created.",
    fields: [
      { key: "customerName", label: "Customer name", required: true, aliases: ["customer", "customer name", "client", "client name", "name"] },
      { key: "phone", label: "Phone", aliases: ["phone", "mobile", "phone number", "mobile number", "contact", "contact number"] },
      { key: "email", label: "Email", aliases: ["email", "e-mail", "email address"] },
      { key: "title", label: "Booking title", hint: "Defaults to “Name — Event type”", aliases: ["title", "booking title", "booking", "job", "job name", "order"] },
      { key: "eventType", label: "Event type", aliases: ["event type", "event", "function", "shoot type", "type", "service"] },
      { key: "eventDate", label: "Event date", required: true, aliases: ["event date", "date", "function date", "shoot date", "wedding date", "start date"] },
      { key: "eventEndDate", label: "Event end date", aliases: ["end date", "event end date", "to date", "till"] },
      { key: "venue", label: "Venue", aliases: ["venue", "location", "place", "hall"] },
      { key: "city", label: "City", aliases: ["city", "town"] },
      { key: "totalAmount", label: "Total amount", hint: "Including tax", aliases: ["total", "total amount", "amount", "package amount", "order value", "price", "quote", "bill amount"] },
      { key: "amountPaid", label: "Amount paid", aliases: ["paid", "amount paid", "received", "amount received", "advance", "advance paid", "collected"] },
      { key: "paymentDate", label: "Payment date", aliases: ["payment date", "paid on", "received on", "advance date"] },
      { key: "paymentMethod", label: "Payment method", hint: "UPI, Cash, Bank transfer, Card, Cheque", aliases: ["payment method", "method", "mode", "payment mode", "paid by"] },
      { key: "status", label: "Status", hint: "Defaults to Completed for past dates", aliases: ["status", "booking status", "stage"] },
      { key: "bookingNumber", label: "Booking number", hint: "Your old reference, if any", aliases: ["booking number", "booking no", "order number", "order no", "ref", "reference", "job number"] },
      { key: "notes", label: "Notes", aliases: ["notes", "remarks", "comments", "package", "services"] },
    ],
  },
  expenses: {
    label: "Expenses",
    description: "Past expenses. Rows with the same date, amount and description as an existing expense are skipped.",
    fields: [
      { key: "date", label: "Date", required: true, aliases: ["date", "expense date", "paid on", "bill date"] },
      { key: "amount", label: "Amount", required: true, aliases: ["amount", "total", "value", "cost", "paid"] },
      { key: "category", label: "Category", hint: "Unknown categories are filed under Other", aliases: ["category", "type", "head", "expense head", "expense type"] },
      { key: "description", label: "Description", aliases: ["description", "details", "particulars", "item", "narration", "notes", "remarks"] },
      { key: "vendor", label: "Vendor", aliases: ["vendor", "paid to", "supplier", "payee", "shop"] },
    ],
  },
} as const satisfies Record<string, { label: string; description: string; fields: readonly ImportField[] }>;
export type ImportEntity = keyof typeof IMPORT_ENTITIES;
export const IMPORT_ENTITY_KEYS = Object.keys(IMPORT_ENTITIES) as ImportEntity[];
