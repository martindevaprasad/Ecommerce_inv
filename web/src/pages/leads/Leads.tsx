import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { IconAlertCircle, IconCalendar, IconClock, IconLayoutKanban, IconList, IconPlus, IconTargetArrow, IconUser } from "@tabler/icons-react";
import { LEAD_SOURCE_LABEL, LEAD_STATUSES, LEAD_STATUS_LABEL, type LeadSource, type LeadStatus } from "@shared/domain";
import { api } from "@/lib/api";
import { useBranch, useDebounced, useParam } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { date, moneyCompact, relativeDay } from "@/lib/format";
import type { Lead } from "@/lib/types";
import { Avatar, Badge, Button, EmptyState, ErrorState, LEAD_TONE, LeadStatusBadge, PageHeader, SearchInput, Segmented, Skeleton, StatusBadge } from "@/components/ui";
import { LeadDrawer } from "./LeadDrawer";
import { NewLeadModal } from "./NewLeadModal";
import { ConvertLeadModal, LostReasonModal } from "./LeadModals";

const COLUMN_DOT: Record<string, string> = {
  blue: "bg-sky-500", cyan: "bg-cyan-500", brand: "bg-brand-500", pink: "bg-pink-500", amber: "bg-amber-500", green: "bg-emerald-500", red: "bg-rose-500", gray: "bg-ink-400",
};

export default function Leads() {
  const branchId = useBranch();
  const can = useCan();
  const qc = useQueryClient();
  const [view, setView] = useParam("view", "board");
  const [openId, setOpenId] = useParam("lead");
  const [isNew, setNew] = useParam("new");
  const [search, setSearch] = useState("");
  const [mine, setMine] = useState<"all" | "mine">("all");
  const q = useDebounced(search, 250);
  const [convertLead, setConvertLead] = useState<Lead | null>(null);
  const [lostLead, setLostLead] = useState<Lead | null>(null);

  const key = ["leads", branchId, q, mine];
  const leads = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ data: Lead[] }>("/leads", { branchId, q, mine: mine === "mine" ? 1 : undefined }).then((r) => r.data),
  });

  const columns = useMemo(() => {
    const by: Record<string, Lead[]> = Object.fromEntries(LEAD_STATUSES.map((s) => [s, []]));
    leads.data?.forEach((l) => by[l.status]?.push(l));
    return by;
  }, [leads.data]);

  /** Optimistic status move with rollback on failure. */
  const move = async (lead: Lead, status: LeadStatus, extra: Record<string, unknown> = {}) => {
    if (lead.status === status) return;
    if (status === "WON") return setConvertLead(lead);
    if (status === "LOST" && !extra.lostReason) return setLostLead(lead);
    const prev = qc.getQueryData<Lead[]>(key);
    qc.setQueryData<Lead[]>(key, (d) => d?.map((x) => (x.id === lead.id ? { ...x, status, ...extra } : x)));
    try {
      await api.patch(`/leads/${lead.id}`, { status, ...extra });
      qc.invalidateQueries({ queryKey: ["dash"] });
    } catch (e) {
      qc.setQueryData(key, prev);
      toast.error("Couldn't move lead", (e as Error).message);
    }
  };

  const openCount = leads.data?.filter((l) => !["WON", "LOST"].includes(l.status)).length ?? 0;
  const pipelineValue = leads.data?.filter((l) => !["WON", "LOST"].includes(l.status)).reduce((s, l) => s + (l.budget ?? 0), 0) ?? 0;

  return (
    <div>
      <PageHeader
        icon={<IconTargetArrow />}
        title="Leads"
        description={leads.data ? `${openCount} open enquiries · ${moneyCompact(pipelineValue)} in pipeline` : "Track every enquiry from first contact to booking"}
        actions={can("leads.create") && <Button variant="primary" icon={<IconPlus size={16} />} onClick={() => setNew("1")}>New enquiry</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone, venue…" className="w-full sm:w-72" />
        <Segmented value={mine} onChange={setMine} options={[{ value: "all", label: "Everyone" }, { value: "mine", label: "Assigned to me" }]} />
        <div className="ml-auto">
          <Segmented
            value={view as "board" | "list"}
            onChange={setView}
            options={[
              { value: "board", label: <><IconLayoutKanban size={15} /> Board</> },
              { value: "list", label: <><IconList size={15} /> List</> },
            ]}
          />
        </div>
      </div>

      {leads.error ? (
        <ErrorState error={leads.error} onRetry={() => leads.refetch()} />
      ) : view === "list" ? (
        <LeadTable leads={leads.data} loading={leads.isLoading} onOpen={setOpenId} />
      ) : (
        // Fixed-height board: the page stays put, each column scrolls on its
        // own, and horizontal scrolling snaps column by column.
        <div className="-mx-4 h-[calc(100vh-232px)] min-h-[460px] snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-4 pb-3 scrollbar-thin sm:-mx-6 sm:px-6">
          <div className="flex h-full min-w-max gap-4">
            {LEAD_STATUSES.map((status) => (
              <Column
                key={status}
                status={status}
                leads={columns[status]}
                loading={leads.isLoading}
                onOpen={(l) => setOpenId(l.id)}
                onDrop={(l) => move(l, status)}
                onAdd={status === "NEW" && can("leads.create") ? () => setNew("1") : undefined}
                canDrag={can("leads.update")}
              />
            ))}
          </div>
        </div>
      )}

      <NewLeadModal open={isNew === "1"} onClose={() => setNew(null)} />
      <LeadDrawer id={openId || null} onClose={() => setOpenId(null)} onConvert={setConvertLead} onLost={setLostLead} />
      <ConvertLeadModal lead={convertLead} onClose={() => setConvertLead(null)} />
      <LostReasonModal lead={lostLead} onClose={() => setLostLead(null)} onConfirm={(l, reason) => move(l, "LOST", { lostReason: reason })} />
    </div>
  );
}

