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
