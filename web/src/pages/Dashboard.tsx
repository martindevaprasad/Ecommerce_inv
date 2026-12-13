import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  IconActivity,
  IconAlertCircle,
  IconArrowRight,
  IconArrowUpRight,
  IconBuildingStore,
  IconCalendarMonth,
  IconCalendarMonthFilled,
  IconCash,
  IconCheck,
  IconChecklist,
  IconChevronRight,
  IconClockHour4,
  IconDots,
  IconFilter,
  IconMapPin,
  IconPhone,
  IconReceipt,
  IconTargetArrow,
} from "@tabler/icons-react";
import { BOOKING_STATUS_LABEL, LEAD_SOURCE_LABEL, LEAD_STATUSES, LEAD_STATUS_LABEL, type BookingStatus, type LeadSource, type LeadStatus } from "@shared/domain";
import { api, type Page } from "@/lib/api";
import { useBranch } from "@/lib/hooks";
import { useDevice } from "@/lib/device";
import { useCan, useMe, useOrg } from "@/lib/session";
import { ago, date, money, moneyCompact, relativeDay, time } from "@/lib/format";
import type { Payment, Task } from "@/lib/types";
import { ColumnBars, Funnel, PillBars } from "@/components/charts";
import { HoverFill, IconAutoFocus, IconAutoFocusFilled, IconCamera, IconCameraFilled, IconPhotoEdit, IconPhotoEditFilled, IconPortrait, IconPortraitFilled, IconTripod, IconTripodFilled } from "@/components/studio-icons";
import type { Icon as NavIcon } from "@/layout/nav";
import { Avatar, AvatarStack, Badge, BOOKING_TONE, Card, CardLink, Dot, EmptyState, IconShape, LogoTile, MobileCard, Progress, PullToRefresh, Skeleton, SkeletonRows, Stat, StatusBadge, TONE_DOT, type ShapeTone } from "@/components/ui";

