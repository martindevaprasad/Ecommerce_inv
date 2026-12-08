/**
 * One-call document downloads. Import this module lazily
 * (`await import("@/documents/actions")`) so the PDF engine is only fetched
 * when someone actually asks for a document.
 */
import { api } from "@/lib/api";
import { InvoicePdf, ReceiptPdf, type InvoiceDoc, type ReceiptDoc } from "./FinancePdf";
import { downloadPdf } from "./pdf";

const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, "").trim();

export async function downloadInvoice(invoiceId: string) {
  const { data } = await api.get<{ data: InvoiceDoc }>(`/invoices/${invoiceId}`);
  await downloadPdf(<InvoicePdf doc={data} />, safe(`${data.number} - ${data.customer.name}`));
}

export async function downloadReceipt(paymentId: string) {
  const { data } = await api.get<{ data: ReceiptDoc }>(`/payments/${paymentId}`);
  await downloadPdf(<ReceiptPdf doc={data} />, safe(`${data.receiptNumber} - ${data.customer.name}`));
}
