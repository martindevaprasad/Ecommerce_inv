import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db.js";
import { ctxOf, guard, type TenantContext } from "../../plugins/auth.js";
import { PRIORITIES, TASK_STATUSES, TASK_TYPES } from "../../shared/domain.js";
import { notFound } from "../../shared/errors.js";
import { bookingWhere, branchWhere } from "../../shared/scope.js";

const taskBody = z.object({
  title: z.string().min(2),
  type: z.enum(TASK_TYPES),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  dueDate: z.coerce.date().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
  bookingId: z.string().optional().nullable(),
  branchId: z.string().optional().nullable(),
});

/** Assignment-scoped roles see only their own tasks; others see their branches. */
function taskScope(ctx: TenantContext): Prisma.TaskWhereInput {
  if (ctx.assignmentScoped) return { organizationId: ctx.orgId, assigneeId: ctx.membershipId };
  const bw = branchWhere(ctx);
  return { organizationId: ctx.orgId, ...(ctx.branchIds ? { OR: [bw, { branchId: null }] } : {}) };
}

export async function taskRoutes(app: FastifyInstance) {
  app.get("/tasks", { preHandler: guard("tasks.read") }, async (req) => {
    const ctx = ctxOf(req);
    const q = req.query as { scope?: "mine" | "all"; status?: string; branchId?: string; bookingId?: string };
    const where: Prisma.TaskWhereInput = {
      AND: [
        taskScope(ctx),
        q.scope === "mine" ? { assigneeId: ctx.membershipId } : {},
        q.status ? { status: { in: q.status.split(",") } } : {},
        q.branchId ? { branchId: q.branchId } : {},
        q.bookingId ? { bookingId: q.bookingId } : {},
      ],
    };
    const tasks = await prisma.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, user: { select: { name: true } } } },
        booking: { select: { id: true, number: true, title: true } },
        branch: { select: { code: true } },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      take: 300,
    });
    return { data: tasks };
  });

  app.post("/tasks", { preHandler: guard("tasks.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const body = taskBody.parse(req.body);
    let branchId = body.branchId ?? null;
    if (body.bookingId) {
      const b = await prisma.booking.findFirst({ where: { ...bookingWhere(ctx), id: body.bookingId } });
      if (!b) throw notFound("Booking");
      branchId = b.branchId;
    }
    if (branchId) branchWhere(ctx, branchId);
    if (body.assigneeId && !(await prisma.membership.findFirst({ where: { id: body.assigneeId, organizationId: ctx.orgId } }))) throw notFound("Assignee");
    const task = await prisma.task.create({ data: { ...body, branchId, organizationId: ctx.orgId, assigneeId: body.assigneeId ?? ctx.membershipId } });
    return { data: task };
  });

  app.patch("/tasks/:id", { preHandler: guard("tasks.manage") }, async (req) => {
    const ctx = ctxOf(req);
    const { id } = req.params as { id: string };
    const body = taskBody.partial().extend({ status: z.enum(TASK_STATUSES).optional() }).parse(req.body);
    const task = await prisma.task.findFirst({ where: { AND: [taskScope(ctx), { id }] } });
    if (!task) throw notFound("Task");
    return { data: await prisma.task.update({ where: { id }, data: { status: body.status, title: body.title, priority: body.priority, dueDate: body.dueDate, assigneeId: body.assigneeId } }) };
  });
}
