import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { IconBrandWhatsapp, IconMail, IconPlayerPlay, IconRefresh } from "@tabler/icons-react";
import { DEFAULT_QUOTE_TERMS, type NotifyEvent, type NotifySettings, type TermsSection } from "@shared/domain";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { useOrg } from "@/lib/session";
import { ago, dateTime } from "@/lib/format";
import { QUOTE_THEME_LIST, THEME_GROUPS } from "@/documents/themes";
import { Badge, Button, Card, EmptyState, Field, Input, Pagination, Segmented, Select, SkeletonRows, StatusBadge, StickyActionBar, Textarea, usePagination } from "@/components/ui";

// ─── Documents ───────────────────────────────────────────────────────────────

/** Terms are edited as plain text: a heading on its own line, each point on a line starting with "-". */
const termsToText = (terms: TermsSection[]) => terms.map((s) => [s.title, ...s.points.map((p) => `- ${p}`)].join("\n")).join("\n\n");
function textToTerms(text: string): TermsSection[] {
  const out: TermsSection[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const point = line.match(/^[-•*]\s*(.+)$/);
    if (point && out.length) out[out.length - 1].points.push(point[1].slice(0, 600));
    else out.push({ title: line.replace(/^\d+[.)]\s*/, "").slice(0, 120), points: [] });
  }
  return out.slice(0, 20);
}

interface DocFields {
  address: string | null;
  gstin: string | null;
  bankDetails: string | null;
  quoteTheme: string;
  quoteHeading: string | null;
  quoteTerms: string | null;
}

export function DocumentsCard() {
  const { organization } = useOrg();
  const org = organization as typeof organization & Partial<DocFields>;
  const saved = (): TermsSection[] => {
    try {
      const t = org.quoteTerms ? (JSON.parse(org.quoteTerms) as TermsSection[]) : null;
      return Array.isArray(t) && t.length ? t : [...DEFAULT_QUOTE_TERMS];
    } catch {
      return [...DEFAULT_QUOTE_TERMS];
    }
  };
  const [f, setF] = useState({ address: org.address ?? "", gstin: org.gstin ?? "", bankDetails: org.bankDetails ?? "", quoteTheme: org.quoteTheme ?? "sage", quoteHeading: org.quoteHeading ?? "", terms: termsToText(saved()) });
  const save = useAction(
    () => api.patch("/organizations/current", { address: f.address.trim() || null, gstin: f.gstin.trim() || null, bankDetails: f.bankDetails.trim() || null, quoteTheme: f.quoteTheme, quoteHeading: f.quoteHeading.trim() || null, quoteTerms: textToTerms(f.terms) }),
    { success: "Document settings saved", invalidate: [["org"], ["me"], ["quotations"]] },
  );
  const sections = textToTerms(f.terms);

  return (
    <Card title="Quotations, invoices & receipts" description="What gets printed on the documents you send to clients.">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Studio address" hint="Shown under your name on invoices and receipts" className="sm:col-span-2"><Textarea rows={2} maxLength={300} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="12, Bharathiar Road, Karaikal 609602" /></Field>
        <Field label="GSTIN" hint="Leave empty if you are not registered"><Input value={f.gstin} maxLength={20} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} placeholder="34ABCDE1234F1Z5" /></Field>
        <Field label="Default quotation design"><Select value={f.quoteTheme} onChange={(e) => setF({ ...f, quoteTheme: e.target.value })}>{THEME_GROUPS.map((g) => <optgroup key={g.key} label={g.label}>{QUOTE_THEME_LIST.filter((t) => t.group === g.key).map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</optgroup>)}</Select></Field>
        <Field label="Payment details" hint="Bank account or UPI ID, printed at the foot of invoices" className="sm:col-span-2"><Textarea rows={3} maxLength={400} value={f.bankDetails} onChange={(e) => setF({ ...f, bankDetails: e.target.value })} placeholder={"A/c name: Venus Studio\nA/c no: 1234567890 · IFSC: SBIN0001234\nUPI: venus@upi"} /></Field>
        <Field label="Quotation heading line" hint="Shown above the title — usually your studio and town" className="sm:col-span-2"><Input value={f.quoteHeading} maxLength={80} onChange={(e) => setF({ ...f, quoteHeading: e.target.value })} placeholder={org.name} /></Field>
        <Field label="Standard terms & conditions" hint={`${sections.length} section${sections.length === 1 ? "" : "s"} · a heading on its own line, each point on a line starting with “-”. New quotations start with these.`} className="sm:col-span-2">
          <Textarea rows={12} value={f.terms} onChange={(e) => setF({ ...f, terms: e.target.value })} className="font-mono text-[12.5px] leading-relaxed" />
        </Field>
      </div>
      <StickyActionBar pin={false} className="mt-5">
        <Button variant="ghost" onClick={() => setF({ ...f, terms: termsToText([...DEFAULT_QUOTE_TERMS]) })}>Reset terms to standard</Button>
        <Button variant="primary" loading={save.isPending} onClick={() => save.mutate(undefined)}>Save documents</Button>
      </StickyActionBar>
    </Card>
  );
}

