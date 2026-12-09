import { useEffect, useState, type ChangeEvent } from "react";
import clsx from "clsx";
import { IconCamera, IconClock, IconPackage, IconPencil, IconPhoto, IconPlus, IconStarFilled } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { usePackages, useServices } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { money } from "@/lib/format";
import type { Package } from "@/lib/types";
import { Badge, Button, Card, Field, Input, MobileCard, Modal, PageHeader, ResponsiveTable, Select, Skeleton, Tabs, Textarea } from "@/components/ui";

const UNIT_LABEL: Record<string, string> = { FIXED: "fixed", HOURLY: "/ hour", PER_DAY: "/ day", PER_UNIT: "/ unit" };

export default function Catalog() {
  const can = useCan();
  const packages = usePackages();
  const services = useServices();
  const [tab, setTab] = useState<"packages" | "services">("packages");
  const [editing, setEditing] = useState<Package | "new" | null>(null);
  const [newService, setNewService] = useState(false);

  return (
    <div>
      <PageHeader
        icon={<IconPackage />}
        title="Packages & services"
        description="What you sell. Changing a price never affects bookings already made."
        actions={can("catalog.manage") && (tab === "packages" ? <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setEditing("new")}>New package</Button> : <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setNewService(true)}>New service</Button>)}
      />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "packages", label: "Packages", count: packages.data?.length }, { value: "services", label: "Services", count: services.data?.length }]} />

      <div className="mt-5">
        {tab === "packages" ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {packages.isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
            {packages.data?.map((p) => (
              <div key={p.id} className={clsx("card relative flex flex-col p-5", p.featured && "ring-2 ring-brand-500", !p.active && "opacity-60")}>
                {p.featured && <span className="absolute -top-2.5 left-5 flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-semibold text-white"><IconStarFilled size={11} /> Popular</span>}
                <div className="flex items-start justify-between">
                  <h3 className="text-lg font-bold">{p.name}</h3>
                  {can("catalog.manage") && <Button variant="ghost" size="icon" onClick={() => setEditing(p)} aria-label="Edit"><IconPencil size={16} /></Button>}
                </div>
                <p className="mt-1 font-display text-3xl font-bold text-ink-900">{money(p.price)}</p>
                <p className="text-xs text-ink-500">+ GST · {p.advancePercent}% advance to confirm</p>
                <p className="mt-3 text-sm text-ink-600">{p.description}</p>
                <ul className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <li className="rounded-lg bg-ink-50 py-2"><IconClock size={16} className="mx-auto mb-1 text-ink-400" />{p.hours} hrs</li>
                  <li className="rounded-lg bg-ink-50 py-2"><IconCamera size={16} className="mx-auto mb-1 text-ink-400" />{p.photographers} crew</li>
                  <li className="rounded-lg bg-ink-50 py-2"><IconPhoto size={16} className="mx-auto mb-1 text-ink-400" />{p.deliverables} photos</li>
                </ul>
                <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                  {p.items.map((it) => <li key={it.service.id} className="flex justify-between text-ink-700"><span>{it.service.name}</span><span className="text-ink-400">×{it.quantity}</span></li>)}
                </ul>
                <p className="mt-4 border-t border-ink-100 pt-3 text-xs text-ink-500">{p._count.bookings} bookings{!p.active && " · inactive"}</p>
              </div>
            ))}
          </div>
        ) : (
          <Card bodyClassName="p-0">
            <ResponsiveTable
              rows={services.data ?? []}
              rowKey={(s) => s.id}
              noun="items"
              columns={[
                { key: "name", header: "Service", cellClassName: "font-medium", cell: (s) => s.name },
                { key: "category", header: "Category", cell: (s) => <Badge>{s.category}</Badge> },
                { key: "price", header: "Base price", className: "text-right", cellClassName: "tabular-nums", cell: (s) => <>{money(s.basePrice)} <span className="text-xs text-ink-400">{UNIT_LABEL[s.unit]}</span></> },
                { key: "status", header: "Status", cell: (s) => (s.active ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>) },
              ]}
              card={(s) => (
                <MobileCard
                  title={s.name}
                  subtitle={<Badge>{s.category}</Badge>}
                  aside={<><p className="text-[14px] font-medium tabular-nums text-ink-900">{money(s.basePrice)}</p><p className="text-[12px] text-ink-400">{UNIT_LABEL[s.unit]}</p></>}
                  className={s.active ? undefined : "opacity-60"}
                />
              )}
            />
          </Card>
        )}
      </div>
      <PackageModal pkg={editing} onClose={() => setEditing(null)} />
      <ServiceModal open={newService} onClose={() => setNewService(false)} />
    </div>
  );
}

