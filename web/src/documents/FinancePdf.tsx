import { Document, Page, Text, View } from "@react-pdf/renderer";
import { format } from "date-fns";
import type { ReactNode } from "react";

/** Printed invoices and payment receipts. One calm layout, tinted with the studio's brand colour. */

export interface StudioInfo {
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  gstin?: string | null;
  bankDetails?: string | null;
  brandColor?: string | null;
}

interface Party {
  name: string;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
}

export interface InvoiceDoc {
  number: string;
  kind: string;
  status: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  notes?: string | null;
  items: { description: string; quantity: number; unitPrice: number; amount: number }[];
  payments: { id: string; amount: number; paidAt: string; method: string; kind: string; receiptNumber?: string | null }[];
  customer: Party;
  booking: { number: string; title: string; branch?: { name: string; city?: string | null } | null };
  organization: StudioInfo;
}

export interface ReceiptDoc {
  receiptNumber: string;
  amount: number;
  method: string;
  kind: string;
  reference?: string | null;
  paidAt: string;
  paidToDate: number;
  balanceAfter: number;
  customer: Party;
  booking: { number: string; title: string; eventType?: string; events?: { startsAt: string; venue: string | null }[] };
  invoice?: { number: string; total: number } | null;
  organization: StudioInfo;
}

const INK = "#16181d";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const day = (d: string) => format(new Date(d), "d MMM yyyy");
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const methodLabel = (m: string) => ({ UPI: "UPI", CARD: "Card", BANK_TRANSFER: "Bank transfer", CASH: "Cash", CHEQUE: "Cheque" })[m] ?? m;

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const below100 = (n: number) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`);
const below1000 = (n: number) => (n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` and ${below100(n % 100)}` : ""}` : below100(n));

/** 175000 → "One Lakh Seventy Five Thousand" (Indian numbering). */
export function rupeesInWords(amount: number) {
  let n = Math.round(Math.abs(amount));
  if (!n) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${below1000(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (n) parts.push(below1000(n));
  return parts.join(" ");
}

const body = { fontFamily: "Poppins", fontSize: 9.5, color: INK } as const;

function Shell({ studio, title, children, stamp }: { studio: StudioInfo; title: string; children: ReactNode; stamp?: { label: string; color: string } | null }) {
  const brand = studio.brandColor || "#7c3aed";
  return (
    <Page size="A4" style={{ ...body, paddingTop: 0, paddingBottom: 56, paddingHorizontal: 0 }}>
      <View style={{ height: 8, backgroundColor: brand }} fixed />
      <View style={{ paddingHorizontal: 44, paddingTop: 30 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ maxWidth: 280 }}>
            <Text style={{ fontWeight: 600, fontSize: 19, color: INK }}>{studio.name}</Text>
            {!!studio.address && <Text style={{ color: MUTED, marginTop: 4, lineHeight: 1.45 }}>{studio.address}</Text>}
            <Text style={{ color: MUTED, marginTop: 3 }}>{[studio.phone, studio.email].filter(Boolean).join("  ·  ")}</Text>
            {!!studio.gstin && <Text style={{ color: MUTED, marginTop: 3 }}>GSTIN: {studio.gstin}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontWeight: 600, fontSize: 20, color: brand, letterSpacing: 1.5, textTransform: "uppercase" }}>{title}</Text>
            {!!stamp && (
              <Text style={{ marginTop: 8, paddingVertical: 3, paddingHorizontal: 10, borderWidth: 1.2, borderColor: stamp.color, color: stamp.color, borderRadius: 4, fontWeight: 600, fontSize: 9, letterSpacing: 1.4 }}>{stamp.label}</Text>
            )}
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: LINE, marginTop: 18, marginBottom: 18 }} />
        {children}
      </View>
      <Text fixed style={{ position: "absolute", bottom: 24, left: 44, right: 44, textAlign: "center", color: "#9ca3af", fontSize: 8 }}>
        This is a computer-generated document and does not need a signature. Thank you for choosing {studio.name}.
      </Text>
    </Page>
  );
}

function Pair({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
      <Text style={{ color: MUTED }}>{label}</Text>
      <Text style={{ fontWeight: strong ? 600 : 400 }}>{value}</Text>
    </View>
  );
}

