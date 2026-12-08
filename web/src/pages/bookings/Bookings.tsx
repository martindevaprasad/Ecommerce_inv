import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { IconArchive, IconCalendarEvent, IconCalendarPlus } from "@tabler/icons-react";
import { api, type Page } from "@/lib/api";
import { useBranch, useDebounced, useParam } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { date, money, relativeDay } from "@/lib/format";
import type { BookingListItem } from "@/lib/types";
import { AvatarStack, Badge, BookingStatusBadge, Button, EmptyState, ErrorState, LoadMoreFooter, MobileCard, PageHeader, Progress, PullToRefresh, ResponsiveTable, SearchInput, Segmented, SkeletonRows } from "@/components/ui";

// Lifecycle groups keep the filter bar short while statuses stay granular.
const GROUPS = {
  all: { label: "All", statuses: "" },
  pipeline: { label: "Pipeline", statuses: "DRAFT,TENTATIVE,QUOTED" },
  upcoming: { label: "Confirmed", statuses: "CONFIRMED,SCHEDULED" },
  shooting: { label: "Shooting", statuses: "IN_PROGRESS" },
  post: { label: "Post-production", statuses: "EDITING,AWAITING_SELECTION,CLIENT_REVIEW" },
  done: { label: "Delivered", statuses: "DELIVERED,COMPLETED" },
  cancelled: { label: "Cancelled", statuses: "CANCELLED" },
} as const;
type Group = keyof typeof GROUPS;

const paidPct = (b: BookingListItem) => (b.totalAmount && b.paid != null ? (b.paid / b.totalAmount) * 100 : null);

