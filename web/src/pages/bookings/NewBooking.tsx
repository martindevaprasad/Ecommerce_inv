import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import clsx from "clsx";
import { IconArrowLeft, IconCheck, IconPlus, IconSearch, IconTrash, IconX } from "@tabler/icons-react";
import { ASSIGNMENT_ROLES, ASSIGNMENT_ROLE_LABEL, EVENT_TYPES } from "@shared/domain";
import { api, type Page } from "@/lib/api";
import { useAction, useBranch, useDebounced, usePageMeta } from "@/lib/hooks";
import { useMembers, usePackages } from "@/lib/queries";
import { useCan, useOrg } from "@/lib/session";
import { money } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { Avatar, Button, Card, Field, Input, KeyValue, MobileOnly, PageHeader, Select, StickyActionBar, Textarea } from "@/components/ui";

const schema = z.object({
  customerId: z.string().min(1, "Choose a customer"),
  branchId: z.string().min(1),
  packageId: z.string().optional(),
  title: z.string().min(2, "Give the booking a title"),
  eventType: z.string(),
  status: z.enum(["TENTATIVE", "CONFIRMED"]),
  discount: z.coerce.number().min(0),
  addOns: z.coerce.number().min(0),
  notes: z.string().optional(),
  events: z
    .array(z.object({ name: z.string().min(1, "Name"), day: z.string().min(1, "Date"), start: z.string(), end: z.string(), venue: z.string().optional() }))
    .min(1),
  team: z.array(z.object({ membershipId: z.string(), role: z.enum(ASSIGNMENT_ROLES) })),
  resourceIds: z.array(z.string()),
});
type Form = z.infer<typeof schema>;

