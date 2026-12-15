import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  IconArrowLeft,
  IconBrandWhatsapp,
  IconBuildingStore,
  IconCheck,
  IconChevronDown,
  IconClockHour4,
  IconDotsVertical,
  IconDownload,
  IconMapPin,
  IconPhone,
  IconPhoto,
  IconPlus,
  IconReceipt,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { ASSIGNMENT_ROLES, ASSIGNMENT_ROLE_LABEL, BOOKING_STATUS_LABEL, type BookingStatus } from "@shared/domain";
import { api } from "@/lib/api";
import { useAction, useBreadcrumb } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { useMembers } from "@/lib/queries";
import { toast } from "@/lib/store";
import { date, dateTime, money, relativeDay, time } from "@/lib/format";
import { Avatar, Badge, BookingStatusBadge, Button, Card, EmptyState, ErrorState, KeyValue, Menu, MenuItem, Modal, Progress, Select, SkeletonRows, StatusBadge, StickyActionBar, Textarea } from "@/components/ui";
import { ArchivedNote, RecordMenu } from "@/components/RecordMenu";
import { MeetingsPanel } from "@/components/MeetingsPanel";
import { RecordPaymentModal, type PayableInvoice } from "../finance/RecordPaymentModal";
import { RaiseInvoiceModal, runDownload } from "../finance/FinanceModals";

interface Detail {
  id: string;
  number: string;
  title: string;
  eventType: string;
  status: string;
  totalAmount: number | null;
  discount: number;
  taxAmount: number;
  paid: number | null;
  notes: string | null;
  deliveryDeadline: string | null;
  createdAt: string;
  archivedAt: string | null;
  packageSnapshot: { name: string; price: number; hours: number; deliverables: number; advancePercent: number; addOns?: number } | null;
  allowedTransitions: BookingStatus[];
  customer: { id: string; name: string; phone: string | null; email: string | null };
  branch: { id: string; name: string; city: string };
  events: { id: string; name: string; startsAt: string; endsAt: string; venue: string | null; city: string | null }[];
  assignments: { id: string; role: string; membership: { id: string; title: string | null; user: { name: string; phone: string | null } } }[];
  reservations: { id: string; startsAt: string; status: string; resource: { name: string; type: string } }[];
  tasks: { id: string; title: string; status: string; priority: string; dueDate: string | null; assignee: { user: { name: string } } | null }[];
  galleries: { id: string; title: string; status: string; coverUrl: string | null; _count: { assets: number } }[];
  history: { id: string; fromStatus: string | null; toStatus: string; note: string | null; actorName: string | null; createdAt: string }[];
  invoices?: (PayableInvoice & { status: string; dueDate: string; kind?: string })[];
  payments?: { id: string; amount: number; method: string; kind: string; paidAt: string; reference: string | null; receiptNumber?: string | null }[];
  lead: { id: string; source: string } | null;
}

// Mirrors the server rules: what may be deleted outright, and what may be archived.
const DELETABLE = ["DRAFT", "TENTATIVE", "QUOTED", "CANCELLED"];
const ARCHIVABLE = [...DELETABLE, "DELIVERED", "COMPLETED"];

// Happy-path order for the progress stepper.
const STEPS: BookingStatus[] = ["TENTATIVE", "CONFIRMED", "SCHEDULED", "IN_PROGRESS", "EDITING", "CLIENT_REVIEW", "DELIVERED", "COMPLETED"];
const STEP_INDEX: Partial<Record<BookingStatus, number>> = { DRAFT: 0, QUOTED: 0, AWAITING_SELECTION: 5 };

