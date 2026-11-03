import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { PAYMENT_METHODS } from "@shared/domain";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { money } from "@/lib/format";
import { Button, Field, Input, Modal } from "@/components/ui";

export interface PayableInvoice {
  id: string;
  number: string;
  total: number;
  amountPaid: number;
}

export function RecordPaymentModal({ invoice, onClose }: { invoice: PayableInvoice | null; onClose: () => void }) {
  const balance = invoice ? invoice.total - invoice.amountPaid : 0;
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<(typeof PAYMENT_METHODS)[number]>("UPI");
  const [reference, setReference] = useState("");
  // One key per dialog session: double-clicks and retries can't double-record.
  const key = useRef("");

  useEffect(() => {
    if (invoice) {
      setAmount(String(balance));
      setReference("");
      key.current = crypto.randomUUID();
    }
  }, [invoice, balance]);

  const record = useAction(
    () => api.post("/payments", { invoiceId: invoice!.id, amount: Number(amount), method, reference: reference || undefined }, { "Idempotency-Key": key.current }),
    { success: `Payment of ${money(Number(amount))} recorded`, invalidate: [["booking"], ["invoices"], ["payments"], ["finance"], ["dash"], ["bookings"], ["customer"]], onSuccess: onClose },
  );
  const n = Number(amount);
  const invalid = !n || n <= 0 || n > balance;

  return (
    <Modal
      open={!!invoice}
      onClose={onClose}
      size="sm"
      title="Record payment"
      description={invoice ? `${invoice.number} · balance ${money(balance)}` : ""}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={invalid} loading={record.isPending} onClick={() => record.mutate(undefined)}>Record {n > 0 ? money(n) : ""}</Button></>}
    >
      <div className="space-y-4">
        <Field label="Amount (₹)" error={n > balance ? "More than the outstanding balance" : undefined}>
          <Input type="number" min={1} max={balance} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          <div className="mt-2 flex gap-1.5">
            {[0.25, 0.5, 1].map((f) => (
              <button key={f} type="button" onClick={() => setAmount(String(Math.round(balance * f)))} className="rounded-md bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-600 hover:bg-ink-200">
                {f === 1 ? "Full balance" : `${f * 100}%`}
              </button>
            ))}
          </div>
        </Field>
        <div>
          <p className="label">Method</p>
          <div className="grid grid-cols-3 gap-1.5">
            {PAYMENT_METHODS.map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)} className={clsx("rounded-lg border px-2 py-2 text-xs font-medium", method === m ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-200 text-ink-600 hover:border-ink-300")}>
                {m.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>
        <Field label="Reference" hint="UTR, cheque number or receipt"><Input value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
