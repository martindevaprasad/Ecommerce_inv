import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Link } from "react-router-dom";
import { IconAlertTriangle } from "@tabler/icons-react";
import { EVENT_TYPES, LEAD_SOURCES, LEAD_SOURCE_LABEL, PRIORITIES } from "@shared/domain";
import { api } from "@/lib/api";
import { useAction, useBranch, useDebounced } from "@/lib/hooks";
import { useOrg } from "@/lib/session";
import { useMembers } from "@/lib/queries";
import type { Customer } from "@/lib/types";
import { Button, Field, Input, Modal, Select, Textarea } from "@/components/ui";

const schema = z.object({
  name: z.string().min(2, "Enter the customer's name"),
  phone: z.string().min(8, "Enter a phone number").or(z.literal("")),
  email: z.string().email("Invalid email").or(z.literal("")),
  source: z.enum(LEAD_SOURCES),
  eventType: z.string().min(2),
  eventDate: z.string().optional(),
  location: z.string().optional(),
  budget: z.string().optional(),
  branchId: z.string().min(1, "Choose a branch"),
  assignedToId: z.string().optional(),
  priority: z.enum(PRIORITIES),
  notes: z.string().optional(),
}).refine((v) => v.phone || v.email, { message: "Add a phone number or email", path: ["phone"] });
type Form = z.infer<typeof schema>;

export function NewLeadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { branches } = useOrg();
  const branchId = useBranch();
  const members = useMembers();
  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { source: "INSTAGRAM", eventType: "Wedding", priority: "MEDIUM", branchId: branchId ?? branches[0]?.id ?? "", phone: "", email: "" },
  });

  // Live duplicate detection while typing contact details.
  const phone = useDebounced(watch("phone"), 400);
  const email = useDebounced(watch("email"), 400);
  const dupes = useQuery({
    queryKey: ["dupes", phone, email],
    queryFn: () => api.get<{ data: Customer[] }>("/customers/duplicates", { phone, email }).then((r) => r.data),
    enabled: open && ((phone?.length ?? 0) >= 8 || /.+@.+\..+/.test(email ?? "")),
  });

  const create = useAction(
    (v: Form) => api.post("/leads", { ...v, budget: v.budget ? Number(v.budget) : null, eventDate: v.eventDate || null, assignedToId: v.assignedToId || null }),
    { success: "Enquiry added", invalidate: [["leads"], ["dash"], ["tasks"]], onSuccess: () => (reset(), onClose()) },
  );

  const sales = members.data?.filter((m) => m.status === "ACTIVE" && !["PHOTOGRAPHER", "EDITOR", "FREELANCER", "ACCOUNTANT"].includes(m.role));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New enquiry"
      description="Capture the lead now — details can be filled in later."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v))}>Add enquiry</Button>
        </>
      }
    >
      <form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleSubmit((v) => create.mutate(v))}>
        <Field label="Customer name" required error={errors.name?.message} className="sm:col-span-2">
          <Input autoFocus {...register("name")} invalid={!!errors.name} placeholder="e.g. Ananya Krishnan" />
        </Field>
        <Field label="Phone" error={errors.phone?.message}><Input type="tel" {...register("phone")} placeholder="+91 98xxx xxxxx" invalid={!!errors.phone} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" {...register("email")} invalid={!!errors.email} /></Field>

        {!!dupes.data?.length && (
          <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm sm:col-span-2">
            <IconAlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div>
              <p className="font-medium text-amber-800">Existing customer found</p>
              <p className="text-amber-700">
                {dupes.data.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 && ", "}
                    <Link to={`/customers/${c.id}`} className="underline" target="_blank">{c.name}</Link> ({c.phone ?? c.email})
                  </span>
                ))}
                . The enquiry will be linked automatically, so no duplicate is created.
              </p>
            </div>
          </div>
        )}

        <Field label="Event type">
          <Select {...register("eventType")}>{EVENT_TYPES.map((e) => <option key={e}>{e}</option>)}</Select>
        </Field>
        <Field label="Event date"><Input type="date" {...register("eventDate")} /></Field>
        <Field label="Venue / location"><Input {...register("location")} /></Field>
        <Field label="Budget (₹)"><Input type="number" min={0} step={1000} {...register("budget")} /></Field>
        <Field label="Source">
          <Select {...register("source")}>{LEAD_SOURCES.map((s) => <option key={s} value={s}>{LEAD_SOURCE_LABEL[s]}</option>)}</Select>
        </Field>
        <Field label="Priority">
          <Select {...register("priority")}>{PRIORITIES.map((p) => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>)}</Select>
        </Field>
        <Field label="Branch" error={errors.branchId?.message}>
          <Select {...register("branchId")}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        </Field>
        <Field label="Assign to">
          <Select {...register("assignedToId")}>
            <option value="">Me</option>
            {sales?.map((m) => <option key={m.id} value={m.id}>{m.user.name}</option>)}
          </Select>
        </Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea rows={2} {...register("notes")} placeholder="What are they looking for?" /></Field>
      </form>
    </Modal>
  );
}
