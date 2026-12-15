import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  IconBrandWhatsapp,
  IconCalendarEvent,
  IconDotsVertical,
  IconFileText,
  IconMail,
  IconMapPin,
  IconMessage,
  IconNote,
  IconPhone,
  IconPhoneCall,
  IconRefresh,
  IconTrophy,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { LEAD_SOURCE_LABEL, LEAD_STATUSES, LEAD_STATUS_LABEL, type LeadSource } from "@shared/domain";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { useMembers } from "@/lib/queries";
import { ago, date, dateTime, money } from "@/lib/format";
import type { Customer, Lead } from "@/lib/types";
import { RecordMenu } from "@/components/RecordMenu";
import { MeetingsPanel } from "@/components/MeetingsPanel";
import { Avatar, BookingStatusBadge, Button, Drawer, Input, KeyValue, LeadStatusBadge, Select, SkeletonRows, Textarea } from "@/components/ui";

interface LeadDetail extends Lead {
  archivedAt?: string | null;
  customer: { id: string; name: string } | null;
  booking: { id: string; number: string; status: string } | null;
  activities: { id: string; type: string; body: string; createdAt: string; membership: { user: { name: string } } | null }[];
  duplicates: Customer[];
}

const ACTIVITY_ICON: Record<string, JSX.Element> = {
  NOTE: <IconNote size={14} />, CALL: <IconPhoneCall size={14} />, WHATSAPP: <IconBrandWhatsapp size={14} />, EMAIL: <IconMail size={14} />,
  MEETING: <IconUsers size={14} />, STATUS: <IconRefresh size={14} />,
};

