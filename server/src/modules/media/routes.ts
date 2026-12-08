import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard, type TenantContext } from "../../plugins/auth.js";
import { conflict, notFound } from "../../shared/errors.js";
import { audit, bookingWhere, ci } from "../../shared/scope.js";
import { transitionBooking } from "../bookings/service.js";
import { queueMessage } from "../../services/notify.js";
import { COVER_PREFIX, assetKey, storageFor } from "../../services/storage.js";

const IMAGE_TYPE = /^image\/(jpeg|png|webp|heic|heif|tiff|x-canon-cr3|x-canon-cr2|x-sony-arw|x-nikon-nef|x-adobe-dng)$/;
const RAW_EXT = /\.(cr3|cr2|arw|nef|dng|raf|orf|rw2)$/i;

const galleryWhere = (ctx: TenantContext, id?: string): Prisma.GalleryWhereInput => ({
  organizationId: ctx.orgId,
  booking: bookingWhere(ctx),
  ...(id ? { id } : {}),
});

export async function mediaRoutes(app: FastifyInstance) {
  app.get("/galleries", { preHandler: guard("media.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { status?: string; q?: string };
    const galleries = await prisma.gallery.findMany({
      where: {
        ...galleryWhere(ctx),
        ...(q.status ? { status: q.status } : {}),
        ...(q.q ? { OR: [{ title: ci(q.q) }, { customer: { name: ci(q.q) } }] } : {}),
      },
      include: {
        customer: { select: { id: true, name: true } },
        booking: { select: { id: true, number: true, branch: { select: { code: true } } } },
        _count: { select: { assets: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const selected = await prisma.mediaAsset.groupBy({
      by: ["galleryId"],
      where: { galleryId: { in: galleries.map((g) => g.id) }, selected: true },
      _count: true,
    });
    const sel = Object.fromEntries(selected.map((s) => [s.galleryId, s._count]));
    return { data: (await (await storageFor(ctx.orgId)).withCovers(galleries)).map((g) => ({ ...g, selectedCount: sel[g.id] ?? 0 })) };
  });

  app.get("/galleries/:id", { preHandler: guard("media.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const gallery = await prisma.gallery.findFirst({
      where: galleryWhere(ctx, id),
      include: {
        customer: { select: { id: true, name: true, email: true } },
        booking: { select: { id: true, number: true, title: true, status: true } },
        assets: { where: { status: { not: "UPLOADING" } }, orderBy: { createdAt: "asc" } },
      },
    });
    if (!gallery) throw notFound("Gallery");
    const storage = await storageFor(ctx.orgId);
    // Storage keys stay on the server. Real uploads get a public or short-lived
    // signed URL; placeholder assets keep the URL they were seeded with.
    const assets = await Promise.all(
      gallery.assets.map(async ({ storageKey, previewKey, ...a }) => ({
        ...a,
        stored: !!a.contentType,
        hasPreview: !a.contentType || !!previewKey,
        previewUrl: a.contentType ? (previewKey && storage.enabled ? await storage.urlFor(previewKey) : "") : a.previewUrl,
      })),
    );
    return { data: { ...gallery, coverUrl: await storage.resolveCover(gallery.coverUrl), assets, storage: storage.enabled ? "direct" : "placeholder" } };
  });

  app.post("/galleries/:id/publish", { preHandler: guard("media.publish") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const gallery = await prisma.gallery.findFirst({ where: galleryWhere(ctx, id), include: { booking: true, _count: { select: { assets: { where: { status: "PROCESSING" } } } } } });
    if (!gallery) throw notFound("Gallery");
    if (gallery._count.assets) throw conflict(`${gallery._count.assets} images are still processing`);
    if (!(await prisma.mediaAsset.count({ where: { galleryId: id } }))) throw conflict("Upload photos before sharing this gallery");
    const mode = z.object({ mode: z.enum(["PROOFING", "PUBLISHED"]) }).parse(req.body).mode;
    const updated = await prisma.gallery.update({
      where: { id },
      data: { status: mode, publishedAt: mode === "PUBLISHED" ? new Date() : null, expiresAt: mode === "PUBLISHED" ? new Date(Date.now() + 180 * 86400_000) : null },
    });
    // Keep the booking lifecycle in step with the gallery.
    const target = mode === "PROOFING" ? "AWAITING_SELECTION" : "DELIVERED";
    const from = gallery.booking.status;
    const ok = (mode === "PROOFING" && from === "EDITING") || (mode === "PUBLISHED" && from === "CLIENT_REVIEW");
    if (ok) await transitionBooking(ctx, { id: gallery.bookingId, organizationId: ctx.orgId }, target, `Gallery ${mode === "PROOFING" ? "shared for selection" : "published"}`);
    const customer = await prisma.customer.findUnique({ where: { id: gallery.customerId } });
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { name: true } });
    if (customer) {
      await queueMessage(prisma, ctx.orgId, mode === "PROOFING" ? "gallery.proofing" : "gallery.published", customer, [customer.name, gallery.title, org.name], { entity: "Gallery", entityId: id, once: true });
    }
    await audit(ctx, `gallery.${mode.toLowerCase()}`, "Gallery", id);
    return { data: updated };
  });

  app.patch("/galleries/:id/assets/:assetId", { preHandler: guard("media.upload") }, async (req) => {
    const ctx = ctxOf(req);
    const { id, assetId } = req.params as { id: string; assetId: string };
    const body = z.object({ selected: z.boolean().optional(), comment: z.string().nullable().optional() }).parse(req.body);
    const gallery = await prisma.gallery.findFirst({ where: galleryWhere(ctx, id), select: { id: true } });
    if (!gallery) throw notFound("Gallery");
    const res = await prisma.mediaAsset.updateMany({ where: { id: assetId, galleryId: id, organizationId: ctx.orgId }, data: body });
    if (!res.count) throw notFound("Asset");
    return { ok: true };
  });

  /**
   * Start an upload.
   *
   * With object storage configured, this registers each file as UPLOADING and
   * returns presigned PUT URLs: the browser sends the original (and a resized
   * JPEG preview it made itself) straight to the bucket, then calls
   * /uploads/complete. Without storage it registers placeholder images so the
   * rest of the flow can still be tried.
   */
  app.post("/galleries/:id/uploads", { preHandler: guard("media.upload") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z
      .object({
        files: z
          .array(z.object({ name: z.string().min(1).max(255), size: z.number().int().positive(), type: z.string().default(""), width: z.number().int().positive().optional(), height: z.number().int().positive().optional(), preview: z.boolean().default(false) }))
          .min(1)
          .max(200),
      })
      .parse(req.body);
    const gallery = await prisma.gallery.findFirst({ where: galleryWhere(ctx, id) });
    if (!gallery) throw notFound("Gallery");
    if (gallery.status === "ARCHIVED") throw conflict("This gallery is archived");
    const allowed = body.files.filter((f) => IMAGE_TYPE.test(f.type) || RAW_EXT.test(f.name));
    const rejected = body.files.length - allowed.length;

    const storage = await storageFor(ctx.orgId);
    if (!storage.enabled) {
      const now = Date.now();
      await prisma.mediaAsset.createMany({
        data: allowed.map((f, i) => {
          const seed = `${id}-${now}-${i}`;
          return {
            organizationId: ctx.orgId, galleryId: id, fileName: f.name,
            storageKey: `${ctx.orgId}/galleries/${id}/originals/${seed}`,
            previewUrl: `https://picsum.photos/seed/${seed}/600/400`, width: 6000, height: 4000, sizeBytes: f.size, status: "READY",
          };
        }),
      });
      await audit(ctx, "media.uploaded", "Gallery", id);
      return { mode: "placeholder" as const, accepted: allowed.length, rejected, uploads: [] };
    }

    const uploads = [];
    for (const f of allowed) {
      const contentType = f.type || "application/octet-stream";
      const asset = await prisma.mediaAsset.create({
        data: { organizationId: ctx.orgId, galleryId: id, fileName: f.name, storageKey: "", previewUrl: "", contentType, width: f.width ?? 0, height: f.height ?? 0, sizeBytes: f.size, status: "UPLOADING" },
      });
      const storageKey = assetKey(ctx.orgId, id, asset.id, f.name, "originals");
      const previewKey = f.preview ? assetKey(ctx.orgId, id, asset.id, f.name, "previews") : null;
      await prisma.mediaAsset.update({ where: { id: asset.id }, data: { storageKey, previewKey } });
      uploads.push({
        assetId: asset.id,
        name: f.name,
        contentType,
        url: await storage.presignUpload(storageKey, contentType),
        previewUrl: previewKey ? await storage.presignUpload(previewKey, "image/jpeg") : null,
      });
    }
    return { mode: "direct" as const, accepted: uploads.length, rejected, uploads };
  });

  /** The browser reports which uploads reached the bucket; the rest are discarded. */
  app.post("/galleries/:id/uploads/complete", { preHandler: guard("media.upload") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z.object({ uploaded: z.array(z.string()).max(200).default([]), failed: z.array(z.string()).max(200).default([]) }).parse(req.body);
    const gallery = await prisma.gallery.findFirst({ where: galleryWhere(ctx, id) });
    if (!gallery) throw notFound("Gallery");
    const scope = { galleryId: id, organizationId: ctx.orgId, status: "UPLOADING" };
    const done = await prisma.mediaAsset.updateMany({ where: { ...scope, id: { in: body.uploaded } }, data: { status: "READY" } });
    if (body.failed.length) {
      const dead = await prisma.mediaAsset.findMany({ where: { ...scope, id: { in: body.failed } }, select: { id: true, storageKey: true, previewKey: true } });
      await prisma.mediaAsset.deleteMany({ where: { id: { in: dead.map((d) => d.id) } } });
      await (await storageFor(ctx.orgId)).removeObjects(dead.flatMap((d) => [d.storageKey, d.previewKey]).filter((k): k is string => !!k)).catch(() => undefined);
    }
    if (!gallery.coverUrl && done.count) {
      const first = await prisma.mediaAsset.findFirst({ where: { galleryId: id, status: "READY", previewKey: { not: null } }, orderBy: { createdAt: "asc" }, select: { previewKey: true } });
      if (first?.previewKey) await prisma.gallery.update({ where: { id }, data: { coverUrl: COVER_PREFIX + first.previewKey } });
    }
    if (done.count) await audit(ctx, "media.uploaded", "Gallery", id);
    return { accepted: done.count };
  });

  /** Short-lived link to the full-resolution original. */
  app.get("/galleries/:id/assets/:assetId/download", { preHandler: guard("media.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id, assetId } = req.params as { id: string; assetId: string };
    const asset = await prisma.mediaAsset.findFirst({ where: { id: assetId, galleryId: id, organizationId: ctx.orgId, gallery: galleryWhere(ctx) } });
    if (!asset) throw notFound("Asset");
    const storage = await storageFor(ctx.orgId);
    if (!asset.contentType || !storage.enabled) throw conflict("This is a placeholder image — there is no original file to download");
    return { data: { url: await storage.urlFor(asset.storageKey, asset.fileName) } };
  });

  app.delete("/galleries/:id/assets/:assetId", { preHandler: guard("media.upload") }, async (req) => {
    const ctx = ctxOf(req);
    const { id, assetId } = req.params as { id: string; assetId: string };
    const asset = await prisma.mediaAsset.findFirst({ where: { id: assetId, galleryId: id, organizationId: ctx.orgId, gallery: galleryWhere(ctx) } });
    if (!asset) throw notFound("Asset");
    await prisma.mediaAsset.delete({ where: { id: assetId } });
    if (asset.contentType) await (await storageFor(ctx.orgId)).removeObjects([asset.storageKey, asset.previewKey].filter((k): k is string => !!k)).catch(() => undefined);
    const gallery = await prisma.gallery.findUnique({ where: { id }, select: { coverUrl: true } });
    if (asset.previewKey && gallery?.coverUrl === COVER_PREFIX + asset.previewKey) {
      const next = await prisma.mediaAsset.findFirst({ where: { galleryId: id, status: "READY", previewKey: { not: null } }, orderBy: { createdAt: "asc" }, select: { previewKey: true } });
      await prisma.gallery.update({ where: { id }, data: { coverUrl: next?.previewKey ? COVER_PREFIX + next.previewKey : null } });
    }
    await audit(ctx, "media.deleted", "Gallery", id);
    return { ok: true };
  });
}
