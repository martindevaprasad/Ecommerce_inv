/**
 * Object storage for gallery photos. Any S3-compatible service works: the
 * browser uploads straight to the bucket with a presigned PUT URL, so photo
 * bytes never pass through this API (and serverless body limits don't apply).
 *
 * Each studio uses the bucket it connected in Settings → Integrations, or the
 * deployment-wide default from the environment (see services/integrations.ts).
 */
import { createHash } from "node:crypto";
import { DeleteObjectsCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { integrationsFor, storageReady, type StorageCfg } from "./integrations.js";

// One client per distinct set of credentials, reused across requests.
const clients = new Map<string, S3Client>();
function clientFor(c: StorageCfg) {
  const id = createHash("sha1").update([c.endpoint, c.region, c.accessKeyId, c.secretAccessKey, c.forcePathStyle].join("|")).digest("hex");
  let client = clients.get(id);
  if (!client) {
    if (clients.size > 100) clients.clear();
    client = new S3Client({
      region: c.region,
      ...(c.endpoint ? { endpoint: c.endpoint } : {}),
      forcePathStyle: c.forcePathStyle,
      credentials: { accessKeyId: c.accessKeyId!, secretAccessKey: c.secretAccessKey! },
    });
    clients.set(id, client);
  }
  return client;
}

/** Gallery covers of real uploads are stored as "storage:<key>" and turned into a URL when read. */
export const COVER_PREFIX = "storage:";

export class Storage {
  constructor(private readonly c: StorageCfg) {}

  get enabled() {
    return storageReady(this.c);
  }
  private get s3() {
    return clientFor(this.c);
  }

  /** What the Settings screen shows — never includes the secret key. */
  info() {
    const c = this.c;
    let host: string | null = null;
    try {
      host = c.endpoint ? new URL(c.endpoint).host : `s3.${c.region}.amazonaws.com`;
    } catch {
      host = c.endpoint ?? null;
    }
    return { configured: this.enabled, bucket: c.bucket ?? null, host: this.enabled ? host : null, publicUrl: c.publicUrl ?? null, delivery: c.publicUrl ? ("public" as const) : ("signed" as const) };
  }

  /** URL the browser PUTs the file to. Valid for 15 minutes. */
  presignUpload(key: string, contentType: string) {
    return getSignedUrl(this.s3, new PutObjectCommand({ Bucket: this.c.bucket, Key: key, ContentType: contentType }), { expiresIn: 900 });
  }

  /** URL to display or download an object: the public base URL if set, else a signed link. */
  async urlFor(key: string, downloadName?: string) {
    const c = this.c;
    if (c.publicUrl && !downloadName) return `${c.publicUrl}/${key.split("/").map(encodeURIComponent).join("/")}`;
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({ Bucket: c.bucket, Key: key, ...(downloadName ? { ResponseContentDisposition: `attachment; filename="${downloadName.replace(/[^\w.\- ]/g, "_")}"` } : {}) }),
      { expiresIn: c.urlTtlSeconds },
    );
  }

  async removeObjects(keys: string[]) {
    if (!this.enabled) return;
    for (let i = 0; i < keys.length; i += 1000) {
      const batch = keys.slice(i, i + 1000);
      if (batch.length) await this.s3.send(new DeleteObjectsCommand({ Bucket: this.c.bucket, Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true } }));
    }
  }

  /** Connection test for the Settings screen: can we reach the bucket with these keys? */
  async check(): Promise<{ ok: boolean; message: string }> {
    if (!this.enabled) return { ok: false, message: "Storage is not connected yet — enter the bucket and keys, then save" };
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.c.bucket }));
      return { ok: true, message: `Connected to bucket "${this.c.bucket}"` };
    } catch (err) {
      const e = err as { name?: string; code?: string; message?: string; $metadata?: { httpStatusCode?: number } };
      const status = e.$metadata?.httpStatusCode;
      const text = `${e.code ?? ""} ${e.name ?? ""} ${e.message ?? ""}`;
      const hint =
        // No HTTP answer at all: the address is wrong or unreachable.
        !status && /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EPROTO|handshake|certificate|getaddrinfo|Timeout/i.test(text) ? "Could not reach the storage service — check the endpoint address (for R2 it contains your account ID) and the bucket name" :
        status === 403 ? "Access denied — check the access key, secret key and the key's permissions for this bucket"
        : status === 404 ? "Bucket not found — check the bucket name and endpoint"
        : status === 301 ? "Wrong region for this bucket — check the region"
        : (e.message ?? e.name ?? "Unknown error");
      return { ok: false, message: hint };
    }
  }

  async resolveCover(coverUrl: string | null) {
    if (!coverUrl?.startsWith(COVER_PREFIX)) return coverUrl;
    return this.enabled ? this.urlFor(coverUrl.slice(COVER_PREFIX.length)) : null;
  }
  withCovers<T extends { coverUrl: string | null }>(rows: T[]) {
    return Promise.all(rows.map(async (r) => ({ ...r, coverUrl: await this.resolveCover(r.coverUrl) })));
  }
}

/** The storage a studio is connected to. */
export async function storageFor(orgId: string) {
  return new Storage((await integrationsFor(orgId)).storage);
}

/** Keys are tenant-prefixed so one bucket can serve every studio safely. */
export const assetKey = (orgId: string, galleryId: string, assetId: string, fileName: string, kind: "originals" | "previews") => {
  const ext = kind === "previews" ? "jpg" : (fileName.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${orgId}/galleries/${galleryId}/${kind}/${assetId}.${ext || "bin"}`;
};