// ─── Integrations (shared status) ────────────────────────────────────────────

export type IntegrationKind = "storage" | "email" | "whatsapp";
/** What the server says about one integration. Secrets are never included — only whether one is saved. */
export interface IntegrationStatus {
  configured: boolean;
  /** "app" = saved in this screen, "env" = set on the server, "none" = not connected. */
  source: "app" | "env" | "none";
  savedAt: string | null;
  savedBy: string | null;
  unreadable: boolean;
  hasSecret: boolean;
  form: Record<string, string | number | boolean> | null;
  bucket?: string | null;
  host?: string | null;
  publicUrl?: string | null;
  delivery?: "public" | "signed";
  from?: string | null;
  phoneNumberId?: string | null;
  language?: string;
  templatePrefix?: string;
}
interface Integrations {
  storage: IntegrationStatus;
  email: IntegrationStatus;
  whatsapp: IntegrationStatus;
  encryptionKeySet: boolean;
  notifySettings: NotifySettings;
  events: { key: NotifyEvent; label: string; template: string; params: readonly string[] }[];
  messages30d: Record<string, number>;
  jobs: { mode: "in-process" | "cron"; cronConfigured: boolean; list: { name: string; description: string; everyMinutes: number; lastRunAt: string | null; lastOk: boolean | null; lastResult: string | null }[] };
}
export const useIntegrations = () => useQuery({ queryKey: ["integrations"], queryFn: () => api.get<{ data: Integrations }>("/integrations").then((r) => r.data) });

// ─── Client notifications ────────────────────────────────────────────────────

