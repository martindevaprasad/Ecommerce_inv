import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { IconCalendarMonth, IconChevronLeft, IconChevronRight, IconClockHour4, IconMapPin } from "@tabler/icons-react";
import { BOOKING_STATUS_LABEL, type BookingStatus } from "@shared/domain";
import { api } from "@/lib/api";
import { useBranch } from "@/lib/hooks";
import { useMembers } from "@/lib/queries";
import { useOrg } from "@/lib/session";
import { time } from "@/lib/format";
import { PROVIDER_LABEL, ProviderIcon, type Meeting } from "@/lib/meetings";
import { AvatarStack, Badge, BOOKING_TONE, Button, Card, EmptyState, PageHeader, Segmented, Select, TONE_DOT } from "@/components/ui";

interface CalEvent {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  city: string | null;
  booking: { id: string; number: string; title: string; status: string; eventType: string; branch: { code: string; name: string }; customer: { name: string }; assignments: { membership: { user: { name: string } } }[] };
}

const CHIP: Record<string, string> = {
  gray: "bg-ink-100 text-ink-700 border-ink-300", brand: "bg-brand-50 text-brand-700 border-brand-500", blue: "bg-sky-50 text-sky-800 border-sky-500",
  green: "bg-emerald-50 text-emerald-800 border-emerald-500", amber: "bg-amber-50 text-amber-800 border-amber-500", red: "bg-rose-50 text-rose-700 border-rose-500",
  cyan: "bg-cyan-50 text-cyan-800 border-cyan-500", pink: "bg-pink-50 text-pink-800 border-pink-500",
};