export default function Bookings() {
  const branchId = useBranch();
  const can = useCan();
  const navigate = useNavigate();
  const [group, setGroup] = useParam("status", "all");
  const [archived, setArchived] = useParam("archived");
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 250);
  const statuses = GROUPS[group as Group]?.statuses ?? "";

  const list = useInfiniteQuery({
    queryKey: ["bookings", branchId, q, statuses, archived],
    queryFn: ({ pageParam }) => api.get<Page<BookingListItem> & { statusCounts: Record<string, number> }>("/bookings", { branchId, q, status: statuses, archived: archived ? 1 : undefined, cursor: pageParam, limit: 30 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.pagination.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  const counts = list.data?.pages[0]?.statusCounts ?? {};
  const countFor = (g: Group) => (g === "all" ? Object.values(counts).reduce((s, n) => s + n, 0) : GROUPS[g].statuses.split(",").reduce((s, st) => s + (counts[st] ?? 0), 0));

  return (
    <PullToRefresh onRefresh={() => list.refetch()}>
      <PageHeader
        icon={<IconCalendarEvent />}
        title="Bookings"
        description="Every shoot from tentative hold to final delivery"
        actions={can("bookings.create") && <Link to="/bookings/new" className="max-md:hidden"><Button variant="primary" icon={<IconCalendarPlus size={16} />}>New booking</Button></Link>}
      />
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink-100 p-3 lg:flex-row lg:items-center">
          <div className="overflow-x-auto scrollbar-thin">
            <Segmented value={group as Group} onChange={setGroup} options={(Object.keys(GROUPS) as Group[]).map((g) => ({ value: g, label: GROUPS[g].label, count: list.data ? countFor(g) : undefined }))} />
          </div>
          <div className="flex items-center gap-2 lg:ml-auto">
            <Button variant={archived ? "subtle" : "ghost"} aria-pressed={!!archived} className="shrink-0" icon={<IconArchive size={15} />} onClick={() => setArchived(archived ? null : "1")}>Archived</Button>
            <SearchInput value={search} onChange={setSearch} placeholder="Search title, number, customer…" className="w-full lg:w-72" />
          </div>
        </div>
        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isLoading ? (
          <SkeletonRows rows={10} />
        ) : !rows.length ? (
          <EmptyState icon={<IconCalendarEvent />} title="No bookings here" description="Try another filter or create a booking." />
        ) : (
          <ResponsiveTable
            rows={rows}
            rowKey={(b) => b.id}
            onRowClick={(b) => navigate(`/bookings/${b.id}`)}
            rowClassName="group cursor-pointer hover:bg-ink-50"
            minWidth="xl:min-w-[900px]"
            columns={[
              {
                key: "booking",
                header: "Booking",
                cell: (b) => (
                  <>
                    <p className="font-medium text-ink-900 group-hover:text-brand-700">{b.title}</p>
                    <p className="flex items-center gap-1.5 text-xs text-ink-500">
                      {b.number} <Badge className="!px-1 !py-0 text-[10px]">{b.branch.code}</Badge>
                    </p>
                  </>
                ),
              },
              {
                key: "customer",
                header: "Customer",
                cell: (b) => (
                  <>
                    <p className="text-ink-800">{b.customer.name}</p>
                    <p className="text-xs text-ink-500">{b.customer.phone}</p>
                  </>
                ),
              },
              {
                key: "date",
                header: "Event date",
                cell: (b) => {
                  const first = b.events[0];
                  const upcoming = first && new Date(first.startsAt) > new Date();
                  return first ? (
                    <>
                      <p className={upcoming ? "font-medium text-ink-900" : "text-ink-600"}>{upcoming ? relativeDay(first.startsAt) : date(first.startsAt)}</p>
                      <p className="max-w-[200px] truncate text-xs text-ink-500">
                        {b.events.length > 1 ? `${b.events.length} events · ` : ""}
                        {first.venue}
                      </p>
                    </>
                  ) : "—";
                },
              },
              { key: "team", header: "Team", priority: 3, cell: (b) => (b.assignments.length ? <AvatarStack names={b.assignments.map((a) => a.membership.user.name)} /> : <span className="text-xs text-amber-600">Unassigned</span>) },
              { key: "status", header: "Status", cell: (b) => <BookingStatusBadge status={b.status} /> },
              {
                key: "payment",
                header: "Payment",
                className: "text-right",
                cell: (b) => {
                  const pct = paidPct(b);
                  return b.totalAmount != null ? (
                    <>
                      <p className="font-medium tabular-nums text-ink-900">{money(b.totalAmount)}</p>
                      {pct != null && (
                        <div className="mt-1 flex items-center justify-end gap-2">
                          <Progress value={pct} tone={pct >= 100 ? "emerald" : "brand"} className="w-20" />
                          <span className="w-9 text-right text-[11px] text-ink-500">{Math.round(pct)}%</span>
                        </div>
                      )}
                    </>
                  ) : <span className="text-ink-400">—</span>;
                },
              },
            ]}
            card={(b) => {
              const first = b.events[0];
              const upcoming = first && new Date(first.startsAt) > new Date();
              const pct = paidPct(b);
              return (
                <MobileCard
                  title={b.title}
                  subtitle={<>{b.customer.name}{first && <> · <span className={upcoming ? "font-medium text-ink-700" : undefined}>{upcoming ? relativeDay(first.startsAt) : date(first.startsAt)}</span></>}</>}
                  aside={<BookingStatusBadge status={b.status} />}
                >
                  <div className="flex items-center justify-between gap-3 text-[12.5px] text-ink-500">
                    <span className="truncate">{b.number} · {b.branch.code}{first?.venue ? ` · ${first.venue}` : ""}</span>
                    {b.totalAmount != null && (
                      <span className="flex shrink-0 items-center gap-2">
                        {pct != null && <Progress value={pct} tone={pct >= 100 ? "emerald" : "brand"} className="w-12" />}
                        <span className="font-medium tabular-nums text-ink-800">{money(b.totalAmount)}</span>
                      </span>
                    )}
                  </div>
                </MobileCard>
              );
            }}
          />
        )}
        {!!rows.length && (
          <LoadMoreFooter shown={rows.length} total={list.data?.pages[0]?.total} noun="bookings" hasNext={list.hasNextPage} loading={list.isFetchingNextPage} onLoadMore={() => list.fetchNextPage()} />
        )}
      </div>
    </PullToRefresh>
  );
}
