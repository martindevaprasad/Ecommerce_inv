import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { IconFileText, IconPlus } from "@tabler/icons-react";
import type { QuoteSection, TermsSection } from "@shared/domain";
import { api } from "@/lib/api";
import { useDebounced, usePageMeta } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { date, money } from "@/lib/format";
import { themeOf } from "@/documents/themes";
import { Button, EmptyState, ErrorState, MobileCard, PageHeader, ResponsiveTable, SearchInput, Segmented, SkeletonRows, StatusBadge } from "@/components/ui";

export interface Quotation {
  id: string;
  number: string;
  status: string;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  title: string;
  heading: string | null;
  theme: string;
  sections: QuoteSection[];
  terms: TermsSection[] | null;
  showTerms: boolean;
  notes: string | null;
  discount: number;
  total: number;
  issueDate: string;
  validUntil: string;
  sentAt: string | null;
  archivedAt: string | null;
  leadId: string | null;
  customerId: string | null;
  branchId: string | null;
  lead: { id: string; name: string; status: string } | null;
  customer: { id: string; name: string } | null;
  booking: { id: string; number: string } | null;
}

/** Small colour chip standing in for the quotation's design. */
export function ThemeDot({ theme }: { theme: string }) {
  const t = themeOf(theme);
  return <span title={t.name} className="inline-block h-4 w-4 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: `linear-gradient(135deg, ${t.page} 50%, ${t.panel.color} 50%)` }} />;
}

export default function Quotations() {
  const can = useCan();
  const nav = useNavigate();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 250);
  const archived = status === "ARCHIVED";
  const list = useQuery({
    queryKey: ["quotations", status, q],
    queryFn: () => api.get<{ data: Quotation[] }>("/quotations", { q, ...(archived ? { archived: 1 } : { status }) }).then((r) => r.data),
  });
  const canManage = can("quotations.manage");
  usePageMeta({ fab: canManage ? { label: "New quotation", onClick: () => nav("/quotations/new") } : null });
  const rows = list.data ?? [];
  const what = (r: Quotation) => r.sections.map((s) => s.title).join(" + ") || "—";

  return (
    <div>
      <PageHeader
        icon={<IconFileText />}
        title="Quotations"
        description="Designed quotes you can download as a PDF or send to the client."
        actions={canManage && <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => nav("/quotations/new")}>New quotation</Button>}
      />
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-3">
          <Segmented
            value={status}
            onChange={setStatus}
            options={[{ value: "", label: "All" }, { value: "DRAFT", label: "Draft" }, { value: "SENT", label: "Sent" }, { value: "ACCEPTED", label: "Accepted" }, { value: "REJECTED,EXPIRED", label: "Closed" }, { value: "ARCHIVED", label: "Archived" }]}
            className="max-sm:w-full max-sm:overflow-x-auto"
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Quote # or client" className="w-full sm:ml-auto sm:w-64" />
        </div>
        {list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.isLoading ? <SkeletonRows rows={8} /> : !rows.length ? (
          <EmptyState
            icon={<IconFileText />}
            title={archived ? "Nothing archived" : "No quotations yet"}
            description={archived ? undefined : "Build a quote, pick a design and send it as a PDF."}
            action={canManage && !archived ? <Button variant="primary" onClick={() => nav("/quotations/new")}>New quotation</Button> : undefined}
          />
        ) : (
          <ResponsiveTable
            rows={rows}
            rowKey={(r) => r.id}
            noun="quotations"
            onRowClick={(r) => nav(`/quotations/${r.id}`)}
            tableClassName="w-full text-[13px]"
            columns={[
              {
                key: "quote", header: "Quotation",
                cell: (r) => (
                  <div className="flex items-center gap-2.5">
                    <ThemeDot theme={r.theme} />
                    <div className="min-w-0">
                      <Link to={`/quotations/${r.id}`} className="font-medium text-ink-900 hover:text-brand-700" onClick={(e) => e.stopPropagation()}>{r.number}</Link>
                      <p className="mt-0.5 max-w-[260px] truncate text-[11.5px] text-ink-400">{what(r)}</p>
                    </div>
                  </div>
                ),
              },
              { key: "client", header: "Client", cell: (r) => <span className="font-medium text-ink-800">{r.clientName}</span> },
              { key: "issued", header: "Issued", priority: 3, cellClassName: "text-ink-600", cell: (r) => date(r.issueDate) },
              { key: "valid", header: "Valid until", priority: 3, cellClassName: "text-ink-600", cell: (r) => date(r.validUntil) },
              { key: "total", header: "Total", className: "text-right", cellClassName: "font-medium tabular-nums", cell: (r) => money(r.total) },
              { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
            ]}
            card={(r) => (
              <MobileCard to={`/quotations/${r.id}`} leading={<ThemeDot theme={r.theme} />} title={r.clientName} subtitle={`${r.number} · ${what(r)}`} aside={<StatusBadge status={r.status} />} chevron>
                <p className="text-[13px] text-ink-500"><span className="font-semibold tabular-nums text-ink-900">{money(r.total)}</span> · valid until {date(r.validUntil)}</p>
              </MobileCard>
            )}
          />
        )}
      </div>
    </div>
  );
}
