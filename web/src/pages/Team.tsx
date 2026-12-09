import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconBuildingStore, IconMapPin, IconPhone, IconPlus, IconUserPlus, IconUsersGroup } from "@tabler/icons-react";
import { ROLES, ROLE_LABEL, type Role } from "@shared/permissions";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { useMembers } from "@/lib/queries";
import { useCan, useOrg } from "@/lib/session";
import type { Member } from "@/lib/types";
import { Avatar, Badge, Button, Card, Field, Input, MobileCard, Modal, PageHeader, ResponsiveTable, Select, SkeletonRows, StatusBadge, Tabs } from "@/components/ui";

interface BranchRow {
  id: string;
  name: string;
  code: string;
  city: string;
  state: string | null;
  address: string | null;
  phone: string | null;
  isPrimary: boolean;
  _count: { bookings: number; customers: number; memberships: number; resources: number };
}

export default function Team() {
  const can = useCan();
  const [tab, setTab] = useState<"people" | "branches">("people");
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [newBranch, setNewBranch] = useState(false);
  const members = useMembers();
  const branches = useQuery({ queryKey: ["branches"], queryFn: () => api.get<{ data: BranchRow[] }>("/branches").then((r) => r.data) });

  return (
    <div>
      <PageHeader
        icon={<IconUsersGroup />}
        title="Team & branches"
        description="People, roles and locations in this organization"
        actions={
          tab === "people"
            ? can("users.invite") && <Button variant="primary" icon={<IconUserPlus size={16} />} onClick={() => setInviting(true)}>Invite member</Button>
            : can("branches.manage") && <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setNewBranch(true)}>Add branch</Button>
        }
      />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "people", label: "People", count: members.data?.length }, { value: "branches", label: "Branches", count: branches.data?.length }]} />

      <div className="mt-5">
        {tab === "people" ? (
          <Card bodyClassName="p-0">
            {members.isLoading ? <SkeletonRows rows={8} /> : (
              <ResponsiveTable
                rows={members.data ?? []}
                rowKey={(m) => m.id}
                noun="people"
                onRowClick={can("users.manage") ? setEditing : undefined}
                rowClassName={can("users.manage") ? "cursor-pointer hover:bg-ink-50/70" : ""}
                minWidth="xl:min-w-[720px]"
                columns={[
                  {
                    key: "member",
                    header: "Member",
                    cell: (m) => (
                      <div className="flex items-center gap-3">
                        <Avatar name={m.user.name} />
                        <div>
                          <p className="font-medium text-ink-900">{m.user.name}</p>
                          <p className="text-xs text-ink-500">{m.title ?? m.user.email}</p>
                        </div>
                      </div>
                    ),
                  },
                  { key: "role", header: "Role", cell: (m) => <Badge tone={m.role === "OWNER" ? "brand" : "gray"}>{ROLE_LABEL[m.role as Role] ?? m.role}</Badge> },
                  { key: "access", header: "Branch access", cell: (m) => (m.branchScope === "ALL" ? <span className="text-ink-600">All branches</span> : <div className="flex gap-1">{m.branches.map((b) => <Badge key={b.branch.id}>{b.branch.code}</Badge>)}</div>) },
                  { key: "bookings", header: "Bookings", priority: 3, className: "text-right", cellClassName: "tabular-nums", cell: (m) => m._count.assignments },
                  { key: "tasks", header: "Open tasks", priority: 3, className: "text-right", cellClassName: "tabular-nums", cell: (m) => m._count.tasks },
                  { key: "status", header: "Status", cell: (m) => <StatusBadge status={m.status} /> },
                ]}
                card={(m) => (
                  <MobileCard
                    leading={<Avatar name={m.user.name} />}
                    title={m.user.name}
                    subtitle={m.title ?? m.user.email}
                    aside={<Badge tone={m.role === "OWNER" ? "brand" : "gray"}>{ROLE_LABEL[m.role as Role] ?? m.role}</Badge>}
                    chevron={can("users.manage")}
                  >
                    <div className="flex items-center gap-2 text-[12.5px] text-ink-500">
                      {m.branchScope === "ALL" ? "All branches" : m.branches.map((b) => <Badge key={b.branch.id}>{b.branch.code}</Badge>)}
                      <span className="ml-auto">{m._count.assignments} bookings · {m._count.tasks} tasks</span>
                    </div>
                  </MobileCard>
                )}
              />
            )}
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {branches.data?.map((b) => (
              <div key={b.id} className="card p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700">{b.code}</span>
                    <div>
                      <p className="font-semibold text-ink-900">{b.name}</p>
                      <p className="flex items-center gap-1 text-xs text-ink-500"><IconMapPin size={12} />{b.city}{b.state && `, ${b.state}`}</p>
                    </div>
                  </div>
                  {b.isPrimary && <Badge tone="brand">Primary</Badge>}
                </div>
                {b.address && <p className="mt-3 text-sm text-ink-600">{b.address}</p>}
                {b.phone && <p className="mt-1 flex items-center gap-1 text-sm text-ink-500"><IconPhone size={14} />{b.phone}</p>}
                <dl className="mt-4 grid grid-cols-4 gap-2 border-t border-ink-100 pt-4 text-center max-[380px]:grid-cols-2">
                  {[["Bookings", b._count.bookings], ["Customers", b._count.customers], ["Staff", b._count.memberships], ["Resources", b._count.resources]].map(([l, v]) => (
                    <div key={l}><dt className="text-[11px] text-ink-500">{l}</dt><dd className="font-display text-lg font-bold">{v}</dd></div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        )}
      </div>
      <InviteModal open={inviting} onClose={() => setInviting(false)} />
      <EditMemberModal member={editing} onClose={() => setEditing(null)} />
      <BranchModal open={newBranch} onClose={() => setNewBranch(false)} />
    </div>
  );
}

function BranchAccess({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { branches } = useOrg();
  return (
    <div>
      <p className="label">Branch access</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onChange([])} className={`rounded-lg border px-3 py-1.5 text-sm ${!value.length ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-ink-200"}`}>
          <IconBuildingStore size={14} className="mr-1 inline" /> All branches
        </button>
        {branches.map((b) => {
          const on = value.includes(b.id);
          return (
            <button key={b.id} type="button" onClick={() => onChange(on ? value.filter((x) => x !== b.id) : [...value, b.id])} className={`rounded-lg border px-3 py-1.5 text-sm ${on ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-ink-200"}`}>
              {b.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function InviteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ name: "", email: "", role: "PHOTOGRAPHER" as Role, title: "" });
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const invite = useAction(() => api.post("/members/invite", { ...f, branchIds }), {
    success: "Invitation sent",
    invalidate: [["members"]],
    onSuccess: () => (setF({ name: "", email: "", role: "PHOTOGRAPHER", title: "" }), setBranchIds([]), onClose()),
  });
  return (
    <Modal open={open} onClose={onClose} title="Invite team member" description="They'll get access according to their role and branches." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!f.name || !f.email} loading={invite.isPending} onClick={() => invite.mutate(undefined)}>Send invite</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name"><Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Role"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{ROLES.filter((r) => r !== "OWNER").map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field>
        <Field label="Job title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Candid Photographer" /></Field>
        <div className="sm:col-span-2"><BranchAccess value={branchIds} onChange={setBranchIds} /></div>
      </div>
    </Modal>
  );
}

function EditMemberModal({ member, onClose }: { member: Member | null; onClose: () => void }) {
  const { membership } = useOrg();
  const [role, setRole] = useState<string>("");
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [status, setStatus] = useState("ACTIVE");
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  if (member && loadedFor !== member.id) {
    setLoadedFor(member.id);
    setRole(member.role);
    setStatus(member.status);
    setBranchIds(member.branchScope === "ALL" ? [] : member.branches.map((b) => b.branch.id));
  }
  const save = useAction(() => api.patch(`/members/${member!.id}`, { role, status, branchIds }), { success: "Member updated", invalidate: [["members"]], onSuccess: onClose });
  const isSelf = member?.id === membership.id;
  return (
    <Modal open={!!member} onClose={onClose} title={member?.user.name ?? ""} description={member?.user.email} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={isSelf} loading={save.isPending} onClick={() => save.mutate(undefined)}>Save changes</Button></>}>
      <div className="space-y-4">
        {isSelf && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">You can't change your own role or access.</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Role"><Select value={role} disabled={isSelf} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field>
          <Field label="Status"><Select value={status} disabled={isSelf} onChange={(e) => setStatus(e.target.value)}><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option></Select></Field>
        </div>
        <BranchAccess value={branchIds} onChange={setBranchIds} />
      </div>
    </Modal>
  );
}

function BranchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ name: "", code: "", city: "", state: "", address: "", phone: "" });
  const save = useAction(() => api.post("/branches", f), { success: "Branch added", invalidate: [["branches"], ["org"]], onSuccess: () => (setF({ name: "", code: "", city: "", state: "", address: "", phone: "" }), onClose()) });
  return (
    <Modal open={open} onClose={onClose} title="Add branch" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!f.name || !f.code || !f.city} loading={save.isPending} onClick={() => save.mutate(undefined)}>Add branch</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Name" className="sm:col-span-2"><Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Code"><Input maxLength={5} autoCapitalize="characters" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></Field>
        <Field label="City"><Input autoComplete="address-level2" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        <Field label="State"><Input autoComplete="address-level1" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} /></Field>
        <Field label="Phone"><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Address" className="sm:col-span-3"><Input autoComplete="street-address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