export function NotificationsCard() {
  const q = useIntegrations();
  const [settings, setSettings] = useState<NotifySettings>({});
  useEffect(() => { if (q.data) setSettings(q.data.notifySettings); }, [q.data]);
  const save = useAction(() => api.patch("/organizations/current", { notifySettings: settings }), { success: "Notification settings saved", invalidate: [["integrations"]] });
  const d = q.data;
  const on = (e: NotifyEvent, c: "EMAIL" | "WHATSAPP") => settings[e]?.[c] !== false;
  const flip = (e: NotifyEvent, c: "EMAIL" | "WHATSAPP") => setSettings({ ...settings, [e]: { ...settings[e], [c]: !on(e, c) } });

  return (
    <Card title="Client notifications" description="Which messages go out automatically, and on which channel. A channel that isn't connected is skipped and noted in the message log.">
      {!d ? <SkeletonRows rows={5} className="p-0" /> : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><th className="table-head">When</th><th className="table-head w-20 text-center">Email</th><th className="table-head w-24 text-center">WhatsApp</th></tr></thead>
              <tbody>
                {d.events.map((e) => (
                  <tr key={e.key}>
                    <td className="table-cell"><p className="font-medium text-ink-900">{e.label}</p><p className="mt-0.5 text-[11.5px] text-ink-400">WhatsApp template <code className="rounded bg-ink-100 px-1">{e.template}</code></p></td>
                    {(["EMAIL", "WHATSAPP"] as const).map((c) => (
                      <td key={c} className="table-cell text-center"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={on(e.key, c)} onChange={() => flip(e.key, c)} aria-label={`${e.label} by ${c === "EMAIL" ? "email" : "WhatsApp"}`} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <StickyActionBar pin={false} className="mt-4"><Button variant="primary" loading={save.isPending} onClick={() => save.mutate(undefined)}>Save notifications</Button></StickyActionBar>
        </>
      )}
    </Card>
  );
}

// ─── Background jobs ─────────────────────────────────────────────────────────

/** Job results are stored as small JSON tallies — show them as "sent 3 · failed 0". */
function tally(raw: string) {
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (o && typeof o === "object") return Object.entries(o).map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()} ${String(v)}`).join(" · ");
  } catch { /* plain text */ }
  return raw.slice(0, 120);
}

const every = (m: number) => (m < 60 ? `every ${m} min` : m < 1440 ? `every ${m / 60} h` : "daily");

export function JobsCard() {
  const q = useIntegrations();
  const run = useAction((name?: string) => api.post("/jobs/run", { name }), { success: "Job finished", invalidate: [["integrations"], ["outbox"], ["tasks"], ["invoices"], ["dash"]] });
  const d = q.data?.jobs;
  return (
    <Card
      title="Background jobs"
      description={!d ? undefined : d.mode === "in-process" ? "Running inside the API server — nothing to set up." : d.cronConfigured ? "Triggered by your scheduler calling /api/v1/jobs/cron." : "Not scheduled yet: set CRON_SECRET and point a cron service at /api/v1/jobs/cron (see docs/INTEGRATIONS.md)."}
      action={d && <Button size="sm" icon={<IconPlayerPlay size={15} />} loading={run.isPending && run.variables === undefined} onClick={() => run.mutate(undefined)}>Run all now</Button>}
      bodyClassName="p-0"
    >
      {!d ? <SkeletonRows rows={5} /> : (
        <ul className="divide-y divide-ink-100">
          {d.list.map((j) => (
            <li key={j.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 max-md:px-4">
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-sm font-medium text-ink-900">{j.description}</p>
                <p className="mt-0.5 text-[12px] text-ink-500">
                  <code className="rounded bg-ink-100 px-1">{j.name}</code> · {every(j.everyMinutes)} · {j.lastRunAt ? `last ran ${ago(j.lastRunAt)}` : "has not run yet"}
                  {j.lastResult && <span className={clsx(j.lastOk === false && "text-rose-600")}> · {tally(j.lastResult)}</span>}
                </p>
              </div>
              {j.lastOk === false && <Badge tone="red">Failed</Badge>}
              <Button size="sm" variant="ghost" loading={run.isPending && run.variables === j.name} onClick={() => run.mutate(j.name)}>Run now</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ─── Message log ─────────────────────────────────────────────────────────────

interface OutboxRow { id: string; channel: string; event: string; toAddress: string; toName: string | null; subject: string | null; status: string; attempts: number; lastError: string | null; createdAt: string; sentAt: string | null }

export function MessageLogCard() {
  const [status, setStatus] = useState("");
  const q = useQuery({ queryKey: ["outbox", status], queryFn: () => api.get<{ data: OutboxRow[] }>("/outbox", { status: status || undefined }).then((r) => r.data) });
  const retry = useAction((id: string) => api.post(`/outbox/${id}/retry`), { success: "Queued to send again", invalidate: [["outbox"]] });
  const paging = usePagination(q.data ?? [], { pageSize: 10, remember: false, resetKey: status });
  return (
    <Card
      title="Message log"
      description="The last 60 emails and WhatsApp messages. “Skipped” means the channel was not connected or the client has no address for it."
      action={<Button size="sm" variant="ghost" aria-label="Refresh" icon={<IconRefresh size={15} />} loading={q.isFetching} onClick={() => q.refetch()} />}
      bodyClassName="p-0"
    >
      <div className="overflow-x-auto border-b border-ink-100 p-3 no-scrollbar"><Segmented value={status} onChange={setStatus} options={[{ value: "", label: "All" }, { value: "SENT", label: "Sent" }, { value: "PENDING", label: "Waiting" }, { value: "FAILED", label: "Failed" }, { value: "SKIPPED", label: "Skipped" }]} /></div>
      {q.isLoading ? <SkeletonRows rows={5} /> : !q.data?.length ? <EmptyState title="No messages yet" description="They appear here when a quotation is sent, a booking is confirmed or a payment is recorded." className="!py-8" /> : (
        <>
        <ul className="divide-y divide-ink-100">
          {paging.pageRows.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 max-md:px-4">
              <span className="text-ink-400">{m.channel === "WHATSAPP" ? <IconBrandWhatsapp size={17} /> : <IconMail size={17} />}</span>
              <div className="min-w-0 flex-1 basis-52">
                <p className="truncate text-sm text-ink-900">{m.subject ?? m.event} <span className="text-ink-400">→ {m.toName ?? m.toAddress}</span></p>
                <p className="truncate text-[12px] text-ink-500">{dateTime(m.createdAt)} · {m.toAddress}{m.lastError && <span className="text-rose-600"> · {m.lastError}</span>}</p>
              </div>
              <StatusBadge status={m.status} />
              {(m.status === "FAILED" || m.status === "SKIPPED") && <Button size="sm" variant="ghost" loading={retry.isPending && retry.variables === m.id} onClick={() => retry.mutate(m.id)}>Retry</Button>}
            </li>
          ))}
        </ul>
        <Pagination state={paging} noun="messages" sizes={false} />
        </>
      )}
    </Card>
  );
}
