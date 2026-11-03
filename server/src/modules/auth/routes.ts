import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { config } from "../../config.js";
import { prisma } from "../../db.js";
import { authenticate } from "../../plugins/auth.js";
import { AppError } from "../../shared/errors.js";
import { permissionsFor } from "../../shared/permissions.js";

const loginBody = z.object({ email: z.string().email(), password: z.string().min(1) });

export async function authRoutes(app: FastifyInstance) {
  app.post("/auth/login", async (req, reply) => {
    const { email, password } = loginBody.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Same error for unknown email and wrong password — don't leak which.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
    }
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + config.sessionDays * 86400_000);
    await prisma.session.create({ data: { token, userId: user.id, expiresAt } });
    reply.setCookie(config.sessionCookie, token, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });
    return { ok: true };
  });

  app.post("/auth/logout", async (req, reply) => {
    const token = req.cookies[config.sessionCookie];
    if (token) await prisma.session.deleteMany({ where: { token } });
    reply.clearCookie(config.sessionCookie, { path: "/" });
    return { ok: true };
  });

  app.get("/auth/me", { preHandler: authenticate }, async (req) => {
    const memberships = await prisma.membership.findMany({
      where: { userId: req.user!.id, status: "ACTIVE" },
      include: { organization: { select: { id: true, name: true, slug: true, brandColor: true, businessType: true, currency: true } } },
      orderBy: { createdAt: "asc" },
    });
    return {
      user: req.user,
      memberships: memberships.map((m) => ({
        id: m.id,
        role: m.role,
        title: m.title,
        organization: m.organization,
        permissions: permissionsFor(m.role),
      })),
    };
  });

  // Demo helper for the login screen: lists seeded accounts. Only when DEMO_MODE is on.
  app.get("/auth/demo-accounts", async () => {
    if (!config.demoMode) return [];
    const ms = await prisma.membership.findMany({
      include: { user: { select: { name: true, email: true } }, organization: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    });
    const seen = new Set<string>();
    return ms
      .filter((m) => (seen.has(m.user.email) ? false : (seen.add(m.user.email), true)))
      .map((m) => ({ name: m.user.name, email: m.user.email, role: m.role, organization: m.organization.name }));
  });
}
