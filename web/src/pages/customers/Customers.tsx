import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { IconArchive, IconPlus, IconUsers } from "@tabler/icons-react";
import { LEAD_SOURCES, LEAD_SOURCE_LABEL, type LeadSource } from "@shared/domain";
import { api, type Page } from "@/lib/api";
import { useAction, useBranch, useDebounced, useParam } from "@/lib/hooks";
import { useCan, useOrg } from "@/lib/session";
import { date, money } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { Avatar, Badge, Button, EmptyState, ErrorState, Field, Input, LoadMoreFooter, MobileCard, Modal, PageHeader, PullToRefresh, ResponsiveTable, SearchInput, Segmented, Select, SkeletonRows, Textarea } from "@/components/ui";

export default function Customers() {
  const branchId = useBranch();
  const can = useCan();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"" | "INDIVIDUAL" | "BUSINESS">("");
  const [isNew, setNew] = useParam("new");
  const [archived, setArchived] = useParam("archived");
  const q = useDebounced(search, 250);

  const list = useInfiniteQuery({
    queryKey: ["customers", branchId, q, type, archived],
    queryFn: ({ pageParam }) => api.get<Page<Customer>>("/customers", { branchId, q, type, archived: archived ? 1 : undefined, cursor: pageParam, limit: 30 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.pagination.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  const total = list.data?.pages[0]?.total;

  return (
    <PullToRefresh onRefresh={() => list.refetch()}>
      <PageHeader
        icon={<IconUsers />}
        title="Customers"
        description={total != null ? `${total.toLocaleString("en-IN")} customers across your branches` : "Everyone you've worked with"}
        actions={can("customers.create") && <Button variant="primary" className="max-md:hidden" icon={<IconPlus size={16} />} onClick={() => setNew("1")}>New customer</Button>}
      />
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-3">
          <Segmented value={type} onChange={setType} options={[{ value: "", label: "All" }, { value: "INDIVIDUAL", label: "Individuals" }, { value: "BUSINESS", label: "Businesses" }]} />
          <Button variant={archived ? "subtle" : "ghost"} aria-pressed={!!archived} className="" icon={<IconArchive size={15} />} onClick={() => setArchived(archived ? null : "1")}>Archived</Button>
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or phone…" className="w-full sm:ml-auto sm:w-80" />
        </div>
        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isLoading ? (
          <SkeletonRows rows={10} />
        ) : !rows.length ? (
          <EmptyState icon={<IconUsers />} title="No customers found" description={q ? "Try a different search." : "Customers are created when you add them or convert a lead."} />
        ) : (
          <ResponsiveTable
            rows={rows}
            rowKey={(c) => c.id}
            onRowClick={(c) => navigate(`/customers/${c.id}`)}
            rowClassName="cursor-pointer hover:bg-ink-50"
            minWidth="xl:min-w-[820px]"
            columns={[
              {
                key: "customer",
                header: "Customer",
                cell: (c) => (
                  <div className="flex items-center gap-3">
                    <Avatar name={c.name} size="sm" />
                    <div>
                      <p className="font-medium text-ink-900">{c.name}</p>
                      <div className="mt-0.5 flex gap-1">
                        {c.type === "BUSINESS" && <Badge tone="cyan">Business</Badge>}
                        {c.tags.split(",").filter(Boolean).map((t) => <Badge key={t} tone={t === "VIP" ? "amber" : "gray"}>{t}</Badge>)}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                key: "contact",
                header: "Contact",
                cell: (c) => (
                  <>
                    <p className="text-ink-700">{c.phone}</p>
                    <p className="text-xs text-ink-500">{c.email}</p>
                  </>
                ),
              },
              { key: "branch", header: "Branch", priority: 3, cellClassName: "text-ink-600", cell: (c) => c.branch?.code ?? "—" },
              { key: "source", header: "Source", priority: 3, cellClassName: "text-ink-600", cell: (c) => (c.source ? LEAD_SOURCE_LABEL[c.source as LeadSource] ?? c.source : "—") },
              { key: "bookings", header: "Bookings", priority: 3, className: "text-right", cellClassName: "tabular-nums", cell: (c) => c._count?.bookings ?? 0 },
              { key: "ltv", header: "Lifetime value", className: "text-right", cellClassName: "font-medium tabular-nums", cell: (c) => money(c.lifetimeValue) },
              { key: "due", header: "Balance due", className: "text-right", cellClassName: "tabular-nums", cell: (c) => (c.outstanding ? <span className="font-medium text-rose-600">{money(c.outstanding)}</span> : <span className="text-ink-400">—</span>) },
              { key: "since", header: "Since", priority: 3, cellClassName: "text-ink-500", cell: (c) => date(c.createdAt, "MMM yyyy") },
            ]}
            card={(c) => (
              <MobileCard
                leading={<Avatar name={c.name} size="md" />}
                title={c.name}
                subtitle={c.phone ?? c.email ?? (c.branch?.code ? `Branch ${c.branch.code}` : undefined)}
                aside={
                  <>
                    <p className="text-[14px] font-medium tabular-nums text-ink-900">{money(c.lifetimeValue)}</p>
                    {!!c.outstanding && <p className="text-[12px] font-medium tabular-nums text-rose-600">{money(c.outstanding)} due</p>}
                  </>
                }
              >
                {(c.type === "BUSINESS" || c.tags) && (
                  <div className="flex flex-wrap gap-1">
                    {c.type === "BUSINESS" && <Badge tone="cyan">Business</Badge>}
                    {c.tags.split(",").filter(Boolean).map((t) => <Badge key={t} tone={t === "VIP" ? "amber" : "gray"}>{t}</Badge>)}
                  </div>
                )}
              </MobileCard>
            )}
          />
        )}
        {!!rows.length && (
          <LoadMoreFooter shown={rows.length} total={total} noun="customers" hasNext={list.hasNextPage} loading={list.isFetchingNextPage} onLoadMore={() => list.fetchNextPage()} />
        )}
      </div>
      <NewCustomerModal open={isNew === "1"} onClose={() => setNew(null)} />
    </PullToRefresh>
  );
}

const schema = z.object({
  name: z.string().min(2, "Enter a name"),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").or(z.literal("")),
  city: z.string().optional(),
  type: z.enum(["INDIVIDUAL", "BUSINESS"]),
  source: z.string().optional(),
  branchId: z.string().optional(),
  tags: z.string().optional(),
  notes: z.string().optional(),
});
type Form = z.infer<typeof schema>;

function NewCustomerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { branches } = useOrg();
  const branchId = useBranch();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { type: "INDIVIDUAL", email: "", branchId: branchId ?? branches[0]?.id } });
  const create = useAction(
    (v: Form) => api.post<{ data: Customer }>("/customers", { ...v, tags: v.tags?.split(",").map((t) => t.trim()).filter(Boolean) ?? [] }),
    { success: "Customer added", invalidate: [["customers"]], onSuccess: (r) => (reset(), onClose(), navigate(`/customers/${r.data.id}`)) },
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New customer"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v))}>Create</Button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" required error={errors.name?.message} className="sm:col-span-2"><Input autoFocus {...register("name")} /></Field>
        <Field label="Phone"><Input type="tel" {...register("phone")} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" {...register("email")} /></Field>
        <Field label="Type"><Select {...register("type")}><option value="INDIVIDUAL">Individual</option><option value="BUSINESS">Business</option></Select></Field>
        <Field label="City"><Input autoComplete="address-level2" {...register("city")} /></Field>
        <Field label="Home branch"><Select {...register("branchId")}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Source"><Select {...register("source")}><option value="">—</option>{LEAD_SOURCES.map((s) => <option key={s} value={s}>{LEAD_SOURCE_LABEL[s]}</option>)}</Select></Field>
        <Field label="Tags" hint="Comma separated, e.g. VIP, Repeat" className="sm:col-span-2"><Input {...register("tags")} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea rows={2} {...register("notes")} /></Field>
      </div>
    </Modal>
  );
}
