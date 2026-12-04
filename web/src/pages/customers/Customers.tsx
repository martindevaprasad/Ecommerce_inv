import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { IconPlus, IconUsers } from "@tabler/icons-react";
import { LEAD_SOURCES, LEAD_SOURCE_LABEL, type LeadSource } from "@shared/domain";
import { api, type Page } from "@/lib/api";
import { useAction, useBranch, useDebounced, useParam } from "@/lib/hooks";
import { useCan, useOrg } from "@/lib/session";
import { date, money } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { Avatar, Badge, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, SearchInput, Segmented, Select, SkeletonRows, Textarea } from "@/components/ui";

export default function Customers() {
  const branchId = useBranch();
  const can = useCan();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"" | "INDIVIDUAL" | "BUSINESS">("");
  const [isNew, setNew] = useParam("new");
  const q = useDebounced(search, 250);

  const list = useInfiniteQuery({
    queryKey: ["customers", branchId, q, type],
    queryFn: ({ pageParam }) => api.get<Page<Customer>>("/customers", { branchId, q, type, cursor: pageParam, limit: 30 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.pagination.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  const total = list.data?.pages[0]?.total;

  return (
    <div>
      <PageHeader
        icon={<IconUsers />}
        title="Customers"
        description={total != null ? `${total.toLocaleString("en-IN")} customers across your branches` : "Everyone you've worked with"}
        actions={can("customers.create") && <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setNew("1")}>New customer</Button>}
      />
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-3">
          <Segmented value={type} onChange={setType} options={[{ value: "", label: "All" }, { value: "INDIVIDUAL", label: "Individuals" }, { value: "BUSINESS", label: "Businesses" }]} />
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or phone…" className="w-full sm:ml-auto sm:w-80" />
        </div>
        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isLoading ? (
          <SkeletonRows rows={10} />
        ) : !rows.length ? (
          <EmptyState icon={<IconUsers />} title="No customers found" description={q ? "Try a different search." : "Customers are created when you add them or convert a lead."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr>
                  <th className="table-head">Customer</th>
                  <th className="table-head">Contact</th>
                  <th className="table-head">Branch</th>
                  <th className="table-head">Source</th>
                  <th className="table-head text-right">Bookings</th>
                  <th className="table-head text-right">Lifetime value</th>
                  <th className="table-head text-right">Balance due</th>
                  <th className="table-head">Since</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/customers/${c.id}`)} className="cursor-pointer hover:bg-ink-50">
                    <td className="table-cell">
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
                    </td>
                    <td className="table-cell">
                      <p className="text-ink-700">{c.phone}</p>
                      <p className="text-xs text-ink-500">{c.email}</p>
                    </td>
                    <td className="table-cell text-ink-600">{c.branch?.code ?? "—"}</td>
                    <td className="table-cell text-ink-600">{c.source ? LEAD_SOURCE_LABEL[c.source as LeadSource] ?? c.source : "—"}</td>
                    <td className="table-cell text-right tabular-nums">{c._count?.bookings ?? 0}</td>
                    <td className="table-cell text-right font-medium tabular-nums">{money(c.lifetimeValue)}</td>
                    <td className="table-cell text-right tabular-nums">{c.outstanding ? <span className="font-medium text-rose-600">{money(c.outstanding)}</span> : <span className="text-ink-400">—</span>}</td>
                    <td className="table-cell text-ink-500">{date(c.createdAt, "MMM yyyy")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!!rows.length && (
          <div className="flex items-center justify-between border-t border-ink-100 bg-ink-50/50 px-4 py-2.5 text-[12.5px] text-ink-500">
            <span>Showing <strong className="text-ink-800">{rows.length}</strong> of {total ?? rows.length} customers</span>
            {list.hasNextPage && <Button size="sm" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Load more</Button>}
          </div>
        )}
      </div>
      <NewCustomerModal open={isNew === "1"} onClose={() => setNew(null)} />
    </div>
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
