import { useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { IconAlertTriangle, IconBan, IconCash, IconDotsVertical, IconDownload, IconPencil, IconPlus, IconReceipt, IconReceiptTax, IconTrendingDown } from "@tabler/icons-react";
import { api, type Page } from "@/lib/api";
import { useAction, useBranch, useDebounced, useParam } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { date, money, moneyCompact } from "@/lib/format";
import type { Invoice, Payment } from "@/lib/types";
import { BarList, Donut } from "@/components/charts";
import { Badge, Button, Card, EmptyState, LogoTile, Menu, MenuItem, MenuSeparator, MobileCard, PageHeader, Pagination, ResponsiveTable, usePagination, SearchInput, Segmented, SkeletonRows, Stat, StatusBadge, Tabs } from "@/components/ui";
import { ConfirmModal } from "@/components/ConfirmModal";
import { RecordPaymentModal, type PayableInvoice } from "./RecordPaymentModal";
import { ExpenseModal, RaiseInvoiceModal, runDownload, type Expense } from "./FinanceModals";

interface Summary {
  invoiced: number;
  collected: number;
  outstanding: number;
  taxCollected: number;
  collectedThisYear: number;
  expensesThisYear: number;
  overdueAmount: number;
  overdueCount: number;
  expensesByCategory: { category: string; amount: number }[];
}

export default function Finance() {
  const branchId = useBranch();
  const [tab, setTab] = useParam("tab", "invoices");
  const summary = useQuery({ queryKey: ["finance", "summary", branchId], queryFn: () => api.get<{ data: Summary }>("/finance/summary", { branchId }).then((r) => r.data) });
  const s = summary.data;
  const can = useCan();
  const [raising, setRaising] = useState(false);
  const [expense, setExpense] = useState<Expense | "new" | null>(null);
  const collectedPct = s && s.invoiced ? Math.round((s.collected / s.invoiced) * 100) : 0;

  return (
    <div>
      <PageHeader icon={<IconReceipt />} title="Finance" description="Invoices, collections and expenses. Cash collected is tracked separately from revenue earned."
        actions={can("finance.manage") && (
          <>
            <Button icon={<IconPlus size={16} />} onClick={() => { setTab("expenses"); setExpense("new"); }}>Add expense</Button>
            <Button variant="primary" icon={<IconReceipt size={16} />} onClick={() => setRaising(true)}>Raise invoice</Button>
          </>
        )}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 max-sm:no-scrollbar max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 lg:grid-cols-4 max-sm:[&>*]:w-[80%] max-sm:[&>*]:shrink-0 max-sm:[&>*]:snap-start">
        <Stat loading={!s} label="Collected (YTD)" value={moneyCompact(s?.collectedThisYear)} icon={<IconCash size={17} />} tone="emerald" />
        <Stat loading={!s} label="Outstanding" value={moneyCompact(s?.outstanding)} icon={<IconReceipt size={17} />} tone="amber" hint={`${collectedPct}% of invoiced collected`} />
        <Stat loading={!s} label="Overdue" value={moneyCompact(s?.overdueAmount)} icon={<IconAlertTriangle size={17} />} tone="rose" hint={`${s?.overdueCount ?? 0} invoices`} />
        <Stat loading={!s} label="Expenses (YTD)" value={moneyCompact(s?.expensesThisYear)} icon={<IconTrendingDown size={17} />} tone="sky" hint={s ? `Net ${moneyCompact(s.collectedThisYear - s.expensesThisYear)}` : undefined} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <Tabs
            value={tab as "invoices" | "payments" | "expenses"}
            onChange={setTab}
            tabs={[{ value: "invoices", label: "Invoices" }, { value: "payments", label: "Payments" }, { value: "expenses", label: "Expenses" }]}
          />
          <div className="mt-4">
            {tab === "invoices" && <InvoicesTab branchId={branchId} />}
            {tab === "payments" && <PaymentsTab branchId={branchId} />}
            {tab === "expenses" && <ExpensesTab branchId={branchId} onEdit={setExpense} />}
          </div>
        </div>
        <div className="space-y-6 md:grid md:grid-cols-2 md:items-start md:gap-6 md:space-y-0 xl:block xl:space-y-6">
          <Card title="Collection health">
            <div className="flex items-center gap-5">
              <Donut
                segments={[
                  { value: s?.collected ?? 0, color: "#10b981" },
                  { value: (s?.outstanding ?? 0) - (s?.overdueAmount ?? 0), color: "#f59e0b" },
                  { value: s?.overdueAmount ?? 0, color: "#f43f5e" },
                ]}
                label={<><p className="font-display text-xl font-bold">{collectedPct}%</p><p className="text-[10px] text-ink-500">collected</p></>}
              />
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Paid <span className="ml-auto pl-3 font-medium">{moneyCompact(s?.collected)}</span></li>
                <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Due <span className="ml-auto pl-3 font-medium">{moneyCompact((s?.outstanding ?? 0) - (s?.overdueAmount ?? 0))}</span></li>
                <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Overdue <span className="ml-auto pl-3 font-medium">{moneyCompact(s?.overdueAmount)}</span></li>
              </ul>
            </div>
            <p className="mt-4 flex items-center gap-1.5 border-t border-ink-100 pt-3 text-xs text-ink-500"><IconReceiptTax size={14} /> GST invoiced: {money(s?.taxCollected)}</p>
          </Card>
          <Card title="Expenses by category" description="Year to date">
            {s ? <BarList items={s.expensesByCategory.map((e) => ({ label: e.category, value: e.amount, color: "bg-sky-400" }))} format={moneyCompact} /> : <SkeletonRows rows={5} className="p-0" />}
          </Card>
        </div>
      </div>
      <RaiseInvoiceModal open={raising} onClose={() => setRaising(false)} />
      <ExpenseModal expense={expense} onClose={() => setExpense(null)} />
    </div>
  );
}

/** Per-invoice actions: download the PDF, void an invoice raised by mistake. */
function InvoiceMenu({ invoice, onVoid }: { invoice: Invoice; onVoid: (i: Invoice) => void }) {
  const can = useCan();
  return (
    <Menu align="right" title={invoice.number} trigger={() => <Button size="sm" variant="ghost" aria-label={`More actions for ${invoice.number}`} icon={<IconDotsVertical size={16} />} />}>
      {(close) => (
        <>
          <MenuItem icon={<IconDownload size={15} />} onClick={() => { close(); runDownload("invoice", invoice.id); }}>Download invoice PDF</MenuItem>
          {can("finance.manage") && invoice.status !== "VOID" && invoice.amountPaid === 0 && (
            <>
              <MenuSeparator />
              <MenuItem danger icon={<IconBan size={15} />} onClick={() => { close(); onVoid(invoice); }}>Void invoice</MenuItem>
            </>
          )}
        </>
      )}
    </Menu>
  );
}

function InvoicesTab({ branchId }: { branchId: string | null }) {
  const can = useCan();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 250);
  const [pay, setPay] = useState<PayableInvoice | null>(null);
  const [voiding, setVoiding] = useState<Invoice | null>(null);
  const voidInvoice = useAction(() => api.post(`/invoices/${voiding!.id}/void`), { success: "Invoice voided", invalidate: [["invoices"], ["finance"], ["booking"], ["bookings"], ["customer"], ["dash"]], onSuccess: () => setVoiding(null) });
  const list = useInfiniteQuery({
    queryKey: ["invoices", branchId, status, q],
    queryFn: ({ pageParam }) => api.get<Page<Invoice>>("/invoices", { branchId, status, q, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (l) => l.pagination.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-3">
          <Segmented value={status} onChange={setStatus} options={[{ value: "", label: "All" }, { value: "OVERDUE", label: "Overdue" }, { value: "PARTIAL,ISSUED", label: "Due" }, { value: "PAID", label: "Paid" }]} />
          <SearchInput value={search} onChange={setSearch} placeholder="Invoice # or customer" className="w-full sm:ml-auto sm:w-64" />
        </div>
        {list.isLoading ? <SkeletonRows rows={8} /> : !rows.length ? <EmptyState title="No invoices" /> : (
          <ResponsiveTable
            rows={rows}
            rowKey={(i) => i.id}
            tableClassName="w-full text-[13px]"
            scrollClassName="overflow-x-auto scrollbar-thin"
            minWidth="xl:min-w-[820px]"
            noun="invoices"
            resetKey={`${branchId}|${status}|${q}`}
            server={{ total: list.data?.pages[0]?.total, hasNext: list.hasNextPage, loading: list.isFetchingNextPage, onLoadMore: () => list.fetchNextPage() }}
            columns={[
              {
                key: "invoice",
                header: "Invoice",
                cell: (i) => (
                  <>
                    <p className="font-medium text-ink-900">{i.number}{i.kind === "ADDITIONAL" && <span className="ml-1.5 rounded-full bg-sky-50 px-1.5 py-px text-[10px] font-semibold text-sky-700">Extra</span>}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-ink-400">
                      <Link to={`/bookings/${i.booking.id}`} className="hover:text-brand-600">{i.booking.number}</Link>
                      {i.booking.branch && <span className="rounded-full bg-ink-100 px-1.5 text-[10px] font-semibold leading-4 text-ink-500">{i.booking.branch.code}</span>}
                    </p>
                  </>
                ),
              },
              {
                key: "customer",
                header: "Customer",
                cell: (i) => (
                  <Link to={`/customers/${i.customer.id}`} className="flex items-center gap-2.5 hover:text-brand-700">
                    <LogoTile name={i.customer.name} className="!h-8 !w-8 !text-[11px]" />
                    <span className="font-medium text-ink-800">{i.customer.name}</span>
                  </Link>
                ),
              },
              { key: "due", header: "Due", priority: 3, cellClassName: "text-ink-600", cell: (i) => date(i.dueDate) },
              { key: "total", header: "Total", priority: 3, className: "text-right", cellClassName: "tabular-nums", cell: (i) => money(i.total) },
              { key: "balance", header: "Balance", className: "text-right", cellClassName: "font-medium tabular-nums", cell: (i) => (i.total - i.amountPaid ? money(i.total - i.amountPaid) : <span className="text-ink-400">—</span>) },
              { key: "status", header: "Status", cell: (i) => <StatusBadge status={i.status} /> },
              { key: "action", header: "", className: "text-right", cell: (i) => (
                <span className="flex items-center justify-end gap-1">
                  {i.status !== "VOID" && i.total > i.amountPaid && can("payments.record") && <Button size="sm" variant="subtle" onClick={() => setPay(i)}>Record payment</Button>}
                  <InvoiceMenu invoice={i} onVoid={setVoiding} />
                </span>
              ) },
            ]}
            card={(i) => {
              const balance = i.total - i.amountPaid;
              return (
                <MobileCard
                  leading={<LogoTile name={i.customer.name} className="!h-9 !w-9 !text-[11px]" />}
                  title={i.customer.name}
                  subtitle={`${i.number} · due ${date(i.dueDate)}`}
                  aside={<span className="flex items-center gap-1"><StatusBadge status={i.status} /><InvoiceMenu invoice={i} onVoid={setVoiding} /></span>}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-ink-500">
                      <span className="font-semibold tabular-nums text-ink-900">{balance ? money(balance) : money(i.total)}</span> {balance ? "due" : "paid"}
                      {balance > 0 && balance !== i.total && <span> of {money(i.total)}</span>}
                    </span>
                    {i.status !== "VOID" && balance > 0 && can("payments.record") && <Button size="sm" variant="subtle" onClick={() => setPay(i)}>Record payment</Button>}
                  </div>
                </MobileCard>
              );
            }}
          />
        )}
      </div>
      <RecordPaymentModal invoice={pay} onClose={() => setPay(null)} />
      <ConfirmModal open={!!voiding} onClose={() => setVoiding(null)} onConfirm={() => voidInvoice.mutate(undefined)} loading={voidInvoice.isPending} danger title={`Void ${voiding?.number ?? "invoice"}?`} confirmLabel="Void invoice">
        <p>The invoice stays on record as void and no longer counts towards what the customer owes. This can't be undone.</p>
        {voiding?.kind === "ADDITIONAL" && <p>Its amount is also taken off the booking total.</p>}
      </ConfirmModal>
    </>
  );
}

function PaymentsTab({ branchId }: { branchId: string | null }) {
  const list = useInfiniteQuery({
    queryKey: ["payments", branchId],
    queryFn: ({ pageParam }) => api.get<Page<Payment>>("/payments", { branchId, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (l) => l.pagination.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  const paging = usePagination(rows, { resetKey: branchId, server: { total: list.data?.pages[0]?.total, hasNext: list.hasNextPage, loading: list.isFetchingNextPage, onLoadMore: () => list.fetchNextPage() } });
  return (
    <div className="card overflow-hidden">
      {list.isLoading || (paging.waiting && !paging.pageRows.length) ? <SkeletonRows rows={8} /> : !rows.length ? <EmptyState title="No payments yet" /> : (
        <ul className="divide-y divide-ink-100">
          {paging.pageRows.map((p) => (
            <li key={p.id} className="flex items-center gap-4 px-5 py-3 max-md:gap-3 max-md:px-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><IconCash size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink-900">{p.customer?.name}</p>
                <p className="text-xs text-ink-500 max-md:truncate">{p.receiptNumber && `${p.receiptNumber} · `}{date(p.paidAt)} · {p.method.replace("_", " ")} · {p.kind.toLowerCase()} · {p.invoice?.number}{p.reference && ` · ${p.reference}`}</p>
              </div>
              <span className="font-semibold tabular-nums text-emerald-600">+{money(p.amount)}</span>
              <Button size="sm" variant="ghost" aria-label="Download receipt" title="Download receipt" icon={<IconDownload size={16} />} onClick={() => runDownload("receipt", p.id)} />
            </li>
          ))}
        </ul>
      )}
      {!!rows.length && <Pagination state={paging} noun="payments" />}
    </div>
  );
}

function ExpensesTab({ branchId, onEdit }: { branchId: string | null; onEdit: (e: Expense | "new") => void }) {
  const can = useCan();
  const manage = can("finance.manage");
  const q = useQuery({ queryKey: ["expenses", branchId], queryFn: () => api.get<{ data: Expense[] }>("/expenses", { branchId }).then((r) => r.data) });
  const rows = q.data ?? [];
  return (
    <div className="card overflow-hidden">
      {q.isLoading ? <SkeletonRows rows={8} /> : !rows.length ? (
        <EmptyState title="No expenses recorded" description="Track travel, equipment hire, printing and freelancer costs to see what each month really earned." action={manage && <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => onEdit("new")}>Add expense</Button>} />
      ) : (
        <ResponsiveTable
          rows={rows}
          rowKey={(e) => e.id}
          tableClassName="w-full text-[13px]"
          scrollClassName="overflow-x-auto scrollbar-thin"
          onRowClick={manage ? onEdit : undefined}
          noun="expenses"
          resetKey={branchId}
          columns={[
            { key: "date", header: "Date", cellClassName: "whitespace-nowrap text-ink-600", cell: (e) => date(e.date) },
            { key: "what", header: "Expense", cell: (e) => (<><p className="font-medium text-ink-900">{e.description}</p><p className="mt-0.5 text-[11.5px] text-ink-400">{e.category}{e.vendor && ` · ${e.vendor}`}</p></>) },
            { key: "branch", header: "Branch", priority: 3, cell: (e) => <Badge>{e.branch?.code ?? "All"}</Badge> },
            { key: "amount", header: "Amount", className: "text-right", cellClassName: "font-medium tabular-nums", cell: (e) => money(e.amount) },
            { key: "action", header: "", className: "text-right", cell: (e) => manage && <Button size="sm" variant="ghost" aria-label="Edit expense" icon={<IconPencil size={15} />} onClick={(ev) => { ev.stopPropagation(); onEdit(e); }} /> },
          ]}
          card={(e) => (
            <MobileCard title={e.description} subtitle={`${date(e.date)} · ${e.category}${e.vendor ? ` · ${e.vendor}` : ""}`} aside={<span className="font-semibold tabular-nums text-ink-900">{money(e.amount)}</span>}/>
          )}
        />
      )}
    </div>
  );
}
