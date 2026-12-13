import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { IconArrowLeft, IconBrandWhatsapp, IconCalendarPlus, IconDotsVertical, IconMail, IconMapPin, IconPhone, IconPhoto } from "@tabler/icons-react";
import { LEAD_SOURCE_LABEL, type LeadSource } from "@shared/domain";
import { api } from "@/lib/api";
import { useCan } from "@/lib/session";
import { useBreadcrumb, usePageMeta } from "@/lib/hooks";
import { date, money } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { ArchivedNote, RecordMenu } from "@/components/RecordMenu";
import { Avatar, Badge, BookingStatusBadge, Button, Card, EmptyState, ErrorState, KeyValue, LeadStatusBadge, MobileCard, ResponsiveTable, SkeletonRows, StatusBadge, Tabs } from "@/components/ui";

interface Detail {
  customer: Customer & { branch: { id: string; name: string } | null; archivedAt?: string | null };
  bookings: { id: string; number: string; title: string; status: string; totalAmount: number; eventType: string; events: { startsAt: string; venue: string | null }[]; branch: { name: string } }[];
  leads: { id: string; status: string; eventType: string; createdAt: string; budget: number | null; source: string }[];
  invoices: { id: string; number: string; status: string; total: number; amountPaid: number; dueDate: string }[];
  payments: { id: string; amount: number; method: string; paidAt: string; kind: string }[];
  galleries: { id: string; title: string; status: string; coverUrl: string | null; _count: { assets: number } }[];
}