export default function BookingDetail() {
  const { id } = useParams();
  const can = useCan();
  const q = useQuery({ queryKey: ["booking", id], queryFn: () => api.get<{ data: Detail }>(`/bookings/${id}`).then((r) => r.data) });
  useBreadcrumb(q.data && `${q.data.number} · ${q.data.title}`);
  const [transition, setTransition] = useState<BookingStatus | null>(null);
  const [payInvoice, setPayInvoice] = useState<PayableInvoice | null>(null);
  const [addTeam, setAddTeam] = useState(false);
  const [raising, setRaising] = useState(false);
  const navigate = useNavigate();
  const inv = [["booking", id], ["bookings"], ["dash"], ["tasks"]];

  const toggleTask = useAction((t: { id: string; status: string }) => api.patch(`/tasks/${t.id}`, { status: t.status === "DONE" ? "TODO" : "DONE" }), { invalidate: inv });
  const removeAssignment = useAction((aid: string) => api.delete(`/bookings/${id}/assignments/${aid}`), { invalidate: inv, success: "Removed from booking" });

  if (q.error) return <ErrorState error={q.error} />;
  const b = q.data;
  if (!b) return <div className="card"><SkeletonRows rows={10} /></div>;

  const status = b.status as BookingStatus;
  const forward = b.allowedTransitions.filter((s) => s !== "CANCELLED");
  const primary = forward[0];
  const stepIdx = STEP_INDEX[status] ?? STEPS.indexOf(status);
  const pct = b.totalAmount && b.paid != null ? (b.paid / b.totalAmount) * 100 : 0;
  const digits = b.customer.phone?.replace(/\D/g, "");

  return (
    <div>
      <Link to="/bookings" className="mb-4 hidden items-center gap-1 text-sm text-ink-500 hover:text-ink-800 xl:inline-flex"><IconArrowLeft size={16} /> Bookings</Link>

      {b.archivedAt && <ArchivedNote noun="booking" />}

      {/* Header */}
      <div className="card mb-6 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="text-2xl font-bold max-md:text-[22px] max-md:leading-tight">{b.title}</h1>
              <BookingStatusBadge status={b.status} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-500">
              <span>{b.number}</span>
              <span className="flex items-center gap-1"><IconBuildingStore size={14} />{b.branch.name}</span>
              <span>{b.eventType}</span>
              {b.packageSnapshot && <span>{b.packageSnapshot.name} package</span>}
            </p>
          </div>
          <div className="shrink-0">
              <RecordMenu
                kind="booking"
                id={b.id}
                name={`${b.number} · ${b.title}`}
                archived={!!b.archivedAt}
                canArchive={can("bookings.update") && (!!b.archivedAt || ARCHIVABLE.includes(b.status))}
                canDelete={can("bookings.delete") && DELETABLE.includes(b.status) && !b.payments?.length}
                onGone={(how) => how === "deleted" && navigate("/bookings", { replace: true })}
                trigger={<Button size="sm" variant="ghost" aria-label="Archive or delete" icon={<IconDotsVertical size={16} />} />}
              />
          </div>
          </div>
          {!!b.allowedTransitions.length && (
            <StickyActionBar>
              {primary && (
                <Button variant="primary" className="max-md:min-w-0 max-md:!flex-[2] max-md:overflow-hidden" icon={<IconCheck size={16} />} onClick={() => setTransition(primary)}>
                  Mark {BOOKING_STATUS_LABEL[primary].toLowerCase()}
                </Button>
              )}
              <Menu align="right" title="Booking status" trigger={() => <Button className="max-md:h-12 max-md:w-full max-md:justify-center" icon={<IconChevronDown size={16} />}>More</Button>}>
                {(close) => (
                  <>
                    {forward.slice(1).map((s) => (
                      <MenuItem key={s} onClick={() => (close(), setTransition(s))}>Move to {BOOKING_STATUS_LABEL[s]}</MenuItem>
                    ))}
                    {b.allowedTransitions.includes("CANCELLED") && (
                      <MenuItem danger icon={<IconX size={16} />} onClick={() => (close(), setTransition("CANCELLED"))}>Cancel booking</MenuItem>
                    )}
                  </>
                )}
              </Menu>
            </StickyActionBar>
          )}
        </div>

        {/* Key facts */}
        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-ink-200 bg-ink-200 lg:grid-cols-4">
          {[
            ["Event", b.events[0] ? `${relativeDay(b.events[0].startsAt)}, ${time(b.events[0].startsAt)}` : "—", b.events.length > 1 ? `${b.events.length} events` : b.events[0]?.venue ?? ""],
            ["Customer", b.customer.name, b.customer.phone ?? b.customer.email ?? ""],
            ["Team", b.assignments.length ? `${b.assignments.length} assigned` : "Unassigned", b.assignments.map((a) => a.membership.user.name.split(" ")[0]).join(", ")],
            ["Payment", b.totalAmount != null ? money(b.totalAmount) : "—", b.paid != null && b.totalAmount ? `${Math.round(pct)}% collected` : ""],
          ].map(([label, value, sub]) => (
            <div key={label} className="bg-surface px-4 py-3">
              <dt className="eyebrow">{label}</dt>
              <dd className="mt-1 truncate text-[14px] font-semibold text-ink-900">{value}</dd>
              <dd className="truncate text-[12px] text-ink-500">{sub || " "}</dd>
            </div>
          ))}
        </dl>

        {/* Lifecycle stepper */}
        {status !== "CANCELLED" && (
          <ol className="mt-5 flex items-center gap-1 overflow-x-auto scrollbar-thin">
            {STEPS.map((s, i) => (
              <li key={s} className="flex min-w-[88px] flex-1 flex-col gap-1.5">
                <span className={clsx("h-1.5 rounded-full", i <= stepIdx ? "bg-brand-600" : "bg-ink-100")} />
                <span className={clsx("text-[11px] font-medium", i === stepIdx ? "text-brand-700" : i < stepIdx ? "text-ink-600" : "text-ink-400")}>{BOOKING_STATUS_LABEL[s]}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          {/* Schedule */}
          <Card title="Schedule" description={`${b.events.length} event${b.events.length > 1 ? "s" : ""}`} bodyClassName="p-0">
            <ul className="divide-y divide-ink-100">
              {b.events.map((e) => (
                <li key={e.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="flex w-12 shrink-0 flex-col items-center rounded-lg border border-ink-200 bg-surface py-1 shadow-card">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-brand-600">{date(e.startsAt, "MMM")}</span>
                    <span className="font-display text-lg font-bold leading-tight text-ink-900">{date(e.startsAt, "d")}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink-900">{e.name}</p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-ink-500">
                      <span className="flex items-center gap-1"><IconClockHour4 size={14} />{relativeDay(e.startsAt)}, {time(e.startsAt)} – {time(e.endsAt)}</span>
                      {e.venue && <span className="flex items-center gap-1"><IconMapPin size={14} />{e.venue}{e.city ? `, ${e.city}` : ""}</span>}
                    </p>
                  </div>
                  {e.venue && (
                    <a className="text-sm font-medium text-brand-600 hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/${encodeURIComponent(`${e.venue} ${e.city ?? ""}`)}`}>Map</a>
                  )}
                </li>
              ))}
            </ul>
            {!!b.reservations.length && (
              <div className="flex flex-wrap gap-2 border-t border-ink-100 px-5 py-3">
                {b.reservations.map((r) => <Badge key={r.id} tone={r.status === "CONFIRMED" ? "brand" : "gray"}>{r.resource.name} · {r.status.toLowerCase()}</Badge>)}
              </div>
            )}
          </Card>

          {/* Team */}
          <Card
            title="Team"
            action={can("bookings.update") && <Button size="sm" icon={<IconPlus size={15} />} onClick={() => setAddTeam(true)}>Assign</Button>}
            bodyClassName="p-0"
          >
            {!b.assignments.length ? (
              <EmptyState title="No one assigned yet" description="Assign photographers and editors so they see this booking." />
            ) : (
              <ul className="divide-y divide-ink-100">
                {b.assignments.map((a) => (
                  <li key={a.id} className="group flex items-center gap-3 px-5 py-3">
                    <Avatar name={a.membership.user.name} />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-ink-900">{a.membership.user.name}</p>
                      <p className="text-xs text-ink-500">{ASSIGNMENT_ROLE_LABEL[a.role as keyof typeof ASSIGNMENT_ROLE_LABEL] ?? a.role}</p>
                    </div>
                    {a.membership.user.phone && <a href={`tel:${a.membership.user.phone}`} aria-label={`Call ${a.membership.user.name}`} className="tap-target rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-700 active:bg-ink-100"><IconPhone size={16} /></a>}
                    {can("bookings.update") && (
                      <button onClick={() => removeAssignment.mutate(a.id)} className="tap-target rounded-lg p-2 text-ink-300 opacity-0 hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 active:bg-rose-50 group-hover:opacity-100 touch:opacity-100" aria-label={`Remove ${a.membership.user.name}`}>
                        <IconTrash size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Tasks */}
          <Card title="Checklist" description="Generated automatically as the booking moves forward" bodyClassName="p-0">
            {!b.tasks.length ? <EmptyState title="No tasks" /> : (
              <ul className="divide-y divide-ink-100">
                {b.tasks.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                    <button
                      disabled={!can("tasks.manage")}
                      onClick={() => toggleTask.mutate(t)}
                      className={clsx("tap-target flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition", t.status === "DONE" ? "border-emerald-500 bg-emerald-500 text-white" : "border-ink-300 hover:border-brand-500")}
                    >
                      {t.status === "DONE" && <IconCheck size={13} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={clsx("text-sm", t.status === "DONE" ? "text-ink-400 line-through" : "text-ink-800")}>{t.title}</p>
                      <p className="text-xs text-ink-500">{t.assignee?.user.name ?? "Unassigned"}{t.dueDate && ` · due ${relativeDay(t.dueDate)}`}</p>
                    </div>
                    {t.status !== "DONE" && t.priority === "HIGH" && <Badge tone="red">High</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Galleries */}
          {!!b.galleries.length && (
            <Card title="Galleries" bodyClassName="p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {b.galleries.map((g) => (
                  <Link key={g.id} to={`/galleries/${g.id}`} className="group flex items-center gap-3 rounded-lg border border-ink-200 p-2 hover:border-brand-300">
                    <div className="h-14 w-20 overflow-hidden rounded-md bg-ink-100">{g.coverUrl ? <img src={g.coverUrl} alt="" className="h-full w-full object-cover" loading="lazy" /> : <IconPhoto className="m-auto mt-4 text-ink-300" />}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{g.title}</p>
                      <p className="text-xs text-ink-500">{g._count.assets} photos</p>
                    </div>
                    <StatusBadge status={g.status} />
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {/* History */}
          <Card title="History">
            <ol className="relative space-y-4 border-l border-ink-200 pl-5">
              {b.history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-white" />
                  <p className="text-sm text-ink-800">
                    {h.fromStatus ? <>Moved to <strong>{BOOKING_STATUS_LABEL[h.toStatus as BookingStatus]}</strong></> : <>Created as <strong>{BOOKING_STATUS_LABEL[h.toStatus as BookingStatus]}</strong></>}
                    {h.note && <span className="text-ink-500"> — {h.note}</span>}
                  </p>
                  <p className="text-xs text-ink-500">{h.actorName} · {dateTime(h.createdAt)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6 md:grid md:grid-cols-2 md:items-start md:gap-6 md:space-y-0 xl:block xl:space-y-6">
          <Card title="Customer">
            <Link to={`/customers/${b.customer.id}`} className="flex items-center gap-3">
              <Avatar name={b.customer.name} />
              <div className="min-w-0">
                <p className="font-medium text-ink-900 hover:text-brand-700">{b.customer.name}</p>
                <p className="truncate text-xs text-ink-500">{b.customer.phone ?? b.customer.email}</p>
              </div>
            </Link>
            <div className="mt-4 flex gap-2">
              {b.customer.phone && <a href={`tel:${b.customer.phone}`} className="flex-1"><Button size="sm" className="w-full justify-center" icon={<IconPhone size={15} />}>Call</Button></a>}
              {digits && <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="flex-1"><Button size="sm" className="w-full justify-center" icon={<IconBrandWhatsapp size={15} />}>WhatsApp</Button></a>}
            </div>
            <MeetingsPanel bookingId={b.id} defaultTitle={`${b.title} — planning call`} className="mt-5 border-t border-ink-100 pt-4" />
          </Card>

          {b.totalAmount != null && (
            <Card title="Commercials">
              {b.packageSnapshot && (
                <div className="mb-3 rounded-lg bg-ink-50 p-3 text-sm">
                  <p className="font-medium">{b.packageSnapshot.name}</p>
                  <p className="text-xs text-ink-500">{b.packageSnapshot.hours}h coverage · {b.packageSnapshot.deliverables} photos · {b.packageSnapshot.advancePercent}% advance</p>
                  <p className="mt-1 text-[11px] text-ink-400">Price locked at booking — later package edits don't change it.</p>
                </div>
              )}
              <dl className="divide-y divide-ink-100">
                {b.packageSnapshot && <KeyValue label="Package">{money(b.packageSnapshot.price)}</KeyValue>}
                {!!b.packageSnapshot?.addOns && <KeyValue label="Add-ons">{money(b.packageSnapshot.addOns)}</KeyValue>}
                {!!b.discount && <KeyValue label="Discount"><span className="text-emerald-600">−{money(b.discount)}</span></KeyValue>}
                <KeyValue label="GST (18%)">{money(b.taxAmount)}</KeyValue>
                <KeyValue label="Total"><span className="text-base">{money(b.totalAmount)}</span></KeyValue>
              </dl>
              {b.paid != null && (
                <div className="mt-3">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-ink-500">Paid {money(b.paid)}</span>
                    <span className="font-medium text-ink-700">{money(b.totalAmount - b.paid)} due</span>
                  </div>
                  <Progress value={pct} tone={pct >= 100 ? "emerald" : "brand"} />
                </div>
              )}
              {b.invoices?.map((i) => (
                <div key={i.id} className="mt-4 flex items-center justify-between rounded-lg border border-ink-200 p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{i.number}</p>
                    <p className="text-xs text-ink-500">{i.kind === "ADDITIONAL" && "Extras · "}{money(i.total)} · due {date(i.dueDate)}</p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1">
                    {i.status !== "VOID" && i.total > i.amountPaid && can("payments.record") ? (
                      <Button size="sm" variant="subtle" onClick={() => setPayInvoice(i)}>Record payment</Button>
                    ) : (
                      <StatusBadge status={i.status} />
                    )}
                    <Button size="sm" variant="ghost" aria-label={`Download invoice ${i.number}`} title="Download invoice PDF" icon={<IconDownload size={15} />} onClick={() => runDownload("invoice", i.id)} />
                  </span>
                </div>
              ))}
              {can("finance.manage") && b.status !== "CANCELLED" && (
                <Button size="sm" className="mt-3 w-full justify-center" icon={<IconReceipt size={15} />} onClick={() => setRaising(true)}>
                  {b.invoices?.some((i) => i.kind !== "ADDITIONAL" && i.status !== "VOID") ? "Raise invoice for extras" : "Raise invoice"}
                </Button>
              )}
              {!!b.payments?.length && (
                <ul className="mt-4 space-y-2 border-t border-ink-100 pt-3">
                  {b.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate text-ink-600">{date(p.paidAt, "d MMM")} · {p.method.replace("_", " ")}</span>
                      <span className="flex shrink-0 items-center gap-1 font-medium text-emerald-600">+{money(p.amount)}
                        <Button size="sm" variant="ghost" aria-label="Download receipt" title="Download receipt" icon={<IconDownload size={15} />} onClick={() => runDownload("receipt", p.id)} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card title="Details">
            <dl className="divide-y divide-ink-100">
              <KeyValue label="Delivery deadline">{date(b.deliveryDeadline)}</KeyValue>
              <KeyValue label="Created">{date(b.createdAt)}</KeyValue>
              {b.lead && <KeyValue label="From enquiry"><Link to={`/leads?lead=${b.lead.id}`} className="text-brand-600 hover:underline">View lead</Link></KeyValue>}
            </dl>
            {b.notes && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{b.notes}</p>}
          </Card>
        </div>
      </div>

      <TransitionModal bookingId={b.id} to={transition} onClose={() => setTransition(null)} />
      <AssignModal bookingId={b.id} open={addTeam} onClose={() => setAddTeam(false)} existing={b.assignments.map((a) => a.membership.id)} />
      <RaiseInvoiceModal open={raising} onClose={() => setRaising(false)} booking={{ id: b.id, number: b.number, title: b.title, totalAmount: b.totalAmount, hasInvoice: !!b.invoices?.some((i) => i.kind !== "ADDITIONAL" && i.status !== "VOID") }} />
      <RecordPaymentModal invoice={payInvoice} onClose={() => setPayInvoice(null)} />
    </div>
  );
}

function TransitionModal({ bookingId, to, onClose }: { bookingId: string; to: BookingStatus | null; onClose: () => void }) {
  const [note, setNote] = useState("");
  const run = useAction(() => api.post(`/bookings/${bookingId}/transition`, { to, note: note || undefined }), {
    success: () => `Booking moved to ${BOOKING_STATUS_LABEL[to!]}`,
    invalidate: [["booking", bookingId], ["bookings"], ["dash"], ["tasks"], ["calendar"]],
    onSuccess: () => (setNote(""), onClose()),
  });
  const cancelling = to === "CANCELLED";
  return (
    <Modal
      open={!!to}
      onClose={onClose}
      size="sm"
      title={cancelling ? "Cancel this booking?" : `Move to ${to ? BOOKING_STATUS_LABEL[to] : ""}`}
      description={cancelling ? "Resource holds are released and open tasks are closed." : "Follow-up tasks for this stage are created automatically."}
      footer={<><Button variant="ghost" onClick={onClose}>Back</Button><Button variant={cancelling ? "danger" : "primary"} loading={run.isPending} onClick={() => run.mutate(undefined)}>{cancelling ? "Cancel booking" : "Confirm"}</Button></>}
    >
      <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={cancelling ? "Reason for cancellation" : "Optional note for the history"} />
    </Modal>
  );
}

function AssignModal({ bookingId, open, onClose, existing }: { bookingId: string; open: boolean; onClose: () => void; existing: string[] }) {
  const members = useMembers();
  const [memberId, setMemberId] = useState("");
  const [role, setRole] = useState<string>("PHOTOGRAPHER");
  const run = useAction(() => api.post<{ warnings: string[] }>(`/bookings/${bookingId}/assignments`, { membershipId: memberId, role }), {
    success: "Team member assigned",
    invalidate: [["booking", bookingId], ["bookings"]],
    onSuccess: (r) => {
      r.warnings.forEach((w) => toast.info("Schedule overlap", w));
      setMemberId("");
      onClose();
    },
  });
  const available = members.data?.filter((m) => m.status === "ACTIVE" && !existing.includes(m.id));
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Assign team member" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!memberId} loading={run.isPending} onClick={() => run.mutate(undefined)}>Assign</Button></>}>
      <div className="space-y-4">
        <div>
          <label className="label">Person</label>
          <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            <option value="">Choose…</option>
            {available?.map((m) => <option key={m.id} value={m.id}>{m.user.name} — {m.title ?? m.role}</option>)}
          </Select>
        </div>
        <div>
          <label className="label">Role on this booking</label>
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            {ASSIGNMENT_ROLES.map((r) => <option key={r} value={r}>{ASSIGNMENT_ROLE_LABEL[r]}</option>)}
          </Select>
        </div>
        <p className="text-xs text-ink-500">Cross-branch assignments are allowed — the person gets access to this booking only.</p>
      </div>
    </Modal>
  );
}
