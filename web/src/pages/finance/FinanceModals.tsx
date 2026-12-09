import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { IconPlus, IconTrash, IconX } from "@tabler/icons-react";
import { EXPENSE_CATEGORIES } from "@shared/domain";
import { api, type Page } from "@/lib/api";
import { useAction, useBranch, useDebounced } from "@/lib/hooks";
import { useOrg } from "@/lib/session";
import { toast } from "@/lib/store";
import { money } from "@/lib/format";
import type { BookingListItem } from "@/lib/types";
import { Button, Field, Input, Modal, SearchInput, Segmented, Select, Textarea } from "@/components/ui";

const FINANCE_KEYS = [["invoices"], ["payments"], ["finance"], ["expenses"], ["booking"], ["bookings"], ["customer"], ["dash"]];

/** Run a lazy document download with a toast if it fails. */
export async function runDownload(kind: "invoice" | "receipt", id: string) {
  try {
    const actions = await import("@/documents/actions");
    await (kind === "invoice" ? actions.downloadInvoice(id) : actions.downloadReceipt(id));
  } catch (e) {
    toast.error("Couldn't create the PDF", (e as Error).message);
  }
}

// ─── Raise invoice ───────────────────────────────────────────────────────────

export interface InvoiceTarget {
  id: string;
  number: string;
  title: string;
  totalAmount: number | null;
  /** True when the booking already has its main invoice. */
  hasInvoice?: boolean;
}
interface Line {
  description: string;
  quantity: string;
  unitPrice: string;
}