function Block({ label, children, width }: { label: string; children: ReactNode; width?: number | string }) {
  return (
    <View style={{ width }}>
      <Text style={{ color: MUTED, fontSize: 8, letterSpacing: 1, textTransform: "uppercase", marginBottom: 5 }}>{label}</Text>
      {children}
    </View>
  );
}

function PartyBlock({ p }: { p: Party }) {
  return (
    <>
      <Text style={{ fontWeight: 600, fontSize: 11 }}>{p.name}</Text>
      {!!p.phone && <Text style={{ color: MUTED, marginTop: 2 }}>{p.phone}</Text>}
      {!!p.email && <Text style={{ color: MUTED, marginTop: 2 }}>{p.email}</Text>}
      {!!p.city && <Text style={{ color: MUTED, marginTop: 2 }}>{p.city}</Text>}
    </>
  );
}

export function InvoicePdf({ doc }: { doc: InvoiceDoc }) {
  const brand = doc.organization.brandColor || "#7c3aed";
  const balance = Math.max(0, doc.total - doc.amountPaid);
  const stamp = doc.status === "VOID" ? { label: "VOID", color: "#9ca3af" } : balance === 0 ? { label: "PAID IN FULL", color: "#059669" } : doc.status === "OVERDUE" ? { label: "OVERDUE", color: "#e11d48" } : doc.amountPaid > 0 ? { label: "PART PAID", color: "#d97706" } : null;
  const col = { desc: { flex: 1 }, qty: { width: 44, textAlign: "right" as const }, rate: { width: 84, textAlign: "right" as const }, amt: { width: 92, textAlign: "right" as const } };
  return (
    <Document title={`Invoice ${doc.number}`} author={doc.organization.name}>
      <Shell studio={doc.organization} title={doc.organization.gstin ? "Tax invoice" : "Invoice"} stamp={stamp}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 22 }}>
          <Block label="Billed to" width={230}>
            <PartyBlock p={doc.customer} />
          </Block>
          <Block label="Invoice details" width={200}>
            <Pair label="Invoice no." value={doc.number} strong />
            <Pair label="Issued" value={day(doc.issueDate)} />
            <Pair label="Due" value={day(doc.dueDate)} />
            <Pair label="Booking" value={doc.booking.number} />
          </Block>
        </View>
        <Text style={{ marginBottom: 10 }}>
          <Text style={{ color: MUTED }}>For: </Text>
          {doc.booking.title}
          {doc.kind === "ADDITIONAL" ? "  (additional charges)" : ""}
        </Text>

        <View style={{ flexDirection: "row", backgroundColor: brand, paddingVertical: 7, paddingHorizontal: 10, borderTopLeftRadius: 4, borderTopRightRadius: 4 }}>
          <Text style={{ ...col.desc, color: "#fff", fontWeight: 500 }}>Description</Text>
          <Text style={{ ...col.qty, color: "#fff", fontWeight: 500 }}>Qty</Text>
          <Text style={{ ...col.rate, color: "#fff", fontWeight: 500 }}>Rate</Text>
          <Text style={{ ...col.amt, color: "#fff", fontWeight: 500 }}>Amount</Text>
        </View>
        {doc.items.map((it, i) => (
          <View key={i} wrap={false} style={{ flexDirection: "row", paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: LINE }}>
            <Text style={col.desc}>{it.description}</Text>
            <Text style={col.qty}>{it.quantity}</Text>
            <Text style={col.rate}>{inr(it.unitPrice)}</Text>
            <Text style={col.amt}>{inr(it.amount)}</Text>
          </View>
        ))}

        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 16 }} wrap={false}>
          <View style={{ width: 250 }}>
            {doc.payments.length > 0 && (
              <Block label="Payments received">
                {doc.payments.map((p) => (
                  <Text key={p.id} style={{ marginBottom: 3 }}>
                    {day(p.paidAt)} · {methodLabel(p.method)} · {inr(p.amount)}
                    {p.receiptNumber ? <Text style={{ color: MUTED }}>{`  (${p.receiptNumber})`}</Text> : null}
                  </Text>
                ))}
              </Block>
            )}
          </View>
          <View style={{ width: 210 }}>
            <Pair label="Subtotal" value={inr(doc.subtotal)} />
            {doc.tax > 0 && <Pair label="GST" value={inr(doc.tax)} />}
            <View style={{ height: 1, backgroundColor: LINE, marginVertical: 5 }} />
            <Pair label="Total" value={inr(doc.total)} strong />
            {doc.amountPaid > 0 && <Pair label="Paid" value={`– ${inr(doc.amountPaid)}`} />}
            <View style={{ flexDirection: "row", justifyContent: "space-between", backgroundColor: "#f3f4f6", paddingVertical: 7, paddingHorizontal: 9, borderRadius: 4, marginTop: 4 }}>
              <Text style={{ fontWeight: 600 }}>Balance due</Text>
              <Text style={{ fontWeight: 600, color: balance ? INK : "#059669" }}>{balance ? inr(balance) : "Nil"}</Text>
            </View>
          </View>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 26 }} wrap={false}>
          {!!doc.organization.bankDetails && (
            <Block label="Pay to" width={250}>
              <Text style={{ lineHeight: 1.5 }}>{doc.organization.bankDetails}</Text>
            </Block>
          )}
          {!!doc.notes && (
            <Block label="Notes" width={220}>
              <Text style={{ lineHeight: 1.5 }}>{doc.notes}</Text>
            </Block>
          )}
        </View>
      </Shell>
    </Document>
  );
}

