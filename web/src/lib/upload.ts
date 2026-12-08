import { api } from "./api";

/**
 * Gallery uploads.
 *
 * With object storage configured (S3, Cloudflare R2, …) the API hands back a
 * short-lived signed URL per file and the browser sends the bytes straight to
 * the bucket — photos never pass through the API server. For every photo the
 * browser can decode it also makes a small JPEG preview, so the gallery grid
 * stays fast and no image-processing server is needed. RAW files are stored
 * as they are, without a preview.
 *
 * Without storage the API registers placeholder images instead, so the rest
 * of the workflow can still be tried.
 */

const PREVIEW_EDGE = 1600;
const BATCH = 20;
const PARALLEL = 3;

interface Prepared {
  file: File;
  preview: Blob | null;
  width?: number;
  height?: number;
}
interface Ticket {
  assetId: string;
  name: string;
  contentType: string;
  url: string;
  previewUrl: string | null;
}
interface TicketResponse {
  mode: "direct" | "placeholder";
  accepted: number;
  rejected: number;
  uploads: Ticket[];
}
export interface UploadProgress {
  done: number;
  total: number;
}
export interface UploadResult {
  mode: "direct" | "placeholder";
  accepted: number;
  rejected: number;
  failed: number;
}

/** Downscale a photo to a JPEG preview. Returns no preview for formats the browser can't decode (RAW). */
async function prepare(file: File): Promise<Prepared> {
  if (!/^image\/(jpeg|png|webp|avif|gif)$/i.test(file.type)) return { file, preview: null };
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PREVIEW_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const preview = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    const out = { file, preview, width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return out;
  } catch {
    return { file, preview: null };
  }
}

async function put(url: string, body: Blob, contentType: string) {
  const res = await fetch(url, { method: "PUT", body, headers: { "Content-Type": contentType } });
  if (!res.ok) throw new Error(`Storage answered ${res.status}`);
}

/** Run `task` over `items`, at most `limit` at a time. */
async function pool<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await task(items[next++]);
  }));
}

export async function uploadToGallery(galleryId: string, files: File[], onProgress: (p: UploadProgress) => void): Promise<UploadResult> {
  const result: UploadResult = { mode: "direct", accepted: 0, rejected: 0, failed: 0 };
  let done = 0;
  onProgress({ done, total: files.length });

  for (let at = 0; at < files.length; at += BATCH) {
    const batch = files.slice(at, at + BATCH);
    const prepared: Prepared[] = [];
    await pool(batch, PARALLEL, async (f) => void prepared.push(await prepare(f)));
    // Keep the order the photographer picked them in.
    prepared.sort((a, b) => batch.indexOf(a.file) - batch.indexOf(b.file));

    const res = await api.post<TicketResponse>(`/galleries/${galleryId}/uploads`, {
      files: prepared.map((p) => ({ name: p.file.name, size: p.file.size, type: p.file.type, width: p.width, height: p.height, preview: !!p.preview })),
    });
    result.mode = res.mode;
    result.rejected += res.rejected;

    if (res.mode === "placeholder") {
      result.accepted += res.accepted;
      done += batch.length;
      onProgress({ done, total: files.length });
      continue;
    }

    // Tickets come back in request order, minus any rejected files — match them up by name.
    const queue = [...prepared];
    const uploaded: string[] = [];
    const failed: string[] = [];
    await pool(res.uploads, PARALLEL, async (t) => {
      const i = queue.findIndex((p) => p.file.name === t.name);
      const item = i >= 0 ? queue.splice(i, 1)[0] : undefined;
      try {
        if (!item) throw new Error("No matching file");
        await put(t.url, item.file, t.contentType);
        if (t.previewUrl && item.preview) await put(t.previewUrl, item.preview, "image/jpeg");
        uploaded.push(t.assetId);
      } catch {
        failed.push(t.assetId);
      }
      done += 1;
      onProgress({ done, total: files.length });
    });
    done += batch.length - res.uploads.length;
    onProgress({ done, total: files.length });
    if (uploaded.length || failed.length) await api.post(`/galleries/${galleryId}/uploads/complete`, { uploaded, failed });
    result.accepted += uploaded.length;
    result.failed += failed.length;
  }
  return result;
}
