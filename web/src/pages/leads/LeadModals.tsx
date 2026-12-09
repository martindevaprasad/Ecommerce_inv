import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { EVENT_TYPES } from "@shared/domain";
import { api, ApiError } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { usePackages } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { money } from "@/lib/format";
import type { Customer, Lead } from "@/lib/types";
import { Button, Field, Input, Modal, Select } from "@/components/ui";

export function ConvertLeadModal({ lead, onClose }: { lead: Lead | null; onClose: () => void }) {
  const navigate = useNavigate();
  const can = useCan();
  const packages = usePackages();
  const [packageId, setPackageId] = useState("");
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("Wedding");
  const [day, setDay] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [confirm, setConfirm] = useState(false);
  const [customerChoice, setCustomerChoice] = useState<string | null | undefined>(undefined);

  const dupes = useQuery({
    queryKey: ["dupes", lead?.phone, lead?.email],
    queryFn: () => api.get<{ data: Customer[] }>("/customers/duplicates", { phone: lead?.phone, email: lead?.email }).then((r) => r.data),
    enabled: !!lead && !lead.customerId,
  });

  useEffect(() => {
    if (!lead) return;
    setTitle(lead.eventType === "Wedding" ? `${lead.name.split(" ")[0]}'s Wedding` : `${lead.name} — ${lead.eventType}`);
    setEventType(EVENT_TYPES.includes(lead.eventType as never) ? lead.eventType : "Wedding");
    setDay(lead.eventDate?.slice(0, 10) ?? "");
    setCustomerChoice(undefined);
  }, [lead]);

  const convert = useAction(
    () =>
      api.post<{ data: { id: string; number: string } }>(`/leads/${lead!.id}/convert`, {
        packageId: packageId || null,
        title,
        eventType,
        startsAt: new Date(`${day}T${start}`).toISOString(),
        endsAt: new Date(`${day}T${end}`).toISOString(),
        venue: lead!.location ?? undefined,
        confirm,
        ...(customerChoice !== undefined ? { existingCustomerId: customerChoice } : {}),
      }),
    {
      success: (r) => `Booking ${r.data.number} created`,
      invalidate: [["leads"], ["lead"], ["bookings"], ["dash"], ["customers"]],
      onSuccess: (r) => (onClose(), navigate(`/bookings/${r.data.id}`)),
    },
  );
  const conflictDupes = convert.error instanceof ApiError ? (convert.error.details?.duplicates as Customer[] | undefined) : undefined;
  const choices = dupes.data?.length ? dupes.data : conflictDupes;

  return (
    <Modal
      open={!!lead}
      onClose={onClose}
      title="Convert to booking"
      description={lead ? `${lead.name} · ${lead.eventType}` : ""}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!day || !title} loading={convert.isPending} onClick={() => convert.mutate(undefined)}>Create booking</Button>
        </>
      }
    >
      <div className="space-y-5">
        {!!choices?.length && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="mb-2 text-sm font-medium text-amber-800">This person may already be a customer. Link the booking to:</p>
            <div className="space-y-1.5">
              {choices.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm text-ink-800">
                  <input type="radio" name="cust" checked={customerChoice === c.id || (customerChoice === undefined && choices.length === 1)} onChange={() => setCustomerChoice(c.id)} />
                  {c.name} <span className="text-ink-500">({c.phone ?? c.email})</span>
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm text-ink-800">
                <input type="radio" name="cust" checked={customerChoice === null} onChange={() => setCustomerChoice(null)} />
                Create a new customer
              </label>
            </div>
          </div>
        )}

        <div>
          <p className="label">Package</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {packages.data?.filter((p) => p.active).map((p) => (
              <button
                key={p.id}
                onClick={() => setPackageId(p.id === packageId ? "" : p.id)}
                className={clsx("rounded-xl border p-3 text-left transition", packageId === p.id ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-ink-200 hover:border-ink-300")}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-ink-900">{p.name}</span>
                  <span className="text-sm font-semibold text-brand-700">{money(p.price)}</span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs text-ink-500">{p.description}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Booking title" className="sm:col-span-2"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Event type">
            <Select value={eventType} onChange={(e) => setEventType(e.target.value)}>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</Select>
          </Field>
          <Field label="Date" required><Input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
          <Field label="Starts"><Input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Ends"><Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        {can("bookings.update") && (
          <label className="flex items-start gap-2.5 rounded-lg bg-ink-50 p-3 text-sm">
            <input type="checkbox" className="mt-0.5" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
            <span>
              <span className="font-medium text-ink-800">Confirm immediately</span>
              <span className="block text-ink-500">Advance received — creates venue & equipment prep tasks automatically.</span>
            </span>
          </label>
        )}
      </div>
    </Modal>
  );
}

const REASONS = ["Budget too low", "Booked another studio", "Date unavailable", "No response", "Event postponed", "Other"];

export function LostReasonModal({ lead, onClose, onConfirm }: { lead: Lead | null; onClose: () => void; onConfirm: (l: Lead, reason: string) => void }) {
  const [reason, setReason] = useState(REASONS[0]);
  return (
    <Modal
      open={!!lead}
      onClose={onClose}
      size="sm"
      title="Mark as lost"
      description="Lost reasons power your sales reports."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={() => (onConfirm(lead!, reason), onClose())}>Mark lost</Button>
        </>
      }
    >
      <div className="space-y-1.5">
        {REASONS.map((r) => (
          <label key={r} className={clsx("flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm", reason === r ? "border-brand-500 bg-brand-50" : "border-ink-200")}>
            <input type="radio" checked={reason === r} onChange={() => setReason(r)} /> {r}
          </label>
        ))}
      </div>
    </Modal>
  );
}
