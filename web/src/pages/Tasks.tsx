import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { isBefore, isToday, startOfDay, addDays } from "date-fns";
import { IconTrash, IconCheck, IconChecklist, IconPlus } from "@tabler/icons-react";
import { PRIORITIES, TASK_TYPES, TASK_TYPE_LABEL } from "@shared/domain";
import { api } from "@/lib/api";
import { useAction, useBranch, usePageMeta } from "@/lib/hooks";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useMembers } from "@/lib/queries";
import { useCan, useOrg } from "@/lib/session";
import { toast } from "@/lib/store";
import { relativeDay } from "@/lib/format";
import type { Task } from "@/lib/types";
import { Avatar, Badge, Button, EmptyState, Field, Input, Modal, PageHeader, Pagination, PullToRefresh, Segmented, Select, SkeletonRows, usePagination } from "@/components/ui";

const BUCKETS = ["Overdue", "Today", "This week", "Later", "No date"] as const;
function bucket(t: Task) {
  if (!t.dueDate) return "No date";
  const d = new Date(t.dueDate);
  if (isBefore(d, startOfDay(new Date()))) return "Overdue";
  if (isToday(d)) return "Today";
  if (isBefore(d, addDays(startOfDay(new Date()), 7))) return "This week";
  return "Later";
}

