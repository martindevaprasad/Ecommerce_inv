// Response shapes from the API (only the fields the UI uses).

export interface Named {
  id: string;
  name: string;
}

export interface MemberRef {
  id: string;
  user: { name: string };
}

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  type: string;
  source: string | null;
  tags: string;
  notes: string | null;
  createdAt: string;
  branchId: string | null;
  branch?: { name: string; code: string } | null;
  _count?: { bookings: number };
  lifetimeValue?: number;
  outstanding?: number;
}

export interface Lead {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string;
  eventType: string;
  eventDate: string | null;
  location: string | null;
  budget: number | null;
  status: string;
  priority: string;
  nextFollowUp: string | null;
  lostReason: string | null;
  notes: string | null;
  branchId: string;
  customerId: string | null;
  bookingId: string | null;
  createdAt: string;
  assignedTo: MemberRef | null;
  branch: { name: string; code: string };
  _count?: { activities: number };
}

export interface BookingEvent {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  city: string | null;
}

export interface BookingListItem {
  id: string;
  number: string;
  title: string;
  eventType: string;
  status: string;
  totalAmount: number | null;
  paid: number | null;
  createdAt: string;
  customer: { id: string; name: string; phone: string | null };
  branch: { name: string; code: string };
  events: { startsAt: string; venue: string | null; name: string }[];
  assignments: { role: string; membership: MemberRef }[];
}

export interface Task {
  id: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  dueDate: string | null;
  bookingId: string | null;
  assignee: MemberRef | null;
  booking: { id: string; number: string; title: string } | null;
  branch?: { code: string } | null;
}

export interface Invoice {
  id: string;
  number: string;
  status: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  kind?: string;
  notes?: string | null;
  customer: { id: string; name: string };
  booking: { id: string; number: string; title: string; branch?: { code: string } };
}

export interface Payment {
  id: string;
  amount: number;
  method: string;
  kind: string;
  reference: string | null;
  receiptNumber?: string | null;
  paidAt: string;
  customer?: { id: string; name: string };
  booking?: { id: string; number: string };
  invoice?: { number: string } | null;
}

export interface Gallery {
  id: string;
  title: string;
  status: string;
  coverUrl: string | null;
  selectionLimit: number | null;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  customer: { id: string; name: string };
  booking: { id: string; number: string; branch?: { code: string } };
  _count: { assets: number };
  selectedCount: number;
}

export interface Member {
  id: string;
  role: string;
  title: string | null;
  status: string;
  branchScope: string;
  user: { id: string; name: string; email: string; phone: string | null };
  branches: { branch: { id: string; name: string; code: string } }[];
  _count: { assignments: number; tasks: number };
}

export interface Package {
  id: string;
  name: string;
  description: string | null;
  price: number;
  hours: number;
  photographers: number;
  deliverables: number;
  advancePercent: number;
  featured: boolean;
  active: boolean;
  items: { quantity: number; service: { id: string; name: string; category: string } }[];
  _count: { bookings: number };
}

export interface Service {
  id: string;
  name: string;
  category: string;
  description: string | null;
  basePrice: number;
  unit: string;
  active: boolean;
}
