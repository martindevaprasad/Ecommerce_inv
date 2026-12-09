import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { IconArchive, IconAlertCircle, IconCalendar, IconClock, IconLayoutKanban, IconList, IconPlus, IconTargetArrow, IconUser } from "@tabler/icons-react";
import { LEAD_SOURCE_LABEL, LEAD_STATUSES, LEAD_STATUS_LABEL, type LeadSource, type LeadStatus } from "@shared/domain";
import { api } from "@/lib/api";
import { useBranch, useDebounced, useParam } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { date, moneyCompact, relativeDay } from "@/lib/format";
import type { Lead } from "@/lib/types";
import { Avatar, Badge, Button, EmptyState, ErrorState, LEAD_TONE, LeadStatusBadge, MobileCard, PageHeader, PullToRefresh, ResponsiveTable, SearchInput, Segmented, Skeleton, StatusBadge } from "@/components/ui";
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
  const [archived, setArchived] = useParam("archived");
  const [search, setSearch] = useState("");
  const [mine, setMine] = useState<"all" | "mine">("all");
  const q = useDebounced(search, 250);
  const [convertLead, setConvertLead] = useState<Lead | null>(null);
  const [lostLead, setLostLead] = useState<Lead | null>(null);

  const key = ["leads", branchId, q, mine, archived];
  const leads = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ data: Lead[] }>("/leads", { branchId, q, mine: mine === "mine" ? 1 : undefined, archived: archived ? 1 : undefined }).then((r) => r.data),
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
    <PullToRefresh onRefresh={() => leads.refetch()}>
      <PageHeader
        icon={<IconTargetArrow />}
        title="Leads"
        description={leads.data ? `${openCount} open enquiries · ${moneyCompact(pipelineValue)} in pipeline` : "Track every enquiry from first contact to booking"}
        actions={can("leads.create") && <Button variant="primary" className="max-md:hidden" icon={<IconPlus size={16} />} onClick={() => setNew("1")}>New enquiry</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone, venue…" className="w-full sm:w-72" />
        {/* Phones: both toggles share one row; md+ keeps the original layout. */}
        <div className="flex w-full gap-2 md:contents">
          <Segmented value={mine} onChange={setMine} options={[{ value: "all", label: "Everyone" }, { value: "mine", label: <><span className="md:hidden">Mine</span><span className="max-md:hidden">Assigned to me</span></> }]} />
          <Button variant={archived ? "subtle" : "ghost"} aria-pressed={!!archived} className="max-md:hidden" icon={<IconArchive size={15} />} onClick={() => setArchived(archived ? null : "1")}>Archived</Button>
          <div className="ml-auto max-md:w-[46%] max-md:shrink-0">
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
      </div>

      {leads.error ? (
        <ErrorState error={leads.error} onRetry={() => leads.refetch()} />
      ) : view === "list" ? (
        <LeadTable leads={leads.data} loading={leads.isLoading} onOpen={setOpenId} />
      ) : (
        // Fixed-height board: the page stays put, each column scrolls on its
        // own, and horizontal scrolling snaps column by column.
        <div className="-mx-4 h-[calc(100vh-232px)] min-h-[460px] snap-x snap-mandatory scroll-px-4 overflow-x-auto overscroll-x-contain px-4 pb-3 scrollbar-thin max-md:no-scrollbar max-md:h-[calc(100dvh-var(--tabbar-h,0px)-262px)] max-md:min-h-[380px] sm:-mx-6 sm:px-6 md:h-[calc(100dvh-232px)]">
          <div className="flex h-full min-w-max gap-4 max-md:gap-3">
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
    </PullToRefresh>
  );
}

function Column({ status, leads, loading, onOpen, onDrop, onAdd, canDrag }: { status: LeadStatus; leads: Lead[]; loading: boolean; onOpen: (l: Lead) => void; onDrop: (l: Lead) => void; onAdd?: () => void; canDrag: boolean }) {
  const [over, setOver] = useState(false);
  const total = leads.reduce((s, l) => s + (l.budget ?? 0), 0);
  return (
    <section
      className={clsx(
        "classic:glass flex h-full w-[300px] shrink-0 snap-start flex-col classic:rounded-[24px] transition-[box-shadow,border-color] duration-150 max-md:w-[calc(100vw-56px)] max-md:max-w-[340px] teams:border teams:border-ink-200 teams:bg-ink-100/70 teams:rounded-xl",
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
          <button onClick={onAdd} className="tap-target flex h-7 w-7 items-center justify-center classic:rounded-full classic:border classic:border-ink-200 classic:bg-surface classic:text-ink-500 classic:transition hover:text-ink-900 classic:active:scale-95 teams:rounded-md teams:text-ink-600 teams:transition-colors teams:hover:bg-ink-200/70" aria-label="New enquiry">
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
        "group w-full shrink-0 cursor-pointer classic:rounded-2xl border classic:border-ink-200/70 bg-surface classic:p-3.5 text-left classic:shadow-[0_1px_2px_rgb(20_18_50/0.05)] transition-[box-shadow,border-color,opacity,transform] duration-150 hover:border-ink-300 hover:shadow-raised classic:active:scale-[0.98] teams:rounded-md teams:border-ink-200 teams:p-3 teams:shadow-card",
        draggable && "active:cursor-grabbing",
        dragging && "opacity-40",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[13.5px] font-medium text-ink-900">{lead.name}</p>
        <span className={clsx("shrink-0 classic:rounded-full classic:px-2 py-0.5 classic:text-[10.5px] font-semibold teams:rounded teams:px-1.5 teams:text-[11px]", PRIORITY_PILL[lead.priority] ?? PRIORITY_PILL.LOW)}>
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
        <span className="truncate classic:rounded-full classic:border classic:border-ink-200 classic:px-2 py-px classic:text-[10.5px] classic:font-medium classic:text-ink-500 teams:rounded teams:bg-ink-100 teams:px-1.5 teams:text-[11px] teams:text-ink-600">{LEAD_SOURCE_LABEL[lead.source as LeadSource] ?? lead.source}</span>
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
    <div className="card overflow-x-auto max-md:overflow-hidden">
      <ResponsiveTable
        rows={leads}
        rowKey={(l) => l.id}
        noun="enquiries"
        onRowClick={(l) => onOpen(l.id)}
        rowClassName="cursor-pointer hover:bg-ink-50/70"
        minWidth="xl:min-w-[860px]"
        columns={[
          { key: "name", header: "Name", cell: (l) => (<><p className="font-medium text-ink-900">{l.name}</p><p className="text-xs text-ink-500">{l.phone}</p></>) },
          { key: "status", header: "Status", cell: (l) => <LeadStatusBadge status={l.status} /> },
          { key: "event", header: "Event", cell: (l) => (<><p>{l.eventType}</p><p className="text-xs text-ink-500">{date(l.eventDate)}</p></>) },
          { key: "source", header: "Source", priority: 3, cellClassName: "text-ink-600", cell: (l) => LEAD_SOURCE_LABEL[l.source as LeadSource] },
          { key: "budget", header: "Budget", className: "text-right", cellClassName: "tabular-nums", cell: (l) => moneyCompact(l.budget) },
          { key: "owner", header: "Owner", priority: 3, cell: (l) => (l.assignedTo ? <span className="flex items-center gap-2"><Avatar name={l.assignedTo.user.name} size="xs" />{l.assignedTo.user.name.split(" ")[0]}</span> : <IconUser size={16} className="text-ink-300" />) },
          { key: "follow", header: "Follow-up", cellClassName: "text-ink-600", cell: (l) => (l.nextFollowUp ? relativeDay(l.nextFollowUp) : "—") },
          { key: "priority", header: "Priority", priority: 3, cell: (l) => <StatusBadge status={l.priority} dot={false} /> },
        ]}
        card={(l) => (
          <MobileCard
            title={l.name}
            subtitle={<>{l.eventType}{l.eventDate && ` · ${date(l.eventDate, "d MMM yy")}`}</>}
            aside={<LeadStatusBadge status={l.status} />}
          >
            <div className="flex items-center gap-2 text-[12.5px] text-ink-500">
              {l.budget != null && <span className="font-semibold tabular-nums text-ink-800">{moneyCompact(l.budget)}</span>}
              <StatusBadge status={l.priority} dot={false} />
              {l.nextFollowUp && <span className="ml-auto flex items-center gap-1"><IconClock size={13} />{relativeDay(l.nextFollowUp)}</span>}
            </div>
          </MobileCard>
        )}
      />
      <p className="px-4 py-2.5 text-xs text-ink-500">{leads.length} leads · <Badge>{leads.filter((l) => l.status === "WON").length} won</Badge></p>
    </div>
  );
}
