import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { config } from "./config.js";
import { AppError } from "./shared/errors.js";
import { authRoutes } from "./modules/auth/routes.js";
import { organizationRoutes } from "./modules/organizations/routes.js";
import { customerRoutes } from "./modules/customers/routes.js";
import { leadRoutes } from "./modules/leads/routes.js";
import { bookingRoutes } from "./modules/bookings/routes.js";
import { catalogRoutes } from "./modules/catalog/routes.js";
import { financeRoutes } from "./modules/finance/routes.js";
import { taskRoutes } from "./modules/tasks/routes.js";
import { mediaRoutes } from "./modules/media/routes.js";
import { dashboardRoutes } from "./modules/dashboard/routes.js";
import { quotationRoutes } from "./modules/quotations/routes.js";
import { recordRoutes } from "./modules/records/routes.js";
import { importRoutes } from "./modules/import/routes.js";
import { integrationRoutes } from "./modules/integrations/routes.js";
import { meetingRoutes, meetingWebhookRoutes } from "./modules/meetings/routes.js";

export async function buildApp() {
  const app = Fastify({ logger: { level: config.isProd ? "info" : "warn" } });

  await app.register(cookie);
  await app.register(cors, { origin: config.webOrigin, credentials: true });

  // One error shape everywhere: { error: { code, message, details? } }
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) return reply.status(err.statusCode).send({ error: { code: err.code, message: err.message, details: err.details } });
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: { code: "VALIDATION", message: err.issues[0]?.message ?? "Invalid input", details: err.flatten().fieldErrors } });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return reply.status(409).send({ error: { code: "CONFLICT", message: "A record with these details already exists" } });
    }
    req.log.error(err);
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    return reply.status(status).send({ error: { code: "INTERNAL", message: status < 500 ? (err as Error).message : "Something went wrong" } });
  });

  app.get("/health", async () => ({ ok: true }));

  await app.register(
    async (api) => {
      for (const routes of [authRoutes, organizationRoutes, customerRoutes, leadRoutes, bookingRoutes, catalogRoutes, financeRoutes, taskRoutes, mediaRoutes, dashboardRoutes, quotationRoutes, recordRoutes, importRoutes, integrationRoutes, meetingRoutes, meetingWebhookRoutes]) {
        await api.register(routes);
      }
    },
    { prefix: "/api/v1" },
  );

  return app;
}