interface Kpis {
  // Optional: an API from before trends were added omits them.
  trends?: { leads: number[]; bookings: number[]; collected: number[]; shoots: number[] };
  deltas?: { leads: number | null; collected: number | null; bookings: number | null };
  newLeads: number | null;
  conversionRate: number | null;
  activeBookings: number;
  upcomingShoots: number;
  inPostProduction: number;
  galleriesPending: number;
  collectedThisMonth: number | null;
  outstanding: number | null;
  expensesThisMonth: number | null;
}

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function Dashboard() {
  const branchId = useBranch();
  const can = useCan();
  const { organization, membership } = useOrg();
  const sales = can("leads.read") && !membership.assignmentScoped;
  const finance = can("finance.read");

  // Widgets fetch independently so a slow one never blocks the rest.
  const kpis = useQuery({ queryKey: ["dash", "kpis", branchId], queryFn: () => api.get<{ data: Kpis }>("/dashboard/kpis", { branchId }).then((r) => r.data) });
  const k = kpis.data;
  const qc = useQueryClient();

  return (
    <PullToRefresh onRefresh={() => Promise.all([qc.invalidateQueries({ queryKey: ["dash"] }), qc.invalidateQueries({ queryKey: ["payments"] })])}>
    <div className="space-y-5">
      {/* Row 1 — insight, health, welcome */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
        <InsightCard k={k} className="lg:col-span-4" />
        {finance ? <CollectionHealthCard branchId={branchId} className="lg:col-span-4" /> : <SetupCard steps={organization.onboarding} className="lg:col-span-4" />}
        <WelcomeCard k={k} className="md:col-span-2 lg:col-span-4" />
      </div>

      {/* Row 2 — KPIs */}
      {/* Phones: KPI tiles scroll sideways, snapping tile by tile. */}
      <div className="grid grid-cols-1 gap-5 max-sm:no-scrollbar max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 sm:grid-cols-2 xl:grid-cols-4 max-sm:[&>*]:w-[80%] max-sm:[&>*]:shrink-0 max-sm:[&>*]:snap-start">
        {sales && <Stat loading={!k} label="New enquiries" value={k?.newLeads} delta={k?.deltas?.leads} hint="This month" trend={k?.trends?.leads} icon={<HoverFill outline={IconPortrait} solid={IconPortraitFilled} />} />}
        {finance && <Stat loading={!k} label="Collected" value={moneyCompact(k?.collectedThisMonth)} delta={k?.deltas?.collected} hint="This month" trend={k?.trends?.collected} icon={<IconCash />} tone="emerald" />}
        <Stat loading={!k} label="Upcoming shoots" value={k?.upcomingShoots} hint="Next 30 days" trend={k?.trends?.shoots} icon={<HoverFill outline={IconCamera} solid={IconCameraFilled} />} tone="sky" />
        <Stat loading={!k} label="In post-production" value={k?.inPostProduction} hint={`${k?.galleriesPending ?? 0} galleries pending`} icon={<HoverFill outline={IconPhotoEdit} solid={IconPhotoEditFilled} />} tone="amber" />
        {!sales && <Stat loading={!k} label="Active bookings" value={k?.activeBookings} hint="Confirmed to review" icon={<HoverFill outline={IconTripod} solid={IconTripodFilled} />} />}
        {!finance && sales && <Stat loading={!k} label="Win rate" value={k?.conversionRate != null ? `${k.conversionRate}%` : "—"} hint="Last 90 days" icon={<HoverFill outline={IconAutoFocus} solid={IconAutoFocusFilled} />} tone="emerald" />}
      </div>

      {/* Row 3 — charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {finance && <RevenueCard branchId={branchId} className="xl:col-span-8" />}
        {sales && <SourcesCard branchId={branchId} className={finance ? "xl:col-span-4" : "xl:col-span-6"} />}
        {!finance && <ScheduleCard branchId={branchId} className={sales ? "xl:col-span-6" : "xl:col-span-12"} />}
      </div>

      {/* Row 4 — payments table + activity */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {finance ? <RecentPaymentsCard branchId={branchId} className="xl:col-span-8" /> : <MyTasksCard className="xl:col-span-8" />}
        <ActivityCard branchId={branchId} className="xl:col-span-4" />
      </div>

      {/* Row 5 — schedule & follow-ups */}
      {finance && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <ScheduleCard branchId={branchId} className="xl:col-span-8" />
          <div className="space-y-5 xl:col-span-4">
            {sales && <FollowUpsCard branchId={branchId} />}
            <MyTasksCard />
          </div>
        </div>
      )}

      {sales && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <PipelineCard branchId={branchId} />
          {can("reports.view") && <BranchCard />}
        </div>
      )}
    </div>
    </PullToRefresh>
  );
}

// ─── Row 1 ───────────────────────────────────────────────────────────────────

