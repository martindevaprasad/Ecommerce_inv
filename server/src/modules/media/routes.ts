import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard, type TenantContext } from "../../plugins/auth.js";
import { conflict, notFound } from "../../shared/errors.js";
import { audit, bookingWhere, ci } from "../../shared/scope.js";
import { transitionBooking } from "../bookings/service.js";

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
    return { data: galleries.map((g) => ({ ...g, selectedCount: sel[g.id] ?? 0 })) };
  });

  app.get("/galleries/:id", { preHandler: guard("media.read") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const gallery = await prisma.gallery.findFirst({
      where: galleryWhere(ctx, id),
      include: {
        customer: { select: { id: true, name: true, email: true } },
        booking: { select: { id: true, number: true, title: true, status: true } },
        assets: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!gallery) throw notFound("Gallery");
    // storageKey is internal; previews would be short-lived signed URLs in production.
    return { data: { ...gallery, assets: gallery.assets.map(({ storageKey, ...a }) => a) } };
  });

  app.post("/galleries/:id/publish", { preHandler: guard("media.publish") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const gallery = await prisma.gallery.findFirst({ where: galleryWhere(ctx, id), include: { booking: true, _count: { select: { assets: { where: { status: "PROCESSING" } } } } } });
    if (!gallery) throw notFound("Gallery");
    if (gallery._count.assets) throw conflict(`${gallery._count.assets} images are still processing`);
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
   * Upload session. In production this returns presigned S3 PUT URLs so the
   * browser uploads straight to object storage, and a worker generates
   * previews. Locally it registers placeholder assets so the flow is testable.
   */
  app.post("/galleries/:id/uploads", { preHandler: guard("media.upload") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = z.object({ files: z.array(z.object({ name: z.string(), size: z.number().int().positive(), type: z.string() })).min(1).max(500) }).parse(req.body);
    const gallery = await prisma.gallery.findFirst({ where: galleryWhere(ctx, id) });
    if (!gallery) throw notFound("Gallery");
    const allowed = body.files.filter((f) => /^image\/(jpeg|png|webp|heic|x-canon-cr3|x-sony-arw|x-nikon-nef)$/.test(f.type) || /\.(cr3|arw|nef|dng)$/i.test(f.name));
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
    return { accepted: allowed.length, rejected: body.files.length - allowed.length };
  });
}
