import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { addMinutes, differenceInMinutes, format, isFuture } from "date-fns";
import { IconCopy, IconExternalLink, IconPencil, IconPlayerPlay, IconVideoPlus, IconX } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { dateTime, time } from "@/lib/format";
import { PROVIDER_LABEL, ProviderIcon, useMeetingProviders, useMeetings, type Meeting, type ProviderId } from "@/lib/meetings";
import { Badge, Button, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { ConfirmModal } from "@/components/ConfirmModal";

type Ref = { leadId?: string; bookingId?: string };

const STATUS: Record<Meeting["status"], { label: string; tone: "blue" | "green" | "gray" | "red" }> = {
  SCHEDULED: { label: "Scheduled", tone: "blue" },
  STARTED: { label: "In progress", tone: "green" },
  ENDED: { label: "Ended", tone: "gray" },
  CANCELLED: { label: "Cancelled", tone: "red" },
};
const DURATIONS = [15, 30, 45, 60, 90, 120];

/**
 * Online meetings for one enquiry or booking: the list, and buttons to
 * schedule, move, join and cancel. Drop it into any record view.
 */
export function MeetingsPanel({ leadId, bookingId, defaultTitle, className }: Ref & { defaultTitle: string; className?: string }) {
  const can = useCan();
  const manage = can("meetings.manage");
  const q = useMeetings({ leadId, bookingId });
  const [editing, setEditing] = useState<Meeting | "new" | null>(null);
  const [cancelling, setCancelling] = useState<Meeting | null>(null);
  const cancel = useAction((m: Meeting) => api.delete(`/meetings/${m.id}`), {
    success: "Meeting cancelled",
    invalidate: [["meetings"], ["lead", leadId], ["calendar-meetings"]],
    onSuccess: () => setCancelling(null),
  });

  const rows = q.data ?? [];
  const upcoming = rows.filter((m) => m.status !== "CANCELLED" && m.status !== "ENDED" && isFuture(new Date(m.endsAt))).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = rows.filter((m) => !upcoming.includes(m)).slice(0, 5);
  if (!manage && !rows.length) return null;

  return (
    <div className={className}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Online meetings</h4>
        {manage && <Button size="sm" icon={<IconVideoPlus size={15} />} onClick={() => setEditing("new")}>Schedule</Button>}
      </div>
      {!rows.length ? (
        <p className="rounded-lg border border-dashed border-ink-200 px-3 py-3 text-[13px] text-ink-500">No meetings yet. Schedule a Google Meet or Zoom call and the client gets the link by email and WhatsApp.</p>
      ) : (
        <ul className="divide-y divide-ink-100 rounded-lg border border-ink-200">
          {[...upcoming, ...past].map((m) => <MeetingRow key={m.id} m={m} manage={manage} onEdit={() => setEditing(m)} onCancel={() => setCancelling(m)} />)}
        </ul>
      )}
      {editing && <ScheduleMeetingModal refs={{ leadId, bookingId }} meeting={editing === "new" ? null : editing} defaultTitle={defaultTitle} onClose={() => setEditing(null)} />}
      <ConfirmModal open={!!cancelling} onClose={() => setCancelling(null)} onConfirm={() => cancelling && cancel.mutate(cancelling)} loading={cancel.isPending} danger title="Cancel this meeting?" confirmLabel="Cancel meeting">
        <p>It is removed from {cancelling ? PROVIDER_LABEL[cancelling.provider] : "the provider"} and the client is told it has been cancelled.</p>
      </ConfirmModal>
    </div>
  );
}

function MeetingRow({ m, manage, onEdit, onCancel }: { m: Meeting; manage: boolean; onEdit: () => void; onCancel: () => void }) {
  const live = m.status === "SCHEDULED" || m.status === "STARTED";
  const copy = () => navigator.clipboard.writeText(m.passcode ? `${m.joinUrl}\nPasscode: ${m.passcode}` : m.joinUrl).then(() => toast.success("Join link copied"));
  return (
    <li className={clsx("px-3 py-3", !live && "opacity-70")}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-600"><ProviderIcon id={m.provider} size={15} /></span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-ink-900">
            <span className="truncate">{m.title}</span>
            <Badge tone={STATUS[m.status].tone}>{STATUS[m.status].label}</Badge>
          </p>
          <p className="text-xs text-ink-500">{dateTime(m.startsAt)} – {time(m.endsAt)} · {PROVIDER_LABEL[m.provider]}{m.passcode ? ` · passcode ${m.passcode}` : ""}</p>
        </div>
      </div>
      {live && (
        <div className="mt-2 flex flex-wrap gap-1.5 pl-[38px]">
          <a href={m.joinUrl} target="_blank" rel="noreferrer"><Button size="xs" variant="subtle" icon={<IconExternalLink size={13} />}>Join</Button></a>
          {m.hostUrl && <a href={m.hostUrl} target="_blank" rel="noreferrer" title="Opens Zoom signed in as the host"><Button size="xs" variant="ghost" icon={<IconPlayerPlay size={13} />}>Start as host</Button></a>}
          <Button size="xs" variant="ghost" icon={<IconCopy size={13} />} onClick={copy}>Copy link</Button>
          {manage && m.status === "SCHEDULED" && <Button size="xs" variant="ghost" icon={<IconPencil size={13} />} onClick={onEdit}>Reschedule</Button>}
          {manage && m.status === "SCHEDULED" && <Button size="xs" variant="ghost" icon={<IconX size={13} />} onClick={onCancel}>Cancel</Button>}
        </div>
      )}
    </li>
  );
}

export function ScheduleMeetingModal({ refs, meeting, defaultTitle, onClose }: { refs: Ref; meeting: Meeting | null; defaultTitle: string; onClose: () => void }) {
  const can = useCan();
  const providers = useMeetingProviders();
  const usable = (providers.data ?? []).filter((p) => p.connection?.status === "ACTIVE");
  const nextHour = () => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return d; };
  const start0 = meeting ? new Date(meeting.startsAt) : nextHour();

  const [provider, setProvider] = useState<ProviderId | "">(meeting?.provider ?? "");
  const [title, setTitle] = useState(meeting?.title ?? defaultTitle);
  const [day, setDay] = useState(format(start0, "yyyy-MM-dd"));
  const [at, setAt] = useState(format(start0, "HH:mm"));
  const [minutes, setMinutes] = useState(meeting ? differenceInMinutes(new Date(meeting.endsAt), new Date(meeting.startsAt)) : 30);
  const [agenda, setAgenda] = useState(meeting?.agenda ?? "");
  const [guests, setGuests] = useState("");
  const [notify, setNotify] = useState(true);

  useEffect(() => { if (!provider && usable.length) setProvider(usable[0].id); }, [provider, usable]);

  const startsAt = new Date(`${day}T${at}`);
  const valid = !isNaN(startsAt.getTime()) && title.trim().length >= 2 && !!provider;
  const past = valid && startsAt.getTime() < Date.now() - 5 * 60_000;
  const guestList = guests.split(/[,\s;]+/).map((g) => g.trim()).filter(Boolean);

  const save = useAction(
    () => {
      const times = { startsAt: startsAt.toISOString(), endsAt: addMinutes(startsAt, minutes).toISOString() };
      return meeting
        ? api.patch(`/meetings/${meeting.id}`, { title: title.trim(), agenda: agenda.trim() || null, ...times, notifyClient: notify })
        : api.post("/meetings", { provider, title: title.trim(), agenda: agenda.trim() || null, ...times, ...refs, guests: guestList, notifyClient: notify });
    },
    { success: meeting ? "Meeting updated" : "Meeting scheduled", invalidate: [["meetings"], ["lead", refs.leadId], ["calendar-meetings"]], onSuccess: onClose },
  );

  const none = providers.data && !usable.length;
  return (
    <Modal
      open
      onClose={onClose}
      title={meeting ? "Reschedule meeting" : "Schedule an online meeting"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!valid || past || !!none} loading={save.isPending} onClick={() => save.mutate(undefined)}>{meeting ? "Save changes" : "Create meeting"}</Button></>}
    >
      {none ? (
        <p className="rounded-xl bg-amber-50 px-3.5 py-3 text-[13px] text-amber-900">
          No meeting provider is connected yet.{" "}
          {can("organization.settings.manage") ? <Link to="/settings" className="font-medium underline" onClick={onClose}>Connect Google Meet or Zoom in Settings</Link> : "Ask an owner or admin to connect Google Meet or Zoom in Settings."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {!meeting && (
            <Field label="Provider" className="sm:col-span-2">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Provider">
                {usable.map((p) => (
                  <button key={p.id} type="button" role="radio" aria-checked={provider === p.id} onClick={() => setProvider(p.id)} className={clsx("flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition", provider === p.id ? "border-brand-500 bg-brand-50 text-brand-800" : "border-ink-200 text-ink-700 hover:bg-ink-50")}>
                    <ProviderIcon id={p.id} /> {p.label}
                    {p.connection?.accountEmail && <span className="text-xs text-ink-500">{p.connection.accountEmail}</span>}
                  </button>
                ))}
              </div>
            </Field>
          )}
          <Field label="Title" required className="sm:col-span-2"><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} /></Field>
          <Field label="Date" required><Input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start" required><Input type="time" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
            <Field label="Length">
              <Select value={String(minutes)} onChange={(e) => setMinutes(Number(e.target.value))}>
                {[...new Set([...DURATIONS, minutes])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d < 60 ? `${d} min` : `${d / 60} h`.replace(".5 h", "½ h")}</option>)}
              </Select>
            </Field>
          </div>
          {past && <p className="text-[12.5px] text-rose-700 sm:col-span-2">That time has already passed.</p>}
          <Field label="Agenda" className="sm:col-span-2"><Textarea rows={2} value={agenda} onChange={(e) => setAgenda(e.target.value)} placeholder="Album selection, package walkthrough…" /></Field>
          {!meeting && (
            <Field label="Also invite" hint="Optional. Team members' emails, separated by commas. They are added to the meeting; the client is added automatically if they have an email." className="sm:col-span-2">
              <Input value={guests} onChange={(e) => setGuests(e.target.value)} placeholder="photographer@studio.in" />
            </Field>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-sm sm:col-span-2">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            <span>
              <span className="font-medium text-ink-800">{meeting ? "Tell the client if the time changes" : "Send the join link to the client"}</span>
              <span className="block text-[12.5px] text-ink-500">By email and WhatsApp, following Settings → Client notifications. A reminder goes out about an hour before.</span>
            </span>
          </label>
        </div>
      )}
    </Modal>
  );
}