export function RaiseInvoiceModal({ open, onClose, booking }: { open: boolean; onClose: () => void; /** Pre-selected booking; omit to let the user search for one. */ booking?: InvoiceTarget | null }) {
  const branchId = useBranch();
  const [target, setTarget] = useState<InvoiceTarget | null>(null);
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 250);
  const [kind, setKind] = useState<"ADDITIONAL" | "BOOKING">("ADDITIONAL");
  const [lines, setLines] = useState<Line[]>([{ description: "", quantity: "1", unitPrice: "" }]);
  const [taxRate, setTaxRate] = useState("18");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setTarget(booking ?? null);
    setSearch("");
    setKind(booking && !booking.hasInvoice && booking.totalAmount ? "BOOKING" : "ADDITIONAL");
    setLines([{ description: "", quantity: "1", unitPrice: "" }]);
    setTaxRate("18");
    setDueDate(format(new Date(Date.now() + 7 * 86400_000), "yyyy-MM-dd"));
    setNotes("");
  }, [open, booking]);

  const results = useQuery({
    queryKey: ["bookings", "invoice-picker", branchId, q],
    enabled: open && !target && q.length >= 2,
    queryFn: () => api.get<Page<BookingListItem>>("/bookings", { branchId, q, limit: 8 }).then((r) => r.data),
  });

  const valid = lines.filter((l) => l.description.trim() && Number(l.unitPrice));
  const subtotal = valid.reduce((s, l) => s + (Number(l.quantity) || 1) * Number(l.unitPrice), 0);
  const tax = Math.round((subtotal * (Number(taxRate) || 0)) / 100);
  const canMain = !!target && !target.hasInvoice && !!target.totalAmount;

  const raise = useAction(
    () =>
      api.post<{ data: { number: string } }>("/invoices", {
        bookingId: target!.id, kind, dueDate: dueDate || undefined, notes: notes.trim() || null,
        ...(kind === "ADDITIONAL" ? { taxRate: Number(taxRate) || 0, items: valid.map((l) => ({ description: l.description.trim(), quantity: Number(l.quantity) || 1, unitPrice: Number(l.unitPrice) })) } : {}),
      }),
    { success: (r) => `Invoice ${r.data.number} raised`, invalidate: FINANCE_KEYS, onSuccess: onClose },
  );
  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const blocked = !target || (kind === "ADDITIONAL" && (!valid.length || subtotal <= 0));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Raise invoice"
      description={target ? `${target.number} · ${target.title}` : "Choose the booking this invoice belongs to"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={blocked} loading={raise.isPending} onClick={() => raise.mutate(undefined)}>Raise invoice{kind === "ADDITIONAL" && subtotal > 0 ? ` · ${money(subtotal + tax)}` : ""}</Button></>}
    >
      {!target ? (
        <div className="space-y-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search booking title, number or customer…" />
          {q.length < 2 ? <p className="py-6 text-center text-sm text-ink-400">Type at least two letters to search.</p> : results.isLoading ? <p className="py-6 text-center text-sm text-ink-400">Searching…</p> : !results.data?.length ? <p className="py-6 text-center text-sm text-ink-400">No bookings match “{q}”.</p> : (
            <ul className="divide-y divide-ink-100 overflow-hidden rounded-xl border border-ink-200">
              {results.data.map((b) => (
                <li key={b.id}>
                  <button type="button" className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-ink-50" onClick={() => { setTarget({ id: b.id, number: b.number, title: b.title, totalAmount: b.totalAmount, hasInvoice: true }); setKind("ADDITIONAL"); }}>
                    <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink-900">{b.title}</span><span className="block text-[12.5px] text-ink-500">{b.number} · {b.customer.name}</span></span>
                    <span className="shrink-0 text-[13px] tabular-nums text-ink-600">{money(b.totalAmount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {!booking && <button type="button" className="text-[13px] font-medium text-brand-700 hover:underline" onClick={() => setTarget(null)}>← Choose a different booking</button>}
          {canMain && (
            <Segmented
              value={kind}
              onChange={setKind}
              className="w-full"
              options={[{ value: "BOOKING", label: `Booking amount · ${money(target.totalAmount)}` }, { value: "ADDITIONAL", label: "Extra charges" }]}
            />
          )}
          {kind === "BOOKING" ? (
            <p className="rounded-xl bg-ink-50 p-3 text-[13px] leading-relaxed text-ink-600">Raises this booking's own invoice for the full agreed amount, built from its package, add-ons and discount. Use it to collect an advance before the booking is confirmed — confirming later will not raise a second one.</p>
          ) : (
            <>
              <p className="text-[13px] text-ink-500">For charges on top of the agreed amount — extra album pages, additional edited photos, travel. The total is added to the booking's balance.</p>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,1fr)_64px_110px_auto] items-end gap-2 max-sm:grid-cols-[minmax(0,1fr)_56px_92px_auto]">
                    <Field label={i === 0 ? "Description" : undefined}><Input value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} placeholder="Extra album pages" aria-label="Description" /></Field>
                    <Field label={i === 0 ? "Qty" : undefined}><Input type="number" inputMode="numeric" min={1} value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} aria-label="Quantity" /></Field>
                    <Field label={i === 0 ? "Rate (₹)" : undefined}><Input type="number" inputMode="numeric" value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} aria-label="Rate" /></Field>
                    <Button variant="ghost" aria-label="Remove line" disabled={lines.length === 1} icon={<IconX size={15} />} onClick={() => setLines(lines.filter((_, k) => k !== i))} />
                  </div>
                ))}
                <Button size="sm" icon={<IconPlus size={15} />} onClick={() => setLines([...lines, { description: "", quantity: "1", unitPrice: "" }])}>Add line</Button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="GST">
                  <Select value={taxRate} onChange={(e) => setTaxRate(e.target.value)}>{["0", "5", "12", "18", "28"].map((r) => <option key={r} value={r}>{r === "0" ? "No GST" : `${r}%`}</option>)}</Select>
                </Field>
                <div className="rounded-xl bg-ink-50 px-3.5 py-2.5 text-[13px]">
                  <p className="flex justify-between text-ink-500"><span>Subtotal</span><span className="tabular-nums">{money(subtotal)}</span></p>
                  <p className="flex justify-between text-ink-500"><span>GST</span><span className="tabular-nums">{money(tax)}</span></p>
                  <p className="mt-1 flex justify-between border-t border-ink-200 pt-1 font-semibold text-ink-900"><span>Total</span><span className="tabular-nums">{money(subtotal + tax)}</span></p>
                </div>
              </div>
            </>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Due date"><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
            <Field label="Note on the invoice" hint="Optional"><Input value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} placeholder="50% advance to confirm the date" /></Field>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ─── Expenses ────────────────────────────────────────────────────────────────

export interface Expense {
  id: string;
  category: string;
  description: string;
  vendor: string | null;
  amount: number;
  date: string;
  branchId: string | null;
  branch: { id: string; code: string; name: string } | null;
}

/** Add a new expense (`expense` = "new") or edit / delete an existing one. */
export function ExpenseModal({ expense, onClose }: { expense: Expense | "new" | null; onClose: () => void }) {
  const { branches } = useOrg();
  const current = useBranch();
  const editing = expense && expense !== "new" ? expense : null;
  const [f, setF] = useState({ category: "Travel", description: "", vendor: "", amount: "", date: "", branchId: "" });
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!expense) return;
    setConfirmDelete(false);
    setF(
      editing
        ? { category: editing.category, description: editing.description, vendor: editing.vendor ?? "", amount: String(editing.amount), date: format(new Date(editing.date), "yyyy-MM-dd"), branchId: editing.branchId ?? "" }
        : { category: "Travel", description: "", vendor: "", amount: "", date: format(new Date(), "yyyy-MM-dd"), branchId: current ?? branches[0]?.id ?? "" },
    );
  }, [expense]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = () => ({ category: f.category, description: f.description.trim(), vendor: f.vendor.trim() || null, amount: Number(f.amount), date: f.date, branchId: f.branchId || null });
  const save = useAction(() => (editing ? api.patch(`/expenses/${editing.id}`, body()) : api.post("/expenses", body())), { success: editing ? "Expense updated" : "Expense added", invalidate: FINANCE_KEYS, onSuccess: onClose });
  const remove = useAction(() => api.delete(`/expenses/${editing!.id}`), { success: "Expense deleted", invalidate: FINANCE_KEYS, onSuccess: onClose });
  const invalid = f.description.trim().length < 2 || !(Number(f.amount) > 0) || !f.date;
  // Older records may use a category that is no longer on the list.
  const categories = EXPENSE_CATEGORIES.includes(f.category as (typeof EXPENSE_CATEGORIES)[number]) ? EXPENSE_CATEGORIES : [f.category, ...EXPENSE_CATEGORIES];

  return (
    <Modal
      open={!!expense}
      onClose={onClose}
      size="md"
      title={editing ? "Edit expense" : "Add expense"}
      footer={
        confirmDelete ? (
          <><span className="mr-auto text-[13px] text-ink-600">Delete this expense for good?</span><Button variant="ghost" onClick={() => setConfirmDelete(false)}>Keep</Button><Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(undefined)}>Delete</Button></>
        ) : (
          <>{editing && <Button variant="ghost" className="mr-auto text-rose-600" icon={<IconTrash size={16} />} onClick={() => setConfirmDelete(true)}>Delete</Button>}<Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={invalid} loading={save.isPending} onClick={() => save.mutate(undefined)}>{editing ? "Save changes" : "Add expense"}</Button></>
        )
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Amount (₹)" required><Input type="number" inputMode="numeric" min={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} autoFocus={!editing} /></Field>
        <Field label="Date" required><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Category"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
        <Field label="Branch"><Select value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value })}><option value="">Whole studio</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Description" required className="sm:col-span-2"><Textarea rows={2} value={f.description} maxLength={200} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Cab to Chidambaram shoot" /></Field>
        <Field label="Paid to" hint="Optional" className="sm:col-span-2"><Input value={f.vendor} maxLength={120} onChange={(e) => setF({ ...f, vendor: e.target.value })} placeholder="Vendor or person" /></Field>
      </div>
    </Modal>
  );
}