export default function NewBooking() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const can = useCan();
  const { branches } = useOrg();
  const currentBranch = useBranch();
  const packages = usePackages();
  const members = useMembers();
  const [customer, setCustomer] = useState<Customer | null>(null);

  const { register, control, handleSubmit, watch, setValue, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerId: params.get("customerId") ?? "",
      branchId: currentBranch ?? branches[0]?.id,
      eventType: "Wedding",
      status: "TENTATIVE",
      discount: 0,
      addOns: 0,
      events: [{ name: "Wedding", day: "", start: "09:00", end: "17:00", venue: "" }],
      team: [],
      resourceIds: [],
    },
  });
  const events = useFieldArray({ control, name: "events" });
  const team = useFieldArray({ control, name: "team" });
  const v = watch();

  // Prefill when arriving from a customer profile.
  const pre = useQuery({
    queryKey: ["customer", params.get("customerId")],
    queryFn: () => api.get<{ data: { customer: Customer } }>(`/customers/${params.get("customerId")}`).then((r) => r.data.customer),
    enabled: !!params.get("customerId"),
  });
  useEffect(() => {
    if (pre.data) setCustomer(pre.data);
  }, [pre.data]);

  const resources = useQuery({
    queryKey: ["resources", v.branchId],
    queryFn: () => api.get<{ data: { id: string; name: string; type: string }[] }>("/resources", { branchId: v.branchId }).then((r) => r.data),
    enabled: !!v.branchId,
  });

  const pkg = packages.data?.find((p) => p.id === v.packageId);
  const price = useMemo(() => {
    const base = pkg?.price ?? 0;
    const sub = Math.max(0, base + (Number(v.addOns) || 0) - (Number(v.discount) || 0));
    const tax = Math.round(sub * 0.18);
    return { base, sub, tax, total: sub + tax, advance: Math.round(((sub + tax) * (pkg?.advancePercent ?? 30)) / 100) };
  }, [pkg, v.addOns, v.discount]);

  const create = useAction(
    (f: Form) =>
      api.post<{ data: { id: string; number: string } }>("/bookings", {
        ...f,
        packageId: f.packageId || null,
        events: f.events.map((e) => ({ name: e.name, venue: e.venue, startsAt: new Date(`${e.day}T${e.start}`).toISOString(), endsAt: new Date(`${e.day}T${e.end}`).toISOString() })),
      }),
    { success: (r) => `Booking ${r.data.number} created`, invalidate: [["bookings"], ["dash"], ["calendar"]], onSuccess: (r) => navigate(`/bookings/${r.data.id}`) },
  );

  usePageMeta({ hideTabBar: true, fab: null });

  return (
    <form onSubmit={handleSubmit((f) => create.mutate(f))}>
      <Link to="/bookings" className="mb-4 hidden items-center gap-1 text-sm text-ink-500 hover:text-ink-800 xl:inline-flex"><IconArrowLeft size={16} /> Bookings</Link>
      <PageHeader title="New booking" description="Reserve dates, team and studio in one step. Conflicts are checked when you save." />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card title="Customer">
            {customer ? (
              <div className="flex items-center gap-3 rounded-lg border border-ink-200 p-3">
                <Avatar name={customer.name} />
                <div className="flex-1">
                  <p className="font-medium">{customer.name}</p>
                  <p className="text-xs text-ink-500">{customer.phone ?? customer.email}</p>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => (setCustomer(null), setValue("customerId", ""))} aria-label="Change customer"><IconX size={16} /></Button>
              </div>
            ) : (
              <CustomerPicker
                error={errors.customerId?.message}
                onPick={(c) => {
                  setCustomer(c);
                  setValue("customerId", c.id, { shouldValidate: true });
                  if (!v.title) setValue("title", `${c.name.split(" ")[0]}'s ${v.eventType}`);
                }}
              />
            )}
          </Card>

          <Card title="Package" description="Pricing is frozen into the booking when saved">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {packages.data?.filter((p) => p.active).map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => setValue("packageId", v.packageId === p.id ? "" : p.id)}
                  className={clsx("relative rounded-xl border p-3.5 text-left transition", v.packageId === p.id ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-ink-200 hover:border-ink-300")}
                >
                  {v.packageId === p.id && <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white"><IconCheck size={12} /></span>}
                  <p className="font-semibold text-ink-900">{p.name}</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-brand-700">{money(p.price)}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-ink-500">{p.description}</p>
                </button>
              ))}
            </div>
          </Card>

          <Card title="Booking details">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Title" required error={errors.title?.message} className="sm:col-span-2"><Input {...register("title")} placeholder="e.g. Ananya & Rohan's Wedding" /></Field>
              <Field label="Event type"><Select {...register("eventType")}>{EVENT_TYPES.map((e) => <option key={e}>{e}</option>)}</Select></Field>
              <Field label="Branch"><Select {...register("branchId")}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
            </div>
          </Card>

          <Card
            title="Events"
            description="Add each day or function separately — e.g. Mehendi, Muhurtham, Reception"
            action={<Button type="button" size="sm" icon={<IconPlus size={15} />} onClick={() => events.append({ name: "", day: events.fields.at(-1) ? v.events.at(-1)!.day : "", start: "09:00", end: "17:00", venue: "" })}>Add event</Button>}
          >
            <div className="space-y-3">
              {events.fields.map((f, i) => (
                <div key={f.id} className="grid grid-cols-2 gap-3 rounded-lg border border-ink-200 p-3 sm:grid-cols-12">
                  <Field label="Name" className="col-span-2 sm:col-span-3" error={errors.events?.[i]?.name?.message}><Input {...register(`events.${i}.name`)} /></Field>
                  <Field label="Date" className="col-span-2 sm:col-span-3" error={errors.events?.[i]?.day?.message}><Input type="date" {...register(`events.${i}.day`)} /></Field>
                  <Field label="From" className="sm:col-span-2"><Input type="time" {...register(`events.${i}.start`)} /></Field>
                  <Field label="To" className="sm:col-span-2"><Input type="time" {...register(`events.${i}.end`)} /></Field>
                  <div className="flex items-end max-sm:order-last max-sm:col-span-2 max-sm:justify-end sm:col-span-2">
                    <Button type="button" variant="ghost" size="icon" disabled={events.fields.length === 1} onClick={() => events.remove(i)} aria-label="Remove event"><IconTrash size={16} /></Button>
                  </div>
                  <Field label="Venue" className="col-span-2 sm:col-span-12"><Input {...register(`events.${i}.venue`)} placeholder="Venue name & area" /></Field>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Team & resources">
            <div className="space-y-2">
              {team.fields.map((f, i) => {
                const m = members.data?.find((x) => x.id === v.team[i]?.membershipId);
                return (
                  <div key={f.id} className="flex items-center gap-3 rounded-lg border border-ink-200 p-2.5">
                    {m && <Avatar name={m.user.name} size="sm" />}
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{m?.user.name}</span>
                    <Select className="h-8 w-48 py-1 text-xs max-md:h-10 max-md:w-36" aria-label="Role" {...register(`team.${i}.role`)}>{ASSIGNMENT_ROLES.map((r) => <option key={r} value={r}>{ASSIGNMENT_ROLE_LABEL[r]}</option>)}</Select>
                    <Button type="button" variant="ghost" size="icon" onClick={() => team.remove(i)} aria-label="Remove"><IconX size={16} /></Button>
                  </div>
                );
              })}
              <Select
                value=""
                onChange={(e) => e.target.value && team.append({ membershipId: e.target.value, role: team.fields.length ? "PHOTOGRAPHER" : "LEAD_PHOTOGRAPHER" })}
              >
                <option value="">+ Add team member…</option>
                {members.data?.filter((m) => m.status === "ACTIVE" && !v.team.some((t) => t.membershipId === m.id)).map((m) => (
                  <option key={m.id} value={m.id}>{m.user.name} — {m.title ?? m.role}</option>
                ))}
              </Select>
            </div>
            {!!resources.data?.length && (
              <div className="mt-5">
                <p className="label">Reserve studio / equipment</p>
                <div className="flex flex-wrap gap-2">
                  {resources.data.map((r) => {
                    const on = v.resourceIds.includes(r.id);
                    return (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => setValue("resourceIds", on ? v.resourceIds.filter((x) => x !== r.id) : [...v.resourceIds, r.id])}
                        className={clsx("rounded-lg border px-3 py-1.5 text-sm transition active:scale-[0.97] max-md:min-h-[40px]", on ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-ink-200 text-ink-600 hover:border-ink-300")}
                      >
                        {on && <IconCheck size={13} className="mr-1 inline" />}
                        {r.name} <span className="text-xs text-ink-400">{r.type.toLowerCase()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>

          <Card title="Notes"><Textarea rows={3} {...register("notes")} placeholder="Shoot brief, family requests, venue restrictions…" /></Card>
        </div>

        {/* Summary */}
        <div>
          <div className="sticky classic:top-20 teams:top-[108px] space-y-4">
            <Card title="Summary">
              <dl className="divide-y divide-ink-100">
                <KeyValue label={pkg ? pkg.name : "No package"}>{money(price.base)}</KeyValue>
                <div className="grid grid-cols-2 gap-3 py-3">
                  <Field label="Add-ons (₹)"><Input type="number" min={0} step={500} {...register("addOns")} /></Field>
                  <Field label="Discount (₹)"><Input type="number" min={0} step={500} {...register("discount")} /></Field>
                </div>
                <KeyValue label="Subtotal">{money(price.sub)}</KeyValue>
                <KeyValue label="GST 18%">{money(price.tax)}</KeyValue>
                <KeyValue label="Total"><span className="font-display text-lg">{money(price.total)}</span></KeyValue>
                <KeyValue label={`Advance (${pkg?.advancePercent ?? 30}%)`}>{money(price.advance)}</KeyValue>
              </dl>
            </Card>
            <Card>
              <p className="label">Status</p>
              <div className="grid grid-cols-2 gap-2">
                {(["TENTATIVE", "CONFIRMED"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={s === "CONFIRMED" && !can("bookings.update")}
                    onClick={() => setValue("status", s)}
                    className={clsx("rounded-lg border p-2.5 text-left text-sm disabled:opacity-40", v.status === s ? "border-brand-500 bg-brand-50" : "border-ink-200")}
                  >
                    <span className="font-medium">{s === "TENTATIVE" ? "Tentative hold" : "Confirmed"}</span>
                    <span className="block text-xs text-ink-500">{s === "TENTATIVE" ? "Awaiting advance" : "Advance received"}</span>
                  </button>
                ))}
              </div>
              <Button type="submit" variant="primary" size="lg" className="mt-4 w-full justify-center max-md:hidden" loading={create.isPending}>
                Create booking
              </Button>
            </Card>
          </div>
        </div>
      </div>
      {/* Phones: total + submit pinned to the bottom (tab bar hidden). */}
      <MobileOnly>
        <StickyActionBar>
          <div className="flex flex-col">
            <span className="text-[12px] text-ink-500">Total</span>
            <span className="font-display text-[17px] font-semibold tabular-nums text-ink-900">{money(price.total)}</span>
          </div>
          <Button type="submit" variant="primary" className="justify-center" loading={create.isPending}>Create booking</Button>
        </StickyActionBar>
      </MobileOnly>
    </form>
  );
}

function CustomerPicker({ onPick, error }: { onPick: (c: Customer) => void; error?: string }) {
  const [q, setQ] = useState("");
  const term = useDebounced(q, 200);
  const res = useQuery({
    queryKey: ["customers", "picker", term],
    queryFn: () => api.get<Page<Customer>>("/customers", { q: term, limit: 8 }).then((r) => r.data),
    enabled: term.length >= 2,
  });
  return (
    <div>
      <div className="relative">
        <IconSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, phone or email…" invalid={!!error} />
      </div>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      {!!res.data?.length && (
        <ul className="mt-2 divide-y divide-ink-100 rounded-lg border border-ink-200">
          {res.data.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onPick(c)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-ink-50">
                <Avatar name={c.name} size="sm" />
                <span className="flex-1 text-sm font-medium">{c.name}</span>
                <span className="text-xs text-ink-500">{c.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {term.length >= 2 && res.data?.length === 0 && (
        <p className="mt-2 text-sm text-ink-500">No match. <Link to="/customers?new=1" className="font-medium text-brand-600 hover:underline">Create a customer</Link></p>
      )}
    </div>
  );
}