function PackageModal({ pkg, onClose }: { pkg: Package | "new" | null; onClose: () => void }) {
  const services = useServices();
  const existing = pkg && pkg !== "new" ? pkg : null;
  const [f, setF] = useState({ name: "", description: "", price: 0, hours: 6, photographers: 1, deliverables: 300, advancePercent: 30, featured: false, active: true });
  const [items, setItems] = useState<{ serviceId: string; quantity: number }[]>([]);
  useEffect(() => {
    if (existing) {
      setF({ name: existing.name, description: existing.description ?? "", price: existing.price, hours: existing.hours, photographers: existing.photographers, deliverables: existing.deliverables, advancePercent: existing.advancePercent, featured: existing.featured, active: existing.active });
      setItems(existing.items.map((i) => ({ serviceId: i.service.id, quantity: i.quantity })));
    } else if (pkg === "new") {
      setF({ name: "", description: "", price: 0, hours: 6, photographers: 1, deliverables: 300, advancePercent: 30, featured: false, active: true });
      setItems([]);
    }
  }, [pkg]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useAction(() => (existing ? api.patch(`/packages/${existing.id}`, { ...f, items }) : api.post("/packages", { ...f, items })), {
    success: existing ? "Package updated" : "Package created",
    invalidate: [["packages"]],
    onSuccess: onClose,
  });
  const num = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Number(e.target.value) });
  return (
    <Modal open={!!pkg} onClose={onClose} size="lg" title={existing ? `Edit ${existing.name}` : "New package"} description={existing ? "Existing bookings keep the price they were booked at." : undefined}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={f.name.length < 2} loading={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Name" className="sm:col-span-2"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Price (₹)"><Input type="number" value={f.price} onChange={num("price")} /></Field>
        <Field label="Description" className="sm:col-span-3"><Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Hours"><Input type="number" value={f.hours} onChange={num("hours")} /></Field>
        <Field label="Photographers"><Input type="number" value={f.photographers} onChange={num("photographers")} /></Field>
        <Field label="Edited photos"><Input type="number" value={f.deliverables} onChange={num("deliverables")} /></Field>
        <Field label="Advance %"><Input type="number" min={0} max={100} value={f.advancePercent} onChange={num("advancePercent")} /></Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} /> Featured</label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active</label>
        <div className="sm:col-span-3">
          <p className="label">Included services</p>
          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={i} className="flex gap-2">
                <Select value={it.serviceId} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, serviceId: e.target.value } : x)))}>
                  {services.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
                <Input type="number" min={1} className="w-20" value={it.quantity} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} />
                <Button variant="ghost" onClick={() => setItems(items.filter((_, j) => j !== i))}>Remove</Button>
              </div>
            ))}
            <Button size="sm" icon={<IconPlus size={14} />} disabled={!services.data?.length} onClick={() => setItems([...items, { serviceId: services.data![0].id, quantity: 1 }])}>Add service</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function ServiceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ name: "", category: "Photography", basePrice: 0, unit: "FIXED" });
  const save = useAction(() => api.post("/services", f), { success: "Service added", invalidate: [["services"]], onSuccess: onClose });
  return (
    <Modal open={open} onClose={onClose} title="New service" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={f.name.length < 2} loading={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2"><Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Category"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{["Photography", "Video", "Prints", "Commercial", "Other"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Pricing unit"><Select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>{Object.keys(UNIT_LABEL).map((u) => <option key={u} value={u}>{u.replace("_", " ").toLowerCase()}</option>)}</Select></Field>
        <Field label="Base price (₹)"><Input type="number" value={f.basePrice} onChange={(e) => setF({ ...f, basePrice: Number(e.target.value) })} /></Field>
      </div>
    </Modal>
  );
}
