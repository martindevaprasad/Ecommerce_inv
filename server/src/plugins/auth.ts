import type { FastifyReply, FastifyRequest, preHandlerHookHandler } from "fastify";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { AppError, forbidden } from "../shared/errors.js";
import { ASSIGNMENT_SCOPED_ROLES, can, permissionsFor, type Permission, type Role } from "../shared/permissions.js";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

/** Resolved on the server from the session + membership — never trusted from the client. */
export interface TenantContext {
  orgId: string;
  membershipId: string;
  role: Role;
  permissions: Permission[];
  /** null = every branch in the organization */
  branchIds: string[] | null;
  /** Photographers/editors/freelancers only see bookings they are assigned to. */
  assignmentScoped: boolean;
  actorName: string;
}

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthUser;
    ctx?: TenantContext;
  }
}

export async function authenticate(req: FastifyRequest) {
  const token = req.cookies[config.sessionCookie];
  if (!token) throw new AppError(401, "UNAUTHENTICATED", "Please sign in");
  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!session || session.expiresAt < new Date()) throw new AppError(401, "UNAUTHENTICATED", "Session expired");
  req.user = session.user;
}

/**
 * The client sends the org it wants via `x-org-id`; we only accept it if the
 * signed-in user has an ACTIVE membership there. Falls back to the first one.
 */
export async function resolveTenant(req: FastifyRequest) {
  if (!req.user) await authenticate(req);
  const requested = req.headers["x-org-id"];
  const membership = await prisma.membership.findFirst({
    where: {
      userId: req.user!.id,
      status: "ACTIVE",
      ...(typeof requested === "string" && requested ? { organizationId: requested } : {}),
    },
    include: { branches: { select: { branchId: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) throw forbidden("You are not a member of this organization");
  req.ctx = {
    orgId: membership.organizationId,
    membershipId: membership.id,
    role: membership.role as Role,
    permissions: permissionsFor(membership.role),
    branchIds: membership.branchScope === "ALL" ? null : membership.branches.map((b) => b.branchId),
    assignmentScoped: ASSIGNMENT_SCOPED_ROLES.includes(membership.role as Role),
    actorName: req.user!.name,
  };
}

/** preHandler: authenticated + tenant resolved + holds every listed permission. */
export function guard(...perms: Permission[]): preHandlerHookHandler {
  return async (req: FastifyRequest, _reply: FastifyReply) => {
    await resolveTenant(req);
    const missing = perms.filter((p) => !can(req.ctx!.role, p));
    if (missing.length) throw forbidden(`Missing permission: ${missing.join(", ")}`);
  };
}

export function ctxOf(req: FastifyRequest): TenantContext {
  if (!req.ctx) throw new AppError(500, "NO_TENANT", "Tenant context not resolved");
  return req.ctx;
}
