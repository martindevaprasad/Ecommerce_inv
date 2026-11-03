import type { Prisma } from "@prisma/client";
import type { TenantContext } from "../plugins/auth.js";
import { prisma } from "../db.js";
import { forbidden } from "./errors.js";

/**
 * Branch filter for list queries. A requested branch must be inside the
 * member's scope; otherwise we fall back to every branch they can see.
 */
export function branchWhere(ctx: TenantContext, requested?: string | null): { branchId?: string | { in: string[] } } {
  if (requested) {
    if (ctx.branchIds && !ctx.branchIds.includes(requested)) throw forbidden("Branch outside your access scope");
    return { branchId: requested };
  }
  return ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {};
}

/** Every booking query goes through here: tenant + branch + assignment scope. */
export function bookingWhere(ctx: TenantContext, branchId?: string | null): Prisma.BookingWhereInput {
  const where: Prisma.BookingWhereInput = { organizationId: ctx.orgId };
  if (ctx.assignmentScoped) {
    // Assignment grants access across branches (e.g. Coimbatore photographer
    // covering a Chennai wedding), so branch scope is not applied here.
    where.assignments = { some: { membershipId: ctx.membershipId } };
    if (branchId) where.branchId = branchId;
  } else {
    Object.assign(where, branchWhere(ctx, branchId));
  }
  return where;
}

export async function assertBranchInOrg(ctx: TenantContext, branchId: string) {
  const branch = await prisma.branch.findFirst({ where: { id: branchId, organizationId: ctx.orgId }, select: { id: true } });
  if (!branch) throw forbidden("Unknown branch");
  branchWhere(ctx, branchId);
}

/** Case-insensitive "contains" filter for search boxes (PostgreSQL ILIKE). */
export const ci = (q: string) => ({ contains: q, mode: "insensitive" as const });

export function parseLimit(v: unknown, def = 25, max = 100) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : def;
}

/** Cursor pagination helper: fetch limit+1 rows, report nextCursor. */
export function paginate<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return { data, pagination: { nextCursor: hasMore ? data[data.length - 1].id : null, hasMore } };
}

export async function audit(ctx: TenantContext, action: string, entity: string, entityId?: string, tx: Prisma.TransactionClient = prisma) {
  await tx.auditLog.create({ data: { organizationId: ctx.orgId, actorName: ctx.actorName, action, entity, entityId } });
}