export default function CustomerDetail() {
  const { id } = useParams();
  const can = useCan();
  const [tab, setTab] = useState<"bookings" | "leads" | "finance" | "galleries">("bookings");
  const q = useQuery({ queryKey: ["customer", id], queryFn: () => api.get<{ data: Detail }>(`/customers/${id}`).then((r) => r.data) });
  useBreadcrumb(q.data?.customer.name);
  const navigate = useNavigate();
  usePageMeta({ fab: can("bookings.create") ? { label: "New booking", onClick: () => navigate(`/bookings/new?customerId=${id}`) } : null });

  if (q.error) return <ErrorState error={q.error} />;
  if (!q.data) return <div className="card"><SkeletonRows rows={8} /></div>;
  const { customer: c, bookings, leads, invoices, payments, galleries } = q.data;
  const ltv = invoices.reduce((s, i) => s + i.total, 0);
  const due = invoices.reduce((s, i) => s + i.total - i.amountPaid, 0);
  const digits = c.phone?.replace(/\D/g, "");

  return (
    <div>
      <Link to="/customers" className="mb-4 hidden items-center gap-1 text-sm text-ink-500 hover:text-ink-800 xl:inline-flex"><IconArrowLeft size={16} /> Customers</Link>

      {c.archivedAt && <ArchivedNote noun="customer" />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
        {/* Profile */}
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="relative h-20 classic:bg-gradient-to-br classic:from-brand-600 classic:via-brand-500 classic:to-sky-400 teams:bg-brand-600">
              <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:14px_14px]" />
            </div>
            <div className="px-5 pb-5">
            {/* The avatar overlaps the cover; the name sits below it so it is never drawn on the banner. */}
            <div className="relative -mt-9 flex items-end justify-between gap-4">
              <Avatar name={c.name} size="xl" className="!ring-4" />
              <RecordMenu
                kind="customer"
                id={c.id}
                name={c.name}
                archived={!!c.archivedAt}
                canArchive={can("customers.update")}
                canDelete={can("customers.delete") && !bookings.length && !invoices.length && !payments.length && !galleries.length}
                onGone={(how) => how === "deleted" && navigate("/customers", { replace: true })}
                trigger={<Button size="sm" variant="ghost" aria-label="Archive or delete" icon={<IconDotsVertical size={16} />} />}
              />
            </div>
            <div className="mt-3 min-w-0">
              <h1 className="break-words text-xl font-bold leading-tight">{c.name}</h1>
              <p className="mt-0.5 text-[12.5px] text-ink-500">{c.type === "BUSINESS" ? "Business client" : "Individual"} · since {date(c.createdAt, "MMM yyyy")}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-1">{c.tags.split(",").filter(Boolean).map((t) => <Badge key={t} tone={t === "VIP" ? "amber" : "gray"}>{t}</Badge>)}</div>
            <div className="mt-4 flex gap-2">
              {c.phone && <a href={`tel:${c.phone}`} className="flex-1"><Button size="sm" className="w-full justify-center" icon={<IconPhone size={15} />}>Call</Button></a>}
              {digits && <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="flex-1"><Button size="sm" className="w-full justify-center" icon={<IconBrandWhatsapp size={15} />}>WhatsApp</Button></a>}
              {c.email && <a href={`mailto:${c.email}`}><Button size="icon" aria-label="Email"><IconMail size={16} /></Button></a>}
            </div>
            <dl className="mt-4 divide-y divide-ink-100 border-t border-ink-100">
              <KeyValue label="Phone">{c.phone ?? "—"}</KeyValue>
              <KeyValue label="Email"><span className="break-all">{c.email ?? "—"}</span></KeyValue>
              <KeyValue label="City"><span className="inline-flex items-center gap-1"><IconMapPin size={14} className="text-ink-400" />{c.city ?? "—"}</span></KeyValue>
              <KeyValue label="Home branch">{c.branch?.name ?? "—"}</KeyValue>
              <KeyValue label="Source">{c.source ? LEAD_SOURCE_LABEL[c.source as LeadSource] ?? c.source : "—"}</KeyValue>
            </dl>
            {c.notes && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{c.notes}</p>}
            </div>
          </div>

          {can("finance.read") && (
            <div className="grid grid-cols-2 gap-3">
              <div className="card p-4"><p className="text-xs text-ink-500">Lifetime value</p><p className="mt-1 font-display text-lg font-bold">{money(ltv)}</p></div>
              <div className="card p-4"><p className="text-xs text-ink-500">Balance due</p><p className={`mt-1 font-display text-lg font-bold ${due ? "text-rose-600" : ""}`}>{money(due)}</p></div>
            </div>
          )}
        </div>

        {/* 360° activity */}
        <div className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "bookings", label: "Bookings", count: bookings.length },
                { value: "leads", label: "Enquiries", count: leads.length },
                ...(can("finance.read") ? [{ value: "finance" as const, label: "Invoices & payments", count: invoices.length }] : []),
                { value: "galleries", label: "Galleries", count: galleries.length },
              ]}
            />
            </div>
            {can("bookings.create") && (
              <Link to={`/bookings/new?customerId=${c.id}`} className="shrink-0 max-md:hidden"><Button variant="primary" size="sm" icon={<IconCalendarPlus size={15} />}>New booking</Button></Link>
            )}
          </div>

          {tab === "bookings" && (
            <Card bodyClassName="p-0">
              {!bookings.length ? <EmptyState title="No bookings yet" /> : (
                <ul className="divide-y divide-ink-100">
                  {bookings.map((b) => (
                    <li key={b.id}>
                      <Link to={`/bookings/${b.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-ink-50/70 active:bg-ink-100 max-md:gap-3 max-md:px-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-ink-900 max-md:truncate">{b.title}</p>
                          <p className="text-xs text-ink-500 max-md:truncate">{b.number} · {date(b.events[0]?.startsAt)} · {b.events[0]?.venue} · {b.branch.name}</p>
                        </div>
                        {b.totalAmount != null && <span className="hidden text-sm font-medium tabular-nums sm:block">{money(b.totalAmount)}</span>}
                        <BookingStatusBadge status={b.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {tab === "leads" && (
            <Card bodyClassName="p-0">
              {!leads.length ? <EmptyState title="No enquiries" /> : (
                <ul className="divide-y divide-ink-100">
                  {leads.map((l) => (
                    <li key={l.id}>
                      <Link to={`/leads?lead=${l.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-ink-50/70 active:bg-ink-100 max-md:gap-3 max-md:px-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-ink-900">{l.eventType}</p>
                          <p className="text-xs text-ink-500">{date(l.createdAt)} · via {LEAD_SOURCE_LABEL[l.source as LeadSource]} · budget {money(l.budget)}</p>
                        </div>
                        <LeadStatusBadge status={l.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {tab === "finance" && (
            <div className="space-y-4">
              <Card title="Invoices" bodyClassName="p-0">
                {!invoices.length ? <EmptyState title="No invoices" /> : (
                  <ResponsiveTable
                    rows={invoices}
                    rowKey={(i) => i.id}
                    pageSize={10}
                    noun="invoices"
                    columns={[
                      { key: "number", header: "Invoice", cellClassName: "font-medium", cell: (i) => i.number },
                      { key: "due", header: "Due", cellClassName: "whitespace-nowrap text-ink-600", cell: (i) => date(i.dueDate) },
                      { key: "total", header: "Total", className: "text-right", cellClassName: "tabular-nums", cell: (i) => money(i.total) },
                      { key: "paid", header: "Paid", className: "text-right", cellClassName: "tabular-nums", cell: (i) => money(i.amountPaid) },
                      { key: "status", header: "Status", cell: (i) => <StatusBadge status={i.status} /> },
                    ]}
                    card={(i) => <MobileCard title={i.number} subtitle={`Due ${date(i.dueDate)} · paid ${money(i.amountPaid)}`} aside={<><p className="font-semibold tabular-nums text-ink-900">{money(i.total)}</p><div className="mt-1"><StatusBadge status={i.status} /></div></>} />}
                  />
                )}
              </Card>
              <Card title="Payments" bodyClassName="p-0">
                {!payments.length ? <EmptyState title="No payments" /> : (
                  <ul className="divide-y divide-ink-100">
                    {payments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between px-5 py-3 text-sm">
                        <span>{date(p.paidAt)} · <span className="text-ink-500">{p.method.replace("_", " ")} · {p.kind.toLowerCase()}</span></span>
                        <span className="font-medium text-emerald-600">+{money(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}

          {tab === "galleries" && (
            !galleries.length ? <div className="card"><EmptyState icon={<IconPhoto />} title="No galleries yet" /></div> : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {galleries.map((g) => (
                  <Link key={g.id} to={`/galleries/${g.id}`} className="card card-interactive group overflow-hidden">
                    <div className="aspect-[3/2] overflow-hidden bg-ink-100">{g.coverUrl && <img src={g.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />}</div>
                    <div className="flex items-center justify-between p-3">
                      <div className="min-w-0"><p className="truncate text-sm font-medium">{g.title}</p><p className="text-xs text-ink-500">{g._count.assets} photos</p></div>
                      <StatusBadge status={g.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