function Column({ status, leads, loading, onOpen, onDrop, onAdd, canDrag }: { status: LeadStatus; leads: Lead[]; loading: boolean; onOpen: (l: Lead) => void; onDrop: (l: Lead) => void; onAdd?: () => void; canDrag: boolean }) {
  const [over, setOver] = useState(false);
  const total = leads.reduce((s, l) => s + (l.budget ?? 0), 0);
  return (
    <section
      className={clsx(
        "glass flex h-full w-[300px] shrink-0 snap-start flex-col rounded-[24px] transition-[box-shadow,border-color] duration-150",
        over && "!border-brand-500 shadow-[0_0_0_4px_rgb(var(--brand-500)/0.15)]",
      )}
      onDragOver={(e) => {
        if (!canDrag) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!over) setOver(true);
      }}
      onDragLeave={(e) => {
        // Only clear when the pointer actually leaves the column, not a child card.
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const data = e.dataTransfer.getData("application/json");
        if (data) onDrop(JSON.parse(data));
      }}
    >
      <header className="flex shrink-0 items-center gap-2 px-4 pb-3 pt-4">
        <span className={clsx("h-2 w-2 rounded-full", COLUMN_DOT[LEAD_TONE[status]])} />
        <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-600">{LEAD_STATUS_LABEL[status]}</h3>
        <span className="rounded-full bg-ink-100 px-2 text-[11px] font-semibold leading-5 text-ink-600">{leads.length}</span>
        <span className="ml-auto text-[11.5px] font-medium tabular-nums text-ink-400">{total ? moneyCompact(total) : ""}</span>
        {onAdd && (
          <button onClick={onAdd} className="flex h-7 w-7 items-center justify-center rounded-full border border-ink-200 bg-surface text-ink-500 transition hover:text-ink-900" aria-label="New enquiry">
            <IconPlus size={14} />
          </button>
        )}
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 pb-3 scrollbar-thin">
        {loading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[112px] shrink-0 rounded-2xl" />)}
        {leads.map((l) => <LeadCard key={l.id} lead={l} onOpen={() => onOpen(l)} draggable={canDrag && !l.bookingId} />)}
        {!loading && !leads.length && (
          <div className="flex flex-1 items-center justify-center rounded-2xl border-2 border-dashed border-ink-200 p-6 text-center text-[12px] text-ink-400">Drop leads here</div>
        )}
      </div>
    </section>
  );
}

const PRIORITY_PILL: Record<string, string> = {
  HIGH: "bg-rose-50 text-rose-700",
  MEDIUM: "bg-violet-50 text-violet-700",
  LOW: "bg-emerald-50 text-emerald-700",
};