export function ReceiptPdf({ doc }: { doc: ReceiptDoc }) {
  const brand = doc.organization.brandColor || "#7c3aed";
  const full = doc.balanceAfter === 0;
  const title = doc.kind === "ADVANCE" && !full ? "Advance receipt" : "Payment receipt";
  const event = doc.booking.events?.[0];
  const total = doc.invoice?.total ?? doc.amount;
  return (
    <Document title={`Receipt ${doc.receiptNumber}`} author={doc.organization.name}>
      <Shell studio={doc.organization} title={title} stamp={full ? { label: "PAID IN FULL", color: "#059669" } : null}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 22 }}>
          <Block label="Received from" width={230}>
            <PartyBlock p={doc.customer} />
          </Block>
          <Block label="Receipt details" width={200}>
            <Pair label="Receipt no." value={doc.receiptNumber} strong />
            <Pair label="Date" value={day(doc.paidAt)} />
            <Pair label="Method" value={methodLabel(doc.method)} />
            {!!doc.reference && <Pair label="Reference" value={doc.reference} />}
          </Block>
        </View>

        <View style={{ borderWidth: 1, borderColor: LINE, borderRadius: 6, paddingVertical: 20, paddingHorizontal: 22, alignItems: "center", marginBottom: 22 }}>
          <Text style={{ color: MUTED, fontSize: 8.5, letterSpacing: 1.2, textTransform: "uppercase" }}>Amount received</Text>
          <Text style={{ fontWeight: 600, fontSize: 30, color: brand, marginTop: 4 }}>{inr(doc.amount)}</Text>
          <Text style={{ color: MUTED, marginTop: 4, textAlign: "center" }}>Rupees {rupeesInWords(doc.amount)} only</Text>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Block label="Towards" width={250}>
            <Text style={{ fontWeight: 600, fontSize: 11 }}>{doc.booking.title}</Text>
            <Text style={{ color: MUTED, marginTop: 2 }}>Booking {doc.booking.number}{doc.invoice ? `  ·  Invoice ${doc.invoice.number}` : ""}</Text>
            {!!event && <Text style={{ color: MUTED, marginTop: 2 }}>Event on {day(event.startsAt)}{event.venue ? ` at ${event.venue}` : ""}</Text>}
            <Text style={{ marginTop: 8 }}>
              {full ? "This payment settles the invoice in full." : doc.kind === "ADVANCE" ? "Advance payment to confirm the booking." : "Part payment towards the invoice."}
            </Text>
          </Block>
          <View style={{ width: 210 }}>
            <Pair label="Invoice total" value={inr(total)} />
            <Pair label="This payment" value={inr(doc.amount)} />
            <Pair label="Paid to date" value={inr(doc.paidToDate)} strong />
            <View style={{ flexDirection: "row", justifyContent: "space-between", backgroundColor: "#f3f4f6", paddingVertical: 7, paddingHorizontal: 9, borderRadius: 4, marginTop: 4 }}>
              <Text style={{ fontWeight: 600 }}>Balance due</Text>
              <Text style={{ fontWeight: 600, color: full ? "#059669" : INK }}>{full ? "Nil" : inr(doc.balanceAfter)}</Text>
            </View>
          </View>
        </View>
      </Shell>
    </Document>
  );
}