export function LeadDrawer({ id, onClose, onConvert, onLost }: { id: string | null; onClose: () => void; onConvert: (l: Lead) => void; onLost: (l: Lead) => void }) {
  const can = useCan();
  const members = useMembers();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["lead", id], queryFn: () => api.get<{ data: LeadDetail }>(`/leads/${id}`).then((r) => r.data), enabled: !!id });
  const lead = q.data;
  const [type, setType] = useState("CALL");
  const [body, setBody] = useState("");
  const [followUp, setFollowUp] = useState("");

  const inv = [["lead", id], ["leads"], ["dash"]];
  const update = useAction((patch: Record<string, unknown>) => api.patch(`/leads/${id}`, patch), { invalidate: inv, success: "Lead updated" });
  const log = useAction(() => api.post(`/leads/${id}/activities`, { type, body, nextFollowUp: followUp || undefined }), {
    invalidate: inv,
    success: "Activity logged",
    onSuccess: () => (setBody(""), setFollowUp("")),
  });

  const closed = lead && ["WON", "LOST"].includes(lead.status);
  const digits = lead?.phone?.replace(/\D/g, "") ?? "";

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      title={lead?.name ?? "Loading…"}
      subtitle={lead && <span className="flex items-center gap-2"><LeadStatusBadge status={lead.status} /> <span>{lead.eventType} · {lead.branch.name}</span></span>}
      footer={
        lead && !closed && can("leads.update") && (
          <>
            <Button variant="ghost" icon={<IconX size={16} />} onClick={() => onLost(lead)}>Mark lost</Button>
            {can("leads.convert") && <Button variant="primary" icon={<IconTrophy size={16} />} onClick={() => onConvert(lead)}>Convert to booking</Button>}
          </>
        )
      }
    >
      {!lead ? (
        <SkeletonRows rows={8} />
      ) : (
        <div className="space-y-6 p-6">
          {/* Quick contact actions */}
          <div className="flex flex-wrap gap-2">
            {lead.phone && <a href={`tel:${lead.phone}`}><Button size="sm" icon={<IconPhone size={15} />}>Call</Button></a>}
            {digits && <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer"><Button size="sm" icon={<IconBrandWhatsapp size={15} />}>WhatsApp</Button></a>}
            {lead.email && <a href={`mailto:${lead.email}`}><Button size="sm" icon={<IconMail size={15} />}>Email</Button></a>}
            {can("quotations.manage") && <Button size="sm" icon={<IconFileText size={15} />} onClick={() => navigate(`/quotations/new?leadId=${lead.id}`)}>Quotation</Button>}
            <span className="ml-auto">
              <RecordMenu
                kind="lead"
                id={lead.id}
                name={lead.name}
                archived={!!lead.archivedAt}
                canArchive={can("leads.update")}
                canDelete={can("leads.delete") && !lead.booking}
                onGone={onClose}
                trigger={<Button size="sm" variant="ghost" aria-label="Archive or delete" icon={<IconDotsVertical size={16} />} />}
              />
            </span>
          </div>
          {lead.archivedAt && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">This enquiry is archived. Restore it from the ⋮ menu to work on it again.</p>}

          {lead.booking && (
            <Link to={`/bookings/${lead.booking.id}`} className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
              <span className="font-medium text-emerald-800">Converted to {lead.booking.number}</span>
              <BookingStatusBadge status={lead.booking.status} />
            </Link>
          )}
          {!!lead.duplicates.length && !lead.customer && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Possible existing customer: {lead.duplicates.map((d) => <Link key={d.id} className="font-medium underline" to={`/customers/${d.id}`}>{d.name}</Link>)}
            </div>
          )}

          <dl className="divide-y divide-ink-100 rounded-lg border border-ink-200 px-4">
            <KeyValue label="Phone">{lead.phone ?? "—"}</KeyValue>
            <KeyValue label="Email">{lead.email ?? "—"}</KeyValue>
            <KeyValue label="Event date">{date(lead.eventDate)}</KeyValue>
            <KeyValue label="Location"><span className="inline-flex items-center gap-1"><IconMapPin size={14} className="text-ink-400" />{lead.location ?? "—"}</span></KeyValue>
            <KeyValue label="Budget">{money(lead.budget)}</KeyValue>
            <KeyValue label="Source">{LEAD_SOURCE_LABEL[lead.source as LeadSource]}</KeyValue>
            <KeyValue label="Customer">{lead.customer ? <Link className="text-brand-600 hover:underline" to={`/customers/${lead.customer.id}`}>{lead.customer.name}</Link> : "New"}</KeyValue>
            <KeyValue label="Created">{ago(lead.createdAt)}</KeyValue>
          </dl>

          {!closed && can("leads.update") && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Stage</label>
                <Select value={lead.status} onChange={(e) => (e.target.value === "WON" ? onConvert(lead) : e.target.value === "LOST" ? onLost(lead) : update.mutate({ status: e.target.value }))}>
                  {LEAD_STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>)}
                </Select>
              </div>
              <div>
                <label className="label">Owner</label>
                <Select value={lead.assignedTo?.id ?? ""} disabled={!can("leads.assign")} onChange={(e) => update.mutate({ assignedToId: e.target.value || null })}>
                  <option value="">Unassigned</option>
                  {members.data?.map((m) => <option key={m.id} value={m.id}>{m.user.name}</option>)}
                </Select>
              </div>
              <div>
                <label className="label">Next follow-up</label>
                <Input type="date" value={lead.nextFollowUp?.slice(0, 10) ?? ""} onChange={(e) => update.mutate({ nextFollowUp: e.target.value || null })} />
              </div>
              <div>
                <label className="label">Priority</label>
                <Select value={lead.priority} onChange={(e) => update.mutate({ priority: e.target.value })}>
                  {["LOW", "MEDIUM", "HIGH"].map((p) => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>)}
                </Select>
              </div>
            </div>
          )}

          {lead.notes && <p className="rounded-lg bg-ink-50 p-3 text-sm text-ink-700">{lead.notes}</p>}

          <MeetingsPanel leadId={lead.id} defaultTitle={`${lead.eventType} consultation — ${lead.name}`} />

          {/* Activity logger */}
          {can("leads.update") && (
            <div className="rounded-xl border border-ink-200 p-3">
              <div className="mb-2 flex gap-1">
                {["CALL", "WHATSAPP", "EMAIL", "MEETING", "NOTE"].map((t) => (
                  <button key={t} onClick={() => setType(t)} className={clsx("flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium", type === t ? "bg-brand-50 text-brand-700" : "text-ink-500 hover:bg-ink-100")}>
                    {ACTIVITY_ICON[t]} {t.charAt(0) + t.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
              <Textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What happened?" className="border-0 px-1 focus:ring-0" />
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs text-ink-500">Next follow-up</span>
                <Input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="h-8 w-40 py-1 text-xs" />
                <Button size="sm" variant="primary" className="ml-auto" disabled={!body.trim()} loading={log.isPending} onClick={() => log.mutate()}>Log</Button>
              </div>
            </div>
          )}

          {/* Timeline */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Activity</h4>
            <ol className="relative space-y-4 border-l border-ink-200 pl-5">
              {lead.activities.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[31px] flex h-5 w-5 items-center justify-center rounded-full bg-white text-ink-500 ring-1 ring-ink-200">{ACTIVITY_ICON[a.type] ?? <IconMessage size={14} />}</span>
                  <p className="text-sm text-ink-800">{a.body}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-500">
                    {a.membership && <Avatar name={a.membership.user.name} size="xs" />}
                    {a.membership?.user.name} · {dateTime(a.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-ink-400"><IconCalendarEvent size={13} /> Lead ID {lead.id}</p>
        </div>
      )}
    </Drawer>
  );
}
