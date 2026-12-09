import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { IconHeart, IconPhoto } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { date } from "@/lib/format";
import type { Gallery } from "@/lib/types";
import { EmptyState, ErrorState, PageHeader, Pagination, Progress, SearchInput, Segmented, Skeleton, StatusBadge, usePagination } from "@/components/ui";

const FILTERS = [
  { value: "", label: "All" },
  { value: "PROCESSING", label: "Processing" },
  { value: "PROOFING", label: "Client proofing" },
  { value: "PUBLISHED", label: "Delivered" },
] as const;

export default function Galleries() {
  const [status, setStatus] = useState<"" | "PROCESSING" | "PROOFING" | "PUBLISHED">("");
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 250);
  const list = useQuery({ queryKey: ["galleries", status, q], queryFn: () => api.get<{ data: Gallery[] }>("/galleries", { status, q }).then((r) => r.data) });
  const paging = usePagination(list.data ?? [], { pageSize: 12, remember: false, resetKey: `${status}|${q}` });

  return (
    <div>
      <PageHeader icon={<IconPhoto />} title="Galleries" description="Proofing, selection and final delivery" />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search gallery or client…" className="w-full sm:w-72" />
        <div className="max-w-full overflow-x-auto no-scrollbar max-md:w-full">
          <Segmented value={status} onChange={setStatus} options={FILTERS.map((f) => ({ ...f }))} />
        </div>
      </div>

      {list.error ? (
        <ErrorState error={list.error} />
      ) : list.isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-[4/3] rounded-xl" />)}</div>
      ) : !list.data?.length ? (
        <div className="card"><EmptyState icon={<IconPhoto />} title="No galleries" description="A gallery is created once a shoot moves to editing." /></div>
      ) : (
        <>
        <div className="grid gap-5 max-md:gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {paging.pageRows.map((g) => (
            <Link key={g.id} to={`/galleries/${g.id}`} className="card group overflow-hidden transition hover:shadow-pop active:scale-[0.99]">
              <div className="relative aspect-[3/2] overflow-hidden bg-ink-100">
                {g.coverUrl && <img src={g.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
                <div className="absolute left-3 top-3"><StatusBadge status={g.status} /></div>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3 text-xs font-medium text-white">
                  {g._count.assets} photos
                  {g.status !== "PROCESSING" && <span className="ml-2 inline-flex items-center gap-1"><IconHeart size={12} />{g.selectedCount} selected</span>}
                </div>
              </div>
              <div className="p-4">
                <p className="truncate font-medium text-ink-900">{g.title}</p>
                <p className="mt-0.5 text-xs text-ink-500">{g.customer.name} · {g.booking.number}</p>
                {g.status === "PROOFING" && g.selectionLimit ? (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px] text-ink-500"><span>Client selection</span><span>{g.selectedCount}/{g.selectionLimit}</span></div>
                    <Progress value={(g.selectedCount / g.selectionLimit) * 100} tone="amber" />
                  </div>
                ) : g.publishedAt ? (
                  <p className="mt-3 text-[11px] text-ink-500">Delivered {date(g.publishedAt)} · link expires {date(g.expiresAt)}</p>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
        {paging.pageCount > 1 && <div className="card mt-5 overflow-hidden"><Pagination state={paging} noun="galleries" sizes={false} className="!border-t-0" /></div>}
        </>
      )}
    </div>
  );
}