export default function Tasks() {
  const can = useCan();
  const { membership } = useOrg();
  const branchId = useBranch();
  const qc = useQueryClient();
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [show, setShow] = useState<"open" | "done">("open");
  const [creating, setCreating] = useState(false);
  const key = ["tasks", scope, show, branchId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ data: Task[] }>("/tasks", { scope, status: show === "open" ? "TODO,IN_PROGRESS" : "DONE", branchId }).then((r) => r.data),
  });

  const grouped = useMemo(() => {
    const g: Record<string, Task[]> = {};
    q.data?.forEach((t) => (g[bucket(t)] ??= []).push(t));
    return g;
  }, [q.data]);
  // Page through the tasks in bucket order, then regroup the visible page.
  const ordered = useMemo(() => BUCKETS.flatMap((b) => grouped[b] ?? []), [grouped]);
  const paging = usePagination(ordered, { resetKey: `${scope}|${show}|${branchId}` });
  const pageGrouped = useMemo(() => {
    const g: Record<string, Task[]> = {};
    paging.pageRows.forEach((t) => (g[bucket(t)] ??= []).push(t));
    return g;
  }, [paging.pageRows]);

  const [removing, setRemoving] = useState<Task | null>(null);
  const remove = useAction(() => api.delete(`/tasks/${removing!.id}`), { success: "Task deleted", invalidate: [["tasks"], ["booking"], ["dash"]], onSuccess: () => setRemoving(null) });

  const toggle = async (t: Task) => {
    const next = t.status === "DONE" ? "TODO" : "DONE";
    qc.setQueryData<Task[]>(key, (d) => d?.filter((x) => x.id !== t.id));
    try {
      await api.patch(`/tasks/${t.id}`, { status: next });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["booking"] });
      if (next === "DONE") toast.success("Task completed");
    } catch (e) {
      qc.invalidateQueries({ queryKey: key });
      toast.error("Couldn't update task", (e as Error).message);
    }
  };

  usePageMeta({ fab: can("tasks.manage") ? { label: "New task", onClick: () => setCreating(true) } : null });

  return (
    <PullToRefresh onRefresh={() => q.refetch()}>
    <div className="mx-auto max-w-4xl">
      <PageHeader
        icon={<IconChecklist />}
        title="Tasks"
        description="Your work across bookings and branches"
        actions={can("tasks.manage") && <Button variant="primary" className="max-md:hidden" icon={<IconPlus size={16} />} onClick={() => setCreating(true)}>New task</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-2 max-md:flex-nowrap">
        {!membership.assignmentScoped && <Segmented value={scope} onChange={setScope} options={[{ value: "mine", label: <><span className="md:hidden">Mine</span><span className="max-md:hidden">Assigned to me</span></> }, { value: "all", label: "Team" }]} />}
        <Segmented value={show} onChange={setShow} options={[{ value: "open", label: "Open" }, { value: "done", label: "Completed" }]} />
      </div>

      {q.isLoading ? (
        <div className="card"><SkeletonRows rows={8} /></div>
      ) : !q.data?.length ? (
        <div className="card"><EmptyState icon={<IconChecklist />} title={show === "open" ? "Inbox zero 🎉" : "Nothing completed yet"} /></div>
      ) : (
        <div className="space-y-5">
          {BUCKETS.filter((b) => pageGrouped[b]?.length).map((b) => (
            <section key={b}>
              <h3 className={clsx("mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider", b === "Overdue" ? "text-rose-600" : "text-ink-500")}>
                {b} <span className="rounded-full bg-ink-100 px-1.5 text-ink-500">{grouped[b].length}</span>
              </h3>
              <ul className="card divide-y divide-ink-100">
                {pageGrouped[b].map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-4 py-3 max-md:min-h-[60px]">
                    <button
                      onClick={() => toggle(t)}
                      className={clsx("tap-target flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 max-md:h-6 max-md:w-6", t.status === "DONE" ? "border-emerald-500 bg-emerald-500 text-white" : "border-ink-300 hover:border-brand-500 hover:bg-brand-50")}
                      aria-label="Toggle done"
                    >
                      {t.status === "DONE" && <IconCheck size={12} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={clsx("text-sm max-md:text-[15px]", t.status === "DONE" ? "text-ink-400 line-through" : "text-ink-900")}>{t.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-500">
                        <span>{TASK_TYPE_LABEL[t.type as keyof typeof TASK_TYPE_LABEL] ?? t.type}</span>
                        {t.booking && <Link to={`/bookings/${t.booking.id}`} className="text-brand-600 hover:underline">{t.booking.number}</Link>}
                        {t.dueDate && <span className={clsx(b === "Overdue" && t.status !== "DONE" && "font-medium text-rose-600")}>· {relativeDay(t.dueDate)}</span>}
                      </p>
                    </div>
                    {t.priority === "HIGH" && t.status !== "DONE" && <Badge tone="red">High</Badge>}
                    {t.branch && <Badge className="hidden sm:inline-flex">{t.branch.code}</Badge>}
                    {scope === "all" && t.assignee && <Avatar name={t.assignee.user.name} size="sm" />}
                    {can("tasks.manage") && <Button size="sm" variant="ghost" aria-label={`Delete task: ${t.title}`} title="Delete task" icon={<IconTrash size={15} />} onClick={() => setRemoving(t)} />}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {paging.pageCount > 1 && <div className="card overflow-hidden"><Pagination state={paging} noun="tasks" className="!border-t-0" /></div>}
        </div>
      )}
      <NewTaskModal open={creating} onClose={() => setCreating(false)} />
      <ConfirmModal open={!!removing} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(undefined)} loading={remove.isPending} danger title="Delete this task?" confirmLabel="Delete task">
        <p className="font-medium text-ink-800">{removing?.title}</p>
        <p>It is removed for everyone. If the work is simply finished, tick it off instead.</p>
      </ConfirmModal>
    </div>
    </PullToRefresh>
  );
}

function NewTaskModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const members = useMembers();
  const { branches } = useOrg();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<string>("CALL");
  const [priority, setPriority] = useState("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const create = useAction(() => api.post("/tasks", { title, type, priority, dueDate: dueDate || null, assigneeId: assigneeId || null, branchId }), {
    success: "Task created",
    invalidate: [["tasks"]],
    onSuccess: () => (setTitle(""), onClose()),
  });
  return (
    <Modal open={open} onClose={onClose} title="New task" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={title.length < 2} loading={create.isPending} onClick={() => create.mutate(undefined)}>Create</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2"><Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Type"><Select value={type} onChange={(e) => setType(e.target.value)}>{TASK_TYPES.map((t) => <option key={t} value={t}>{TASK_TYPE_LABEL[t]}</option>)}</Select></Field>
        <Field label="Priority"><Select value={priority} onChange={(e) => setPriority(e.target.value)}>{PRIORITIES.map((p) => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>)}</Select></Field>
        <Field label="Due date"><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        <Field label="Branch"><Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Assignee" className="sm:col-span-2">
          <Select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Me</option>
            {members.data?.map((m) => <option key={m.id} value={m.id}>{m.user.name}</option>)}
          </Select>
        </Field>
      </div>
    </Modal>
  );
}