function InsightCard({ k, className }: { k?: Kpis; className?: string }) {
  const d = k?.deltas?.collected ?? k?.deltas?.leads ?? null;
  const metric = k?.deltas?.collected != null ? "collections" : "enquiries";
  const month = date(new Date(new Date().setMonth(new Date().getMonth() - 1)), "MMMM");
  return (
    <div className={clsx("relative min-h-[236px] overflow-hidden classic:rounded-[22px] bg-brand-600 p-6 text-white classic:shadow-[0_20px_40px_-20px_rgb(var(--brand-600)/0.8)] teams:rounded-xl", className)}>
      {/* concentric line art */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" fill="none">
        <circle cx="300" cy="250" r="150" stroke="white" strokeOpacity=".28" />
        <circle cx="300" cy="250" r="105" stroke="white" strokeOpacity=".18" />
        <circle cx="150" cy="-40" r="120" stroke="white" strokeOpacity=".22" />
        <circle cx="70" cy="70" r="2" fill="white" />
        <circle cx="270" cy="30" r="2.5" fill="white" />
        <circle cx="360" cy="140" r="1.5" fill="white" />
      </svg>
      <div className="relative flex h-full flex-col">
        <div className="flex items-center justify-between">
          <span className="classic:rounded-full classic:border classic:border-white/50 classic:px-3 py-1 text-[12px] teams:rounded teams:bg-white/15 teams:px-2 teams:font-semibold">Insights</span>
          <Link to="/finance" className="flex classic:h-9 classic:w-9 items-center justify-center classic:rounded-full classic:border classic:border-white/50 transition classic:hover:bg-white/15 teams:h-8 teams:w-8 teams:rounded-md teams:bg-white/15 teams:hover:bg-white/25" aria-label="Open finance">
            <IconArrowUpRight size={17} />
          </Link>
        </div>
        <p className="mt-auto pt-10 font-display text-[23px] classic:font-light leading-snug tracking-tight teams:font-semibold">
          {k ? (
            d != null ? (
              <>
                Your {metric} have {d >= 0 ? "increased" : "decreased"} by {Math.abs(Math.round(d))}% since {month}
              </>
            ) : (
              <>You have {k.upcomingShoots} shoots lined up over the next 30 days</>
            )
          ) : (
            <span className="inline-block h-14 w-64 animate-pulse rounded-lg bg-white/20" />
          )}
        </p>
      </div>
    </div>
  );
}

interface Summary {
  invoiced: number;
  collected: number;
  outstanding: number;
  overdueAmount: number;
  overdueCount: number;
}

function CollectionHealthCard({ branchId, className }: { branchId: string | null; className?: string }) {
  const q = useQuery({ queryKey: ["finance", "summary", branchId], queryFn: () => api.get<{ data: Summary }>("/finance/summary", { branchId }).then((r) => r.data) });
  const s = q.data;
  const total = s?.invoiced || 1;
  const parts = s
    ? [
        { label: "Collected", value: s.collected, color: "bg-brand-600" },
        { label: "Due", value: s.outstanding - s.overdueAmount, color: "bg-orange-400" },
        { label: "Overdue", value: s.overdueAmount, color: "bg-ink-200" },
      ]
    : [];
  const pct = s ? Math.round((s.collected / total) * 100) : 0;
  return (
    <div className={clsx("card flex flex-col p-6", className)}>
      <h3 className="text-[17px] font-medium">Collection health</h3>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="font-display classic:text-[40px] classic:font-light leading-none tracking-tight text-ink-900 teams:text-[32px] teams:font-semibold">{s ? `${pct}%` : <Skeleton className="h-10 w-24" />}</div>
        <span className="classic:rounded-full bg-ink-100 classic:px-3 classic:py-1.5 text-[12px] text-ink-700 teams:rounded teams:px-2 teams:py-1 teams:font-semibold">{pct >= 80 ? "Healthy cash flow" : "Follow up on dues"}</span>
      </div>
      <div className="mt-5 flex gap-1.5">
        {parts.map((p) => <div key={p.label} className={clsx("h-2 rounded-full", p.color)} style={{ flex: Math.max(p.value, total * 0.04) }} />)}
        {!s && <Skeleton className="h-2 flex-1 rounded-full" />}
      </div>
      <div className="mt-2.5 flex gap-1.5 text-[12px] text-ink-500">
        {parts.map((p) => <span key={p.label} style={{ flex: Math.max(p.value, total * 0.04) }} className="truncate">{p.label}</span>)}
      </div>
      <p className="mt-auto pt-5 text-[12.5px] text-ink-500">
        Stay on top of receivables — <span className="text-ink-400">{s?.overdueCount ?? 0} invoices overdue</span>
      </p>
      <div className="mt-3 flex gap-2">
        <Link to="/finance?tab=invoices" className="pill hover:border-ink-300 hover:text-ink-900"><IconReceipt size={14} /> Overdue invoices</Link>
        <Link to="/finance?tab=payments" className="pill hover:border-ink-300 hover:text-ink-900"><IconCash size={14} /> Payments</Link>
      </div>
    </div>
  );
}

const SETUP = [
  ["organization", "Organization", "/settings"],
  ["branch", "Branch", "/team"],
  ["services", "Services", "/catalog"],
  ["packages", "Packages", "/catalog"],
  ["team", "Team", "/team"],
  ["import", "Customers", "/customers"],
] as const;

function SetupCard({ steps, className }: { steps: string; className?: string }) {
  const done = new Set(steps.split(","));
  const pct = Math.round((SETUP.filter(([k]) => done.has(k)).length / SETUP.length) * 100);
  return (
    <div className={clsx("card flex flex-col p-6", className)}>
      <h3 className="text-[17px] font-medium">Workspace setup</h3>
      <div className="mt-3 flex items-center justify-between">
        <p className="font-display classic:text-[40px] classic:font-light leading-none tracking-tight text-ink-900 teams:text-[32px] teams:font-semibold">{pct}%</p>
        <span className="classic:rounded-full bg-ink-100 classic:px-3 classic:py-1.5 text-[12px] text-ink-700 teams:rounded teams:px-2 teams:py-1 teams:font-semibold">{pct === 100 ? "All set" : "You're almost there!"}</span>
      </div>
      <div className="mt-5 flex gap-1.5">
        {SETUP.map(([k]) => <div key={k} className={clsx("h-2 flex-1 rounded-full", done.has(k) ? "bg-brand-600" : "bg-ink-200")} />)}
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        {SETUP.filter(([k]) => !done.has(k)).slice(0, 3).map(([k, label, to]) => (
          <Link key={k} to={to} className="pill hover:border-ink-300 hover:text-ink-900">{label} <IconChevronRight size={13} /></Link>
        ))}
      </div>
    </div>
  );
}

function WelcomeCard({ k, className }: { k?: Kpis; className?: string }) {
  const { data: me } = useMe();
  const can = useCan();
  const tiles = [
    can("leads.create") && { to: "/leads?new=1", icon: IconPortrait, solid: IconPortraitFilled, title: "New enquiry", sub: "Capture a lead", tone: "pink" },
    can("bookings.create") && { to: "/bookings/new", icon: IconCamera, solid: IconCameraFilled, title: "New booking", sub: "Hold a date", tone: "sky" },
    { to: "/calendar", icon: IconCalendarMonth, solid: IconCalendarMonthFilled, title: "Calendar", sub: `${k?.upcomingShoots ?? "…"} upcoming`, tone: "amber" },
  ].filter(Boolean) as { to: string; icon: NavIcon; solid: NavIcon; title: string; sub: string; tone: ShapeTone }[];
  return (
    <div className={clsx("card flex flex-col p-6 max-md:p-5", className)}>
      <p className="flex items-center gap-2 text-[12.5px] text-ink-500"><Dot className="bg-emerald-500" pulse /> {date(new Date(), "EEEE, d MMMM")}</p>
      <h2 className="mt-2 text-[26px] font-medium leading-tight">
        {greeting()}, {me?.user.name.split(" ")[0]}!
      </h2>
      <p className="mt-1 text-[13px] text-ink-500">How can we help your studio today?</p>
      <div className="mt-auto grid grid-cols-3 gap-2.5 pt-5 max-md:gap-2">
        {tiles.slice(0, 3).map((t) => (
          <Link key={t.to} to={t.to} data-ripple className="card-interactive group min-w-0 rounded-2xl border border-ink-200/70 bg-surface/80 p-3 max-md:p-2.5">
            <span className="flex items-start justify-between">
              <IconShape tone={t.tone} size="sm"><HoverFill outline={t.icon} solid={t.solid} /></IconShape>
              <IconArrowUpRight size={15} className="text-ink-300 opacity-0 transition duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink-600 group-hover:opacity-100 touch:hidden" aria-hidden />
            </span>
            {/* Phones: let short labels wrap to two lines instead of cutting them off. */}
            <p className="mt-2.5 truncate text-[12.5px] font-semibold text-ink-900 max-md:line-clamp-2 max-md:whitespace-normal max-md:leading-tight">{t.title}</p>
            <p className="truncate text-[11px] text-ink-500 max-md:mt-0.5 max-md:line-clamp-2 max-md:whitespace-normal max-md:leading-snug">{t.sub}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ─── Charts ──────────────────────────────────────────────────────────────────

function RevenueCard({ branchId, className }: { branchId: string | null; className?: string }) {
  const q = useQuery({ queryKey: ["dash", "revenue", branchId], queryFn: () => api.get<{ data: { label: string; revenue: number; expenses: number }[] }>("/dashboard/revenue", { branchId }).then((r) => r.data) });
  const rev = q.data?.reduce((s, m) => s + m.revenue, 0) ?? 0;
  const exp = q.data?.reduce((s, m) => s + m.expenses, 0) ?? 0;
  const last = q.data?.at(-1);
  const prev = q.data?.at(-2);
  const growth = last && prev?.revenue ? ((last.revenue - prev.revenue) / prev.revenue) * 100 : null;
  return (
    <Card
      className={className}
      title={
        <span className="flex items-center gap-2">
          Revenue growth
          {growth != null && <span className={clsx("classic:rounded-full classic:px-2 py-0.5 text-[11.5px] font-semibold teams:rounded teams:px-1.5", growth >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>{growth >= 0 ? "+" : ""}{growth.toFixed(1)}%</span>}
        </span>
      }
      description="Cash collected per month"
      action={
        <div className="flex gap-5 text-right">
          <div><p className="text-[11.5px] text-ink-500">6-mo collected</p><p className="font-display text-[17px] classic:font-medium tabular-nums text-ink-900 teams:font-semibold">{moneyCompact(rev)}</p></div>
          <div className="hidden sm:block"><p className="text-[11.5px] text-ink-500">Net margin</p><p className={clsx("font-display text-[17px] classic:font-medium tabular-nums teams:font-semibold", rev - exp >= 0 ? "text-emerald-600" : "text-rose-600")}>{rev ? Math.round(((rev - exp) / rev) * 100) : 0}%</p></div>
        </div>
      }
    >
      {q.data ? (
        <PillBars data={q.data.map((m) => ({ label: m.label, value: m.revenue }))} format={moneyCompact} sub={(i) => `Expenses ${moneyCompact(q.data![i].expenses)}`} height={250} />
      ) : (
        <Skeleton className="h-[250px] rounded-2xl" />
      )}
    </Card>
  );
}

interface Pipeline {
  byStatus: { status: string; count: number; value: number }[];
  bySource: { source: string; count: number }[];
  followUps: { id: string; name: string; eventType: string; nextFollowUp: string; priority: string; phone: string | null }[];
}
const usePipeline = (branchId: string | null) =>
  useQuery({ queryKey: ["dash", "pipeline", branchId], queryFn: () => api.get<{ data: Pipeline }>("/dashboard/pipeline", { branchId }).then((r) => r.data) });

function SourcesCard({ branchId, className }: { branchId: string | null; className?: string }) {
  const q = usePipeline(branchId);
  const src = (q.data?.bySource ?? []).slice(0, 4);
  const total = q.data?.bySource.reduce((s, x) => s + x.count, 0) || 1;
  const items = src.map((s) => ({ label: LEAD_SOURCE_LABEL[s.source as LeadSource] ?? s.source, value: Math.round((s.count / total) * 100) }));
  return (
    <Card className={className} title="Enquiry sources" description="Share of leads · 6 months" action={<span className="pill h-8">6 months</span>}>
      {q.isLoading ? <Skeleton className="h-[220px] rounded-2xl" /> : !items.length ? <EmptyState title="No enquiries yet" /> : <ColumnBars items={items} marker={items[0]?.label} height={210} />}
    </Card>
  );
}

// ─── Tables & lists ──────────────────────────────────────────────────────────

function RecentPaymentsCard({ branchId, className }: { branchId: string | null; className?: string }) {
  const { isMobile } = useDevice();
  const q = useQuery({ queryKey: ["payments", "recent", branchId], queryFn: () => api.get<Page<Payment>>("/payments", { branchId, limit: 6 }).then((r) => r.data) });
  const first = q.data?.at(-1);
  const lastP = q.data?.[0];
  return (
    <Card
      className={className}
      title="Payment history"
      description={first && lastP ? `${date(first.paidAt, "d MMM yyyy")} – ${date(lastP.paidAt, "d MMM yyyy")}` : "Latest receipts"}
      action={<CardLink to="/finance?tab=payments">View all</CardLink>}
      bodyClassName="px-3 pb-3"
    >
      {q.isLoading ? (
        <SkeletonRows rows={5} />
      ) : !q.data?.length ? (
        <EmptyState icon={<IconCash />} title="No payments yet" />
      ) : isMobile ? (
        <ul className="divide-y divide-ink-100">
          {q.data.map((p) => (
            <li key={p.id}>
              <MobileCard
                to={p.booking ? `/bookings/${p.booking.id}` : undefined}
                className="rounded-2xl px-3 py-3"
                leading={<LogoTile name={p.customer?.name ?? "?"} />}
                title={p.customer?.name}
                subtitle={`${date(p.paidAt, "d MMM")}, ${time(p.paidAt)} · ${p.kind.charAt(0) + p.kind.slice(1).toLowerCase()} · ${p.method.replace("_", " ")}`}
                aside={<p className="text-[14px] font-medium tabular-nums text-emerald-700">+{money(p.amount)}</p>}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <tbody>
              {q.data.map((p) => (
                <tr key={p.id}>
                  <td className="table-cell">
                    <div className="flex items-center gap-3">
                      <LogoTile name={p.customer?.name ?? "?"} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink-900">{p.customer?.name}</p>
                        <p className="text-[11.5px] text-ink-400">{p.invoice?.number}</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell text-ink-500">{date(p.paidAt, "d MMM")}, {time(p.paidAt)}</td>
                  <td className="table-cell"><Badge variant="outline" tone="green">Completed</Badge></td>
                  <td className="table-cell"><span className="pill h-7 text-[12px]">{p.kind.charAt(0) + p.kind.slice(1).toLowerCase()} · {p.method.replace("_", " ")}</span></td>
                  <td className="table-cell text-right font-medium text-ink-900">+{money(p.amount)}</td>
                  <td className="table-cell w-10 text-right">
                    {p.booking && <Link to={`/bookings/${p.booking.id}`} className="inline-flex h-8 w-8 items-center justify-center classic:rounded-full classic:text-ink-400 classic:hover:bg-surface classic:hover:text-ink-800 teams:rounded-md teams:text-ink-500 teams:hover:bg-ink-100 teams:hover:text-ink-900" aria-label="Open booking"><IconDots size={16} /></Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

interface ActivityItem {
  id: string;
  kind: "booking" | "lead" | "payment";
  actor: string;
  text: string;
  status: string;
  href: string;
  at: string;
}
const KIND_ICON = { booking: IconCamera, lead: IconTargetArrow, payment: IconCash };
const KIND_TONE = { booking: "bg-sky-50 text-sky-600", lead: "bg-pink-50 text-pink-600", payment: "bg-emerald-50 text-emerald-600" };

function ActivityCard({ branchId, className }: { branchId: string | null; className?: string }) {
  const q = useQuery({ queryKey: ["dash", "activity", branchId], queryFn: () => api.get<{ data: ActivityItem[] }>("/dashboard/activity", { branchId }).then((r) => r.data), refetchInterval: 60_000, retry: false });
  return (
    <Card className={className} title="Activity" description="Across your workspace" action={<span className="pill h-7 gap-1.5 text-[11.5px] text-emerald-700"><Dot className="bg-emerald-500" pulse /> Live</span>} bodyClassName="px-3 pb-3">
      {q.isLoading ? (
        <SkeletonRows rows={5} />
      ) : !q.data?.length ? (
        <EmptyState icon={<IconActivity />} title="No recent activity" />
      ) : (
        <ol className="max-h-[440px] overflow-y-auto scrollbar-thin">
          {q.data.map((a) => {
            const Icon = KIND_ICON[a.kind];
            return (
              <li key={a.id}>
                <Link to={a.href} className="flex gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-ink-100/60">
                  <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", KIND_TONE[a.kind])}><Icon size={16} /></span>
                  <span className="min-w-0 flex-1 text-[12.5px] leading-snug">
                    <span className="font-semibold text-ink-900">{a.actor}</span>{" "}
                    <span className="text-ink-600">{a.kind === "booking" ? a.text.replace(a.status, BOOKING_STATUS_LABEL[a.status as BookingStatus]?.toLowerCase() ?? a.status) : a.text}</span>
                    <span className="mt-0.5 block text-[11px] text-ink-400">{ago(a.at)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

interface ScheduleEvent {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  booking: { id: string; number: string; title: string; status: string; customer: { name: string }; branch: { code: string }; assignments: { membership: { user: { name: string } } }[] };
}

function ScheduleCard({ branchId, className }: { branchId: string | null; className?: string }) {
  const q = useQuery({ queryKey: ["dash", "schedule", branchId], queryFn: () => api.get<{ data: ScheduleEvent[] }>("/dashboard/schedule", { branchId }).then((r) => r.data) });
  return (
    <Card className={className} title="Upcoming shoots" description="Next confirmed events" action={<CardLink to="/calendar">Calendar</CardLink>} bodyClassName="px-3 pb-3">
      {q.isLoading ? (
        <SkeletonRows rows={4} />
      ) : !q.data?.length ? (
        <EmptyState icon={<IconCamera />} title="Nothing scheduled" description="Confirmed shoots will appear here." />
      ) : (
        <ul>
          {q.data.map((e) => {
            const d = new Date(e.startsAt);
            return (
              <li key={e.id}>
                <Link to={`/bookings/${e.booking.id}`} className="group flex items-center gap-4 rounded-2xl px-3 py-3 transition hover:bg-ink-100/60">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-ink-200/70 bg-surface">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-brand-600">{date(d, "MMM")}</span>
                    <span className="font-display text-xl classic:font-medium leading-none text-ink-900 teams:font-semibold">{date(d, "d")}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", TONE_DOT[BOOKING_TONE[e.booking.status as BookingStatus]])} />
                      <p className="truncate text-[14px] font-medium text-ink-900">{e.booking.title}</p>
                      <span className="hidden shrink-0 text-[12px] text-ink-400 sm:inline">· {e.name}</span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[12px] text-ink-500">
                      <span className="flex items-center gap-1"><IconClockHour4 size={13} />{relativeDay(d)}, {time(e.startsAt)}</span>
                      {e.venue && <span className="flex items-center gap-1 truncate"><IconMapPin size={13} />{e.venue}</span>}
                    </p>
                  </div>
                  <div className="hidden items-center gap-3 md:flex">
                    {e.booking.assignments.length ? <AvatarStack names={e.booking.assignments.map((a) => a.membership.user.name)} /> : <Badge tone="amber">Unassigned</Badge>}
                    <span className="pill h-7 text-[11.5px]">{e.booking.branch.code}</span>
                  </div>
                  <IconArrowRight size={16} className="text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-700" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function FollowUpsCard({ branchId }: { branchId: string | null }) {
  const q = usePipeline(branchId);
  return (
    <Card title="Follow-ups due" action={<CardLink to="/leads">Leads</CardLink>} bodyClassName="px-3 pb-3">
      {q.isLoading ? (
        <SkeletonRows rows={3} />
      ) : !q.data?.followUps.length ? (
        <EmptyState icon={<IconCheck />} title="All caught up" />
      ) : (
        <ul>
          {q.data.followUps.map((l) => {
            const overdue = new Date(l.nextFollowUp) < new Date(new Date().setHours(0, 0, 0, 0));
            return (
              <li key={l.id}>
                <Link to={`/leads?lead=${l.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-ink-100/60">
                  <Avatar name={l.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink-900">{l.name}</p>
                    <p className={clsx("flex items-center gap-1 text-[11.5px]", overdue ? "font-medium text-rose-600" : "text-ink-500")}>
                      {overdue ? <IconAlertCircle size={12} /> : <IconPhone size={12} />}
                      {l.eventType} · {relativeDay(l.nextFollowUp)}
                    </p>
                  </div>
                  <StatusBadge status={l.priority} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function MyTasksCard({ className }: { className?: string }) {
  const q = useQuery({ queryKey: ["tasks", "mine-open"], queryFn: () => api.get<{ data: Task[] }>("/tasks", { scope: "mine", status: "TODO,IN_PROGRESS" }).then((r) => r.data) });
  return (
    <Card className={className} title="My tasks" action={<CardLink to="/tasks">All tasks</CardLink>} bodyClassName="px-3 pb-3">
      {q.isLoading ? (
        <SkeletonRows rows={3} />
      ) : !q.data?.length ? (
        <EmptyState icon={<IconChecklist />} title="No open tasks" />
      ) : (
        <ul>
          {q.data.slice(0, 6).map((t) => {
            const overdue = t.dueDate && new Date(t.dueDate) < new Date();
            return (
              <li key={t.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-ink-100/60">
                <span className={clsx("h-[18px] w-[18px] shrink-0 rounded-full border-2", t.priority === "HIGH" ? "border-rose-400" : t.priority === "MEDIUM" ? "border-amber-400" : "border-ink-300")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-ink-800">{t.title}</p>
                  <p className={clsx("text-[11.5px]", overdue ? "font-medium text-rose-600" : "text-ink-500")}>{t.dueDate ? `Due ${relativeDay(t.dueDate).toLowerCase()}` : "No due date"}</p>
                </div>
                {t.booking && <Link to={`/bookings/${t.booking.id}`} className="pill h-7 text-[11.5px] hover:text-ink-900">{t.booking.number}</Link>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function PipelineCard({ branchId }: { branchId: string | null }) {
  const q = usePipeline(branchId);
  const byStatus = Object.fromEntries((q.data?.byStatus ?? []).map((s) => [s.status, s]));
  const open = LEAD_STATUSES.filter((s) => !["WON", "LOST"].includes(s));
  const openValue = open.reduce((s, st) => s + (byStatus[st]?.value ?? 0), 0);
  return (
    <Card title="Sales pipeline" description={q.data ? `${moneyCompact(openValue)} in open pipeline value` : "Open enquiries by stage"} icon={<IconFilter />} action={<CardLink to="/leads">Board</CardLink>}>
      {q.isLoading ? <SkeletonRows rows={5} className="p-0" /> : <Funnel steps={open.map((s) => ({ label: LEAD_STATUS_LABEL[s as LeadStatus], value: byStatus[s]?.count ?? 0, sub: moneyCompact(byStatus[s]?.value ?? 0) }))} />}
    </Card>
  );
}

function BranchCard() {
  const q = useQuery({ queryKey: ["dash", "branches"], queryFn: () => api.get<{ data: { id: string; name: string; code: string; revenue: number; activeBookings: number; conversion: number }[] }>("/dashboard/branches").then((r) => r.data) });
  const top = Math.max(1, ...(q.data?.map((b) => b.revenue) ?? [1]));
  return (
    <Card title="Branch leaderboard" description="Collected year to date" icon={<IconBuildingStore />} bodyClassName="px-3 pb-3">
      {q.isLoading ? (
        <SkeletonRows rows={3} />
      ) : (
        <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <th className="table-head">Branch</th>
              <th className="table-head">Collected</th>
              <th className="table-head text-right max-sm:hidden">Active</th>
              <th className="table-head text-right">Win rate</th>
            </tr>
          </thead>
          <tbody>
            {q.data?.map((b, i) => (
              <tr key={b.id}>
                <td className="table-cell">
                  <div className="flex items-center gap-3">
                    <span className={clsx("flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-semibold", i === 0 ? "classic:bg-ink-900 classic:text-ink-50 teams:bg-brand-600 teams:text-white" : "bg-ink-100 classic:text-ink-500 teams:text-ink-600")}>{i + 1}</span>
                    <div>
                      <p className="font-medium text-ink-900">{b.name}</p>
                      <p className="text-[11px] text-ink-400">{b.code}</p>
                    </div>
                  </div>
                </td>
                <td className="table-cell">
                  <p className="font-medium text-ink-900">{money(b.revenue)}</p>
                  <Progress value={(b.revenue / top) * 100} className="mt-1.5 w-28 max-sm:w-20" />
                </td>
                <td className="table-cell text-right max-sm:hidden">{b.activeBookings}</td>
                <td className="table-cell text-right"><Badge tone={b.conversion >= 50 ? "green" : "amber"}>{b.conversion}%</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </Card>
  );
}