export default function Calendar() {
  const branchId = useBranch();
  const { membership } = useOrg();
  const members = useMembers();
  const [cursor, setCursor] = useState(() => new Date());
  const [view, setView] = useState<"month" | "agenda">(() => (window.innerWidth < 768 ? "agenda" : "month"));
  const [memberId, setMemberId] = useState("");
  const [selected, setSelected] = useState<Date>(() => new Date());

  const gridStart = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
  const q = useQuery({
    queryKey: ["calendar", branchId, memberId, gridStart.toISOString()],
    queryFn: () => api.get<{ data: CalEvent[] }>("/calendar", { from: gridStart.toISOString(), to: addDays(gridEnd, 1).toISOString(), branchId, memberId }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });
  // Online meetings belong to enquiries and bookings, not to team members, so they hide when filtering by member.
  const mq = useQuery({
    queryKey: ["calendar-meetings", branchId, gridStart.toISOString()],
    queryFn: () => api.get<{ data: Meeting[] }>("/meetings", { from: gridStart.toISOString(), to: addDays(gridEnd, 1).toISOString(), branchId }).then((r) => r.data),
    placeholderData: (prev) => prev,
    enabled: !memberId,
  });
  const meetings = memberId ? [] : mq.data ?? [];
  const meetingsByDay = useMemo(() => {
    const m = new Map<string, Meeting[]>();
    meetings.forEach((e) => {
      const k = format(new Date(e.startsAt), "yyyy-MM-dd");
      m.set(k, [...(m.get(k) ?? []), e]);
    });
    return m;
  }, [meetings]);

  const byDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    q.data?.forEach((e) => {
      const k = format(new Date(e.startsAt), "yyyy-MM-dd");
      m.set(k, [...(m.get(k) ?? []), e]);
    });
    return m;
  }, [q.data]);

  const days: Date[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);
  const selectedEvents = byDay.get(format(selected, "yyyy-MM-dd")) ?? [];
  const selectedMeetings = meetingsByDay.get(format(selected, "yyyy-MM-dd")) ?? [];
  const monthEvents = (q.data ?? []).filter((e) => isSameMonth(new Date(e.startsAt), cursor));
  const monthMeetings = meetings.filter((e) => isSameMonth(new Date(e.startsAt), cursor));
  const agendaDays = [...new Set([...monthEvents, ...monthMeetings].map((e) => format(new Date(e.startsAt), "yyyy-MM-dd")))].sort();

  return (
    <div>
      <PageHeader icon={<IconCalendarMonth />} title="Calendar" description="Shoots and events across your team" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button size="icon" onClick={() => setCursor(addMonths(cursor, -1))} aria-label="Previous month"><IconChevronLeft size={16} /></Button>
          <Button size="icon" onClick={() => setCursor(addMonths(cursor, 1))} aria-label="Next month"><IconChevronRight size={16} /></Button>
          <Button onClick={() => (setCursor(new Date()), setSelected(new Date()))}>Today</Button>
        </div>
        <h2 className="ml-2 text-lg font-semibold">{format(cursor, "MMMM yyyy")}</h2>
        <div className="ml-auto flex flex-wrap gap-2 max-md:ml-0 max-md:grid max-md:w-full max-md:grid-cols-2">
          {!membership.assignmentScoped && (
            <Select value={memberId} onChange={(e) => setMemberId(e.target.value)} className="h-9 w-48 py-1.5 max-md:h-11 max-md:w-full" aria-label="Team member">
              <option value="">Whole team</option>
              {members.data?.filter((m) => ["PHOTOGRAPHER", "EDITOR", "FREELANCER", "OWNER"].includes(m.role)).map((m) => <option key={m.id} value={m.id}>{m.user.name}</option>)}
            </Select>
          )}
          <Segmented value={view} onChange={setView} options={[{ value: "month", label: "Month" }, { value: "agenda", label: "Agenda" }]} />
        </div>
      </div>

      {view === "month" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
          <div className="card overflow-hidden">
            <div className="grid grid-cols-7 border-b border-ink-200 bg-ink-50 text-center classic:text-[11px] font-semibold classic:uppercase classic:tracking-wider classic:text-ink-500 teams:text-[12px] teams:text-ink-600">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-2">{d}</div>)}
            </div>
            <div className={clsx("grid grid-cols-7", q.isFetching && "opacity-70")}>
              {days.map((d) => {
                const evs = byDay.get(format(d, "yyyy-MM-dd")) ?? [];
                const mts = meetingsByDay.get(format(d, "yyyy-MM-dd")) ?? [];
                const total = evs.length + mts.length;
                const inMonth = isSameMonth(d, cursor);
                return (
                  <button
                    key={d.toISOString()}
                    onClick={() => setSelected(d)}
                    className={clsx(
                      "flex min-h-[112px] flex-col border-b border-r border-ink-100 p-1.5 text-left transition hover:bg-ink-50/80 active:bg-ink-100 max-md:min-h-[54px] max-md:items-center max-md:px-0.5 [&:nth-child(7n)]:border-r-0",
                      !inMonth && "bg-ink-50/50",
                      isSameDay(d, selected) && "bg-brand-50/60 ring-2 ring-inset ring-brand-300",
                    )}
                  >
                    <span className={clsx("mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium", isToday(d) ? "bg-brand-600 text-white" : inMonth ? "text-ink-700" : "text-ink-300")}>{format(d, "d")}</span>
                    {/* Phones: one dot per event (up to 3) instead of chips. */}
                    {!!total && (
                      <span className="flex gap-0.5 md:hidden" aria-label={`${total} events`}>
                        {evs.slice(0, 3).map((e) => <span key={e.id} className={clsx("h-1.5 w-1.5 rounded-full", TONE_DOT[BOOKING_TONE[e.booking.status as BookingStatus] ?? "gray"])} />)}
                        {mts.slice(0, Math.max(0, 3 - evs.length)).map((m) => <span key={m.id} className="h-1.5 w-1.5 rounded-full bg-violet-500" />)}
                      </span>
                    )}
                    <div className="space-y-0.5 max-md:hidden">
                      {evs.slice(0, 3).map((e) => (
                        <div key={e.id} className={clsx("truncate rounded border-l-2 px-1.5 py-0.5 text-[11px] font-medium", CHIP[BOOKING_TONE[e.booking.status as BookingStatus] ?? "gray"])}>
                          {time(e.startsAt).replace(":00", "")} {e.booking.title}
                        </div>
                      ))}
                      {mts.slice(0, Math.max(0, 3 - evs.length)).map((m) => (
                        <div key={m.id} className="truncate rounded border-l-2 border-violet-500 bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-800">
                          {time(m.startsAt).replace(":00", "")} {m.title}
                        </div>
                      ))}
                      {total > 3 && <p className="px-1 text-[11px] font-medium text-ink-500">+{total - 3} more</p>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <Card title={format(selected, "EEEE, d MMMM")} description={`${selectedEvents.length} event${selectedEvents.length === 1 ? "" : "s"}${selectedMeetings.length ? ` · ${selectedMeetings.length} online meeting${selectedMeetings.length === 1 ? "" : "s"}` : ""}`} bodyClassName="p-0">
            {!selectedEvents.length && !selectedMeetings.length ? <EmptyState title="Free day" description="No shoots scheduled." /> : <><EventList events={selectedEvents} /><MeetingList meetings={selectedMeetings} /></>}
          </Card>
        </div>
      ) : (
        <div className="card overflow-hidden">
          {!agendaDays.length ? (
            <EmptyState title="No events this month" />
          ) : (
            agendaDays.map((k) => (
              <div key={k}>
                <p className={clsx("sticky classic:top-16 z-10 border-b classic:border-ink-100 classic:bg-ink-50/95 px-5 py-2 classic:text-xs font-semibold classic:uppercase classic:tracking-wider classic:backdrop-blur classic:max-md:top-[calc(56px+env(safe-area-inset-top))] max-md:px-4 teams:top-[92px] teams:border-ink-200 teams:bg-ink-50 teams:text-[13px] teams:max-md:top-[calc(48px+env(safe-area-inset-top))]", isToday(new Date(k)) ? "text-brand-700" : "text-ink-500")}>
                  {format(new Date(k), "EEEE, d MMMM")}
                </p>
                <EventList events={byDay.get(k) ?? []} />
                <MeetingList meetings={meetingsByDay.get(k) ?? []} />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function EventList({ events }: { events: CalEvent[] }) {
  return (
    <ul className="divide-y divide-ink-100">
      {events.map((e) => (
        <li key={e.id}>
          <Link to={`/bookings/${e.booking.id}`} className="block px-5 py-3.5 transition-colors hover:bg-ink-50/70 active:bg-ink-100 max-md:px-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-900">{e.booking.title}</p>
                <p className="text-xs text-ink-500">{e.name} · {e.booking.customer.name}</p>
              </div>
              <Badge tone={BOOKING_TONE[e.booking.status as BookingStatus]}>{BOOKING_STATUS_LABEL[e.booking.status as BookingStatus]}</Badge>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
              <span className="flex items-center gap-1"><IconClockHour4 size={13} />{time(e.startsAt)} – {time(e.endsAt)}</span>
              {e.venue && <span className="flex items-center gap-1"><IconMapPin size={13} />{e.venue}</span>}
              <Badge className="!py-0 text-[10px]">{e.booking.branch.code}</Badge>
              <span className="ml-auto"><AvatarStack names={e.booking.assignments.map((a) => a.membership.user.name)} /></span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function MeetingList({ meetings }: { meetings: Meeting[] }) {
  if (!meetings.length) return null;
  return (
    <ul className="divide-y divide-ink-100 border-t border-ink-100">
      {meetings.map((m) => (
        <li key={m.id} className="px-5 py-3.5 max-md:px-4">
          <div className="flex items-start justify-between gap-2">
            <Link to={m.booking ? `/bookings/${m.booking.id}` : `/leads?lead=${m.lead?.id ?? ""}`} className="min-w-0 hover:underline">
              <p className="truncate font-medium text-ink-900">{m.title}</p>
              <p className="text-xs text-ink-500">{m.booking ? `${m.booking.number} · ${m.booking.title}` : m.lead ? `Enquiry · ${m.lead.name}` : ""}</p>
            </Link>
            <Badge tone="pink" className="shrink-0"><span className="inline-flex items-center gap-1"><ProviderIcon id={m.provider} size={12} />{PROVIDER_LABEL[m.provider]}</span></Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
            <span className="flex items-center gap-1"><IconClockHour4 size={13} />{time(m.startsAt)} – {time(m.endsAt)}</span>
            <a href={m.joinUrl} target="_blank" rel="noreferrer" className="ml-auto font-medium text-brand-600 hover:underline">Join</a>
          </div>
        </li>
      ))}
    </ul>
  );
}
