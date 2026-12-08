import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { IconArrowLeft, IconChevronLeft, IconChevronRight, IconCloudUpload, IconDownload, IconHeart, IconHeartFilled, IconMessage, IconPhoto, IconSend, IconTrash, IconX } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useAction, useBreadcrumb } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { uploadToGallery, type UploadProgress } from "@/lib/upload";
import { ConfirmModal } from "@/components/ConfirmModal";
import { bytes, date } from "@/lib/format";
import { BookingStatusBadge, Button, ErrorState, PageHeader, Progress, Segmented, Skeleton, StatusBadge } from "@/components/ui";

interface Asset {
  id: string;
  fileName: string;
  previewUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  status: string;
  selected: boolean;
  comment: string | null;
  /** True when the original file is in object storage (not a placeholder). */
  stored?: boolean;
  hasPreview?: boolean;
}
interface Detail {
  id: string;
  title: string;
  status: string;
  selectionLimit: number | null;
  publishedAt: string | null;
  expiresAt: string | null;
  customer: { id: string; name: string; email: string | null };
  booking: { id: string; number: string; title: string; status: string };
  assets: Asset[];
  /** "direct" when object storage is configured; "placeholder" otherwise. */
  storage?: "direct" | "placeholder";
}

export default function GalleryDetail() {
  const { id } = useParams();
  const can = useCan();
  const qc = useQueryClient();
  const key = ["gallery", id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<{ data: Detail }>(`/galleries/${id}`).then((r) => r.data) });
  useBreadcrumb(q.data?.title);
  const [filter, setFilter] = useState<"all" | "selected" | "comments">("all");
  const [lightbox, setLightbox] = useState<number | null>(null);
  const swipeX = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const publish = useAction((mode: "PROOFING" | "PUBLISHED") => api.post(`/galleries/${id}/publish`, { mode }), {
    success: "Gallery updated — client notified",
    invalidate: [key, ["galleries"], ["booking"], ["bookings"], ["dash"]],
  });

  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const upload = useAction((files: File[]) => uploadToGallery(id!, files, setProgress).finally(() => setProgress(null)), {
    invalidate: [key, ["galleries"]],
    onSuccess: (r) => {
      const notes = [r.rejected && `${r.rejected} skipped (not a photo)`, r.failed && `${r.failed} failed to upload — try those again`, r.mode === "placeholder" && "Storage isn't connected yet, so sample images were added instead"].filter(Boolean).join(" · ");
      (r.failed && !r.accepted ? toast.error : toast.success)(`${r.accepted} photo${r.accepted === 1 ? "" : "s"} added`, notes || undefined);
    },
  });
  const [removing, setRemoving] = useState<Asset | null>(null);
  const remove = useAction(() => api.delete(`/galleries/${id}/assets/${removing!.id}`), { success: "Photo deleted", invalidate: [key, ["galleries"]], onSuccess: () => { setRemoving(null); setLightbox(null); } });
  const download = useAction((a: Asset) => api.get<{ data: { url: string } }>(`/galleries/${id}/assets/${a.id}/download`).then((r) => { window.open(r.data.url, "_blank", "noopener"); }));

  // Optimistic favourite toggle — the most frequent action in proofing.
  const toggle = async (a: Asset) => {
    qc.setQueryData<Detail>(key, (d) => d && { ...d, assets: d.assets.map((x) => (x.id === a.id ? { ...x, selected: !x.selected } : x)) });
    try {
      await api.patch(`/galleries/${id}/assets/${a.id}`, { selected: !a.selected });
    } catch (e) {
      qc.invalidateQueries({ queryKey: key });
      toast.error("Couldn't update", (e as Error).message);
    }
  };

  const g = q.data;
  const assets = g?.assets.filter((a) => (filter === "selected" ? a.selected : filter === "comments" ? a.comment : true)) ?? [];

  useEffect(() => {
    if (lightbox === null) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") setLightbox((i) => (i === null ? i : Math.min(i + 1, assets.length - 1)));
      if (e.key === "ArrowLeft") setLightbox((i) => (i === null ? i : Math.max(i - 1, 0)));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [lightbox, assets.length]);

  if (q.error) return <ErrorState error={q.error} />;
  if (!g) return <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="aspect-square" />)}</div>;

  const selected = g.assets.filter((a) => a.selected).length;
  const processing = g.assets.filter((a) => a.status === "PROCESSING").length;
  const total = g.assets.reduce((s, a) => s + a.sizeBytes, 0);
  const current = lightbox !== null ? assets[lightbox] : null;

  return (
    <div>
      <Link to="/galleries" className="mb-4 hidden items-center gap-1 text-sm text-ink-500 hover:text-ink-800 xl:inline-flex"><IconArrowLeft size={16} /> Galleries</Link>
      <PageHeader
        title={<span className="flex items-center gap-3">{g.title} <StatusBadge status={g.status} /></span>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Link to={`/customers/${g.customer.id}`} className="hover:underline">{g.customer.name}</Link> ·
            <Link to={`/bookings/${g.booking.id}`} className="hover:underline">{g.booking.number}</Link>
            <BookingStatusBadge status={g.booking.status} />
          </span>
        }
        actions={
          <>
            {can("media.upload") && (
              <>
                <input ref={fileRef} type="file" multiple accept="image/*,.cr3,.arw,.nef,.dng" className="hidden" onChange={(e) => { if (e.target.files?.length) upload.mutate([...e.target.files]); e.target.value = ""; }} />
                <Button icon={<IconCloudUpload size={16} />} loading={upload.isPending} onClick={() => fileRef.current?.click()}>{progress ? `Uploading ${progress.done}/${progress.total}` : "Upload"}</Button>
              </>
            )}
            {can("media.publish") && g.status === "PROCESSING" && (
              <Button variant="primary" icon={<IconSend size={16} />} disabled={!!processing} loading={publish.isPending} onClick={() => publish.mutate("PROOFING")}>Send for selection</Button>
            )}
            {can("media.publish") && g.status === "PROOFING" && (
              <Button variant="primary" icon={<IconSend size={16} />} loading={publish.isPending} onClick={() => publish.mutate("PUBLISHED")}>Deliver final gallery</Button>
            )}
          </>
        }
      />

      {progress && (
        <div className="card mb-4 p-3.5" role="status" aria-live="polite">
          <p className="mb-2 flex justify-between text-[13px] text-ink-600"><span>Uploading photos — keep this tab open</span><span className="tabular-nums">{progress.done} of {progress.total}</span></p>
          <Progress value={progress.total ? (progress.done / progress.total) * 100 : 0} />
        </div>
      )}
      {g.storage === "placeholder" && can("media.upload") && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">Photo storage isn't connected yet, so uploads add sample images instead of your files. An owner can connect S3 or Cloudflare R2 in Settings → Integrations.</p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card p-3.5"><p className="text-xs text-ink-500">Photos</p><p className="font-display text-xl font-bold">{g.assets.length}</p></div>
        <div className="card p-3.5"><p className="text-xs text-ink-500">Client selected</p><p className="font-display text-xl font-bold">{selected}{g.selectionLimit ? <span className="text-sm classic:font-medium text-ink-400 teams:font-semibold"> / {g.selectionLimit}</span> : null}</p></div>
        <div className="card p-3.5"><p className="text-xs text-ink-500">Originals size</p><p className="font-display text-xl font-bold">{bytes(total)}</p></div>
        <div className="card p-3.5"><p className="text-xs text-ink-500">{g.publishedAt ? "Link expires" : "Processing"}</p><p className="font-display text-xl font-bold">{g.publishedAt ? date(g.expiresAt, "d MMM") : processing}</p></div>
      </div>

      <div className="mb-4">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: g.assets.length },
            { value: "selected", label: <><IconHeart size={14} /> Selected</>, count: selected },
            { value: "comments", label: <><IconMessage size={14} /> Comments</>, count: g.assets.filter((a) => a.comment).length },
          ]}
        />
      </div>

      {/* Masonry via CSS columns: previews load lazily as you scroll */}
      <div className="columns-2 gap-3 md:columns-3 xl:columns-4 2xl:columns-5">
        {assets.map((a, i) => (
          <div key={a.id} className="group relative mb-3 break-inside-avoid overflow-hidden rounded-lg bg-ink-100">
            {a.status === "PROCESSING" ? (
              <div className="flex items-center justify-center text-xs text-ink-500" style={{ aspectRatio: `${a.width}/${a.height}` }}>Generating preview…</div>
            ) : !a.previewUrl ? (
              <button type="button" onClick={() => setLightbox(i)} className="flex aspect-[3/2] w-full flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-ink-500">
                <IconPhoto size={22} className="text-ink-400" />
                <span className="max-w-full truncate font-medium text-ink-700">{a.fileName}</span>
                <span>Original stored · no preview</span>
              </button>
            ) : (
              <img src={a.previewUrl} alt={a.fileName} loading="lazy" onClick={() => setLightbox(i)} className="w-full cursor-zoom-in transition duration-300 group-hover:scale-[1.02]" style={a.width && a.height ? { aspectRatio: `${a.width}/${a.height}` } : undefined} />
            )}
            <button
              onClick={() => toggle(a)}
              className={clsx("tap-target absolute right-2 top-2 rounded-full p-1.5 backdrop-blur transition active:scale-90", a.selected ? "bg-rose-500 text-white" : "bg-black/30 text-white opacity-0 focus-visible:opacity-100 group-hover:opacity-100 touch:opacity-100")}
              aria-label={a.selected ? "Unselect" : "Select"}
            >
              {a.selected ? <IconHeartFilled size={16} /> : <IconHeart size={16} />}
            </button>
            {a.comment && (
              <div className="absolute bottom-0 left-0 right-0 flex items-start gap-1.5 bg-gradient-to-t from-black/75 to-transparent p-2 pt-6 text-[11px] text-white">
                <IconMessage size={13} className="mt-px shrink-0" /> {a.comment}
              </div>
            )}
          </div>
        ))}
      </div>

      {current && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/95 p-4 backdrop-blur"
          role="dialog"
          aria-modal
          aria-label={current.fileName}
          onClick={() => setLightbox(null)}
          // Swipe left/right between photos on touch screens.
          onTouchStart={(e) => (swipeX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - swipeX.current;
            if (Math.abs(dx) > 50) setLightbox((i) => (i === null ? i : dx < 0 ? Math.min(i + 1, assets.length - 1) : Math.max(i - 1, 0)));
          }}
        >
          <button className="tap-target absolute right-4 top-[max(16px,env(safe-area-inset-top))] rounded-full p-2 text-white/70 hover:bg-white/10" aria-label="Close"><IconX /></button>
          <button className="absolute left-4 rounded-full p-2 text-white/70 hover:bg-white/10" onClick={(e) => (e.stopPropagation(), setLightbox(Math.max(0, lightbox! - 1)))} aria-label="Previous"><IconChevronLeft size={28} /></button>
          <figure className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
{current.previewUrl ? (
              <img src={current.previewUrl.replace(/\/(\d+)\/(\d+)$/, (_, w, h) => `/${w * 2}/${h * 2}`)} alt={current.fileName} className="max-h-[80vh] rounded-lg object-contain max-md:max-h-[70dvh]" />
            ) : (
              <div className="flex h-64 w-[min(80vw,480px)] flex-col items-center justify-center gap-2 rounded-lg bg-white/5 text-white/70"><IconPhoto size={32} /><span className="text-sm">No preview for this file type — download the original to view it.</span></div>
            )}
            <figcaption className="mt-3 flex items-center justify-between gap-3 text-sm text-white/70">
              <span className="min-w-0 truncate">{current.fileName}<span className="max-md:hidden"> · {current.width}×{current.height} · {bytes(current.sizeBytes)}</span></span>
              <span className="flex shrink-0 items-center gap-2">
                {current.stored && <button onClick={() => download.mutate(current)} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-white hover:bg-white/20 max-md:py-2" aria-label="Download original"><IconDownload size={15} /><span className="max-md:hidden">Original</span></button>}
                {can("media.upload") && <button onClick={() => setRemoving(current)} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-white hover:bg-rose-500 max-md:py-2" aria-label="Delete photo"><IconTrash size={15} /></button>}
                <button onClick={() => toggle(current)} className={clsx("flex items-center gap-1.5 rounded-full px-3 py-1 max-md:py-2", current.selected ? "bg-rose-500 text-white" : "bg-white/10 text-white")}>
                  {current.selected ? <IconHeartFilled size={15} /> : <IconHeart size={15} />} {current.selected ? "Selected" : "Select"}
                </button>
              </span>
            </figcaption>
          </figure>
          <button className="absolute right-4 rounded-full p-2 text-white/70 hover:bg-white/10" onClick={(e) => (e.stopPropagation(), setLightbox(Math.min(assets.length - 1, lightbox! + 1)))} aria-label="Next"><IconChevronRight size={28} /></button>
        </div>
      )}
      <ConfirmModal open={!!removing} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(undefined)} loading={remove.isPending} danger title="Delete this photo?" confirmLabel="Delete photo">
        <p className="font-medium text-ink-800">{removing?.fileName}</p>
        <p>{removing?.stored ? "The original file and its preview are removed from storage for good." : "It is removed from this gallery."}{removing?.selected ? " The client had selected this photo." : ""}</p>
      </ConfirmModal>
    </div>
  );
}