function LeadCard({ lead, onOpen, draggable }: { lead: Lead; onOpen: () => void; draggable: boolean }) {
  const [dragging, setDragging] = useState(false);
  const open = !["WON", "LOST"].includes(lead.status);
  const overdue = open && lead.nextFollowUp && new Date(lead.nextFollowUp) < new Date(new Date().setHours(0, 0, 0, 0));
  return (
    <button
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("application/json", JSON.stringify(lead));
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      onClick={onOpen}
      className={clsx(
        // shrink-0 keeps cards at full height inside the scrolling column
        "group w-full shrink-0 cursor-pointer rounded-2xl border border-ink-200/70 bg-surface p-3.5 text-left shadow-[0_1px_2px_rgb(20_18_50/0.05)] transition-[box-shadow,border-color,opacity] duration-150 hover:border-ink-300 hover:shadow-raised",
        draggable && "active:cursor-grabbing",
        dragging && "opacity-40",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[13.5px] font-medium text-ink-900">{lead.name}</p>
        <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold", PRIORITY_PILL[lead.priority] ?? PRIORITY_PILL.LOW)}>
          {lead.priority.charAt(0) + lead.priority.slice(1).toLowerCase()}
        </span>
      </div>
      <p className="mt-1 flex items-center gap-1.5 truncate text-[12px] text-ink-500">
        <IconCalendar size={13} className="shrink-0 text-ink-400" />
        {lead.eventType}
        {lead.eventDate && ` · ${date(lead.eventDate, "d MMM yy")}`}
      </p>
      <div className="mt-3 flex items-center gap-2">
        {lead.budget != null && <span className="text-[12.5px] font-semibold tabular-nums text-ink-800">{moneyCompact(lead.budget)}</span>}
        <span className="truncate rounded-full border border-ink-200 px-2 py-px text-[10.5px] font-medium text-ink-500">{LEAD_SOURCE_LABEL[lead.source as LeadSource] ?? lead.source}</span>
        <span className="ml-auto shrink-0">{lead.assignedTo && <Avatar name={lead.assignedTo.user.name} size="xs" />}</span>
      </div>
      {open && lead.nextFollowUp && (
        <p className={clsx("mt-3 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px]", overdue ? "bg-rose-50 font-medium text-rose-700" : "bg-ink-100/70 text-ink-500")}>
          {overdue ? <IconAlertCircle size={13} /> : <IconClock size={13} />}
          Follow up {relativeDay(lead.nextFollowUp).toLowerCase()}
        </p>
      )}
      {lead.lostReason && <p className="mt-3 rounded-xl bg-ink-100/70 px-2.5 py-1.5 text-[11.5px] text-ink-500">{lead.lostReason}</p>}
    </button>
  );
}

function LeadTable({ leads, loading, onOpen }: { leads?: Lead[]; loading: boolean; onOpen: (id: string) => void }) {
  if (loading) return <div className="card"><Skeleton className="m-4 h-40" /></div>;
  if (!leads?.length) return <div className="card"><EmptyState icon={<IconTargetArrow />} title="No leads found" /></div>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[860px] text-sm">
        <thead>
          <tr>
            <th className="table-head">Name</th>
            <th className="table-head">Status</th>
            <th className="table-head">Event</th>
            <th className="table-head">Source</th>
            <th className="table-head text-right">Budget</th>
            <th className="table-head">Owner</th>
            <th className="table-head">Follow-up</th>
            <th className="table-head">Priority</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => (
            <tr key={l.id} onClick={() => onOpen(l.id)} className="cursor-pointer hover:bg-ink-50/70">
              <td className="table-cell">
                <p className="font-medium text-ink-900">{l.name}</p>
                <p className="text-xs text-ink-500">{l.phone}</p>
              </td>
              <td className="table-cell"><LeadStatusBadge status={l.status} /></td>
              <td className="table-cell">
                <p>{l.eventType}</p>
                <p className="text-xs text-ink-500">{date(l.eventDate)}</p>
              </td>
              <td className="table-cell text-ink-600">{LEAD_SOURCE_LABEL[l.source as LeadSource]}</td>
              <td className="table-cell text-right tabular-nums">{moneyCompact(l.budget)}</td>
              <td className="table-cell">
                {l.assignedTo ? <span className="flex items-center gap-2"><Avatar name={l.assignedTo.user.name} size="xs" />{l.assignedTo.user.name.split(" ")[0]}</span> : <IconUser size={16} className="text-ink-300" />}
              </td>
              <td className="table-cell text-ink-600">{l.nextFollowUp ? relativeDay(l.nextFollowUp) : "—"}</td>
              <td className="table-cell"><StatusBadge status={l.priority} dot={false} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-4 py-2.5 text-xs text-ink-500">{leads.length} leads · <Badge>{leads.filter((l) => l.status === "WON").length} won</Badge></p>
    </div>
  );
}
