import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import { IconBrandWhatsapp, IconCloud, IconLock, IconMail, IconPlugConnectedX } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { ago } from "@/lib/format";
import { Badge, Button, Card, Field, Input, Select, SkeletonRows } from "@/components/ui";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useIntegrations, type IntegrationKind, type IntegrationStatus } from "./SettingsPanels";

/**
 * Connect photo storage, email and WhatsApp by typing the keys in here.
 *
 * Each integration is described as data (its fields, hints and presets), so
 * adding a setting — or a whole new integration — is a new entry below plus
 * its validation on the server (modules/integrations/routes.ts).
 */

type Values = Record<string, string | boolean>;
interface FieldDef {
  key: string;
  label: string;
  type?: "text" | "password" | "number" | "checkbox" | "select";
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  required?: boolean;
  /** Never sent back by the server; leave empty to keep the saved value. */
  secret?: boolean;
  wide?: boolean;
  /** Hide the field for some choices (e.g. no endpoint for AWS). */
  show?: (v: Values) => boolean;
}
interface Def {
  kind: IntegrationKind;
  name: string;
  icon: ReactNode;
  /** One line shown above the form. */
  intro: string;
  defaults: Values;
  fields: FieldDef[];
  detail: (s: IntegrationStatus) => string;
  missing: string;
  test?: { type: "email" | "tel"; placeholder: string; label: string };
  /** Shown in the form when replacing a working connection. */
  changeWarning?: string;
  /** Adjust values when one field changes (provider presets). */
  onChange?: (next: Values, key: string) => Values;
  /** Values that exist only in the form and are not saved. */
  transient?: string[];
  /** Fill form-only values from what was saved. */
  hydrate?: (v: Values) => Values;
}

const PROVIDERS: Record<string, { label: string; endpoint: string; region: string; endpointHint: string }> = {
  r2: { label: "Cloudflare R2", endpoint: "https://<account-id>.r2.cloudflarestorage.com", region: "auto", endpointHint: "R2 → Overview → Account details → S3 API. Replace <account-id> with yours." },
  s3: { label: "Amazon S3", endpoint: "", region: "ap-south-1", endpointHint: "" },
  b2: { label: "Backblaze B2", endpoint: "https://s3.us-west-004.backblazeb2.com", region: "us-west-004", endpointHint: "Shown on the bucket page as “Endpoint”." },
  spaces: { label: "DigitalOcean Spaces", endpoint: "https://blr1.digitaloceanspaces.com", region: "blr1", endpointHint: "https://<region>.digitaloceanspaces.com" },
  other: { label: "Other S3-compatible (Wasabi, MinIO…)", endpoint: "https://", region: "us-east-1", endpointHint: "The S3 API address given by your provider." },
};
const providerOf = (endpoint: string) => (!endpoint ? "s3" : /r2\.cloudflarestorage\.com/.test(endpoint) ? "r2" : /backblazeb2\.com/.test(endpoint) ? "b2" : /digitaloceanspaces\.com/.test(endpoint) ? "spaces" : "other");

const DEFS: Def[] = [
  {
    kind: "storage",
    name: "Photo storage (S3 / R2)",
    icon: <IconCloud size={19} />,
    intro: "Create a bucket and an access key with read and write permission on it, then paste the details here. The bucket also needs a CORS rule that allows this site to upload — see docs/INTEGRATIONS.md.",
    defaults: { provider: "r2", endpoint: "", region: "auto", bucket: "", accessKeyId: "", secretAccessKey: "", publicUrl: "", forcePathStyle: false },
    transient: ["provider"],
    hydrate: (v) => ({ ...v, provider: providerOf(String(v.endpoint ?? "")) }),
    onChange: (next, key) => {
      if (key !== "provider") return next;
      const p = PROVIDERS[String(next.provider)];
      return { ...next, endpoint: p.endpoint.includes("<") || p.endpoint === "https://" ? "" : p.endpoint, region: p.region, forcePathStyle: false };
    },
    fields: [
      { key: "provider", label: "Provider", type: "select", options: Object.entries(PROVIDERS).map(([value, p]) => ({ value, label: p.label })) },
      { key: "bucket", label: "Bucket name", required: true, placeholder: "studio-photos" },
      { key: "endpoint", label: "Endpoint", required: true, wide: true, show: (v) => v.provider !== "s3" },
      { key: "region", label: "Region", required: true, placeholder: "auto", hint: "“auto” for R2. For Amazon S3 the bucket's region, e.g. ap-south-1 (Mumbai)." },
      { key: "accessKeyId", label: "Access key ID", required: true },
      { key: "secretAccessKey", label: "Secret access key", type: "password", secret: true, required: true, wide: true },
      { key: "publicUrl", label: "Public URL", wide: true, placeholder: "https://photos.yourstudio.in", hint: "Optional. A CDN or public bucket address for previews. Leave empty to keep the bucket private — photos are then shown through links that expire." },
      { key: "forcePathStyle", label: "Use path-style addresses", type: "checkbox", wide: true, hint: "Only for MinIO and some self-hosted services.", show: (v) => v.provider === "other" },
    ],
    detail: (s) => `Bucket “${s.bucket}” on ${s.host} · ${s.delivery === "public" ? `previews served from ${s.publicUrl}` : "private, shown through links that expire"}`,
    missing: "Uploads add sample images until a bucket is connected.",
    changeWarning: "Photos already uploaded stay in the old bucket and are not moved. Galleries uploaded before the change will stop showing unless the new settings point to the same bucket.",
  },
  {
    kind: "email",
    name: "Email (SMTP)",
    icon: <IconMail size={19} />,
    intro: "Use the SMTP details from your email provider (Amazon SES, Zoho ZeptoMail, Brevo, Resend, Google Workspace…). Verify your sending domain with them first, or mail will land in spam.",
    defaults: { host: "", port: "587", secure: false, user: "", pass: "", from: "", replyTo: "" },
    onChange: (next, key) => (key === "port" ? { ...next, secure: String(next.port) === "465" } : next),
    fields: [
      { key: "host", label: "SMTP host", required: true, placeholder: "smtp.zeptomail.in" },
      { key: "port", label: "Port", type: "select", options: [{ value: "587", label: "587 (STARTTLS — most providers)" }, { value: "465", label: "465 (SSL/TLS)" }, { value: "2525", label: "2525" }, { value: "25", label: "25" }] },
      { key: "user", label: "Username", placeholder: "apikey or your login" },
      { key: "pass", label: "Password or API key", type: "password", secret: true },
      { key: "from", label: "From", required: true, wide: true, placeholder: "Venus Studio <hello@venusstudio.in>", hint: "The name and address clients see. The address must belong to a domain you verified with the provider." },
      { key: "replyTo", label: "Reply-to", wide: true, placeholder: "hello@venusstudio.in", hint: "Optional. Where client replies go, if different from the From address." },
    ],
    detail: (s) => `Sending as ${s.from} through ${s.host}`,
    missing: "Messages are logged but not sent until email is connected.",
    test: { type: "email", placeholder: "you@studio.in", label: "Send a test email to" },
  },
  {
    kind: "whatsapp",
    name: "WhatsApp Business (Cloud API)",
    icon: <IconBrandWhatsapp size={19} />,
    intro: "From your Meta developer app → WhatsApp → API Setup. Use a permanent System User token, not the 24-hour one. Messages also need approved templates — the names are listed under Client notifications below.",
    defaults: { phoneNumberId: "", accessToken: "", apiVersion: "v21.0", language: "en", defaultCountryCode: "91", templatePrefix: "" },
    fields: [
      { key: "phoneNumberId", label: "Phone number ID", required: true, placeholder: "123456789012345", hint: "A long number from the API Setup page — not the phone number itself." },
      { key: "defaultCountryCode", label: "Default country code", placeholder: "91", hint: "Added to ten-digit numbers saved without one." },
      { key: "accessToken", label: "Access token", type: "password", secret: true, required: true, wide: true, placeholder: "EAAG…" },
      { key: "language", label: "Template language", placeholder: "en", hint: "Must match the language your templates were created in: en, en_US, ta, hi…" },
      { key: "apiVersion", label: "API version", placeholder: "v21.0" },
      { key: "templatePrefix", label: "Template name prefix", wide: true, placeholder: "venus_", hint: "Optional. Added in front of every template name, e.g. venus_booking_confirmed." },
    ],
    detail: (s) => `Phone number ID ${s.phoneNumberId} · templates in “${s.language}”${s.templatePrefix ? ` · prefix “${s.templatePrefix}”` : ""}`,
    missing: "Messages are logged but not sent until WhatsApp is connected.",
    test: { type: "tel", placeholder: "98430 12345", label: "Send a test WhatsApp to" },
  },
];

function ConfigForm({ def, status, onDone }: { def: Def; status: IntegrationStatus; onDone: (saved: boolean) => void }) {
  const initial = (): Values => {
    const saved: Values = status.form ? Object.fromEntries(Object.entries(status.form).map(([k, v]) => [k, typeof v === "number" ? String(v) : v])) : {};
    const v = { ...def.defaults, ...saved };
    return status.form && def.hydrate ? def.hydrate(v) : v;
  };
  const [v, setV] = useState<Values>(initial);
  const set = (key: string, value: string | boolean) => setV((cur) => (def.onChange ? def.onChange({ ...cur, [key]: value }, key) : { ...cur, [key]: value }));
  const shown = def.fields.filter((f) => !f.show || f.show(v));
  const provider = def.kind === "storage" ? PROVIDERS[String(v.provider)] : null;

  const save = useAction(
    () => {
      const body: Record<string, unknown> = {};
      for (const f of def.fields) {
        if (def.transient?.includes(f.key)) continue;
        // A hidden field is cleared, so a stale endpoint is not saved for Amazon S3.
        const visible = !f.show || f.show(v);
        body[f.key] = f.type === "checkbox" ? visible && !!v[f.key] : visible ? String(v[f.key] ?? "").trim() : "";
      }
      return api.put(`/integrations/${def.kind}`, body);
    },
    { success: `${def.name} saved`, invalidate: [["integrations"], ["gallery"], ["galleries"]], onSuccess: () => onDone(true) },
  );
  const missing = shown.filter((f) => f.required && f.type !== "checkbox" && !String(v[f.key] ?? "").trim() && !(f.secret && status.hasSecret));

  return (
    <form
      className="mt-1 w-full rounded-2xl border border-ink-200 bg-ink-50/60 p-4"
      autoComplete="off"
      onSubmit={(e) => { e.preventDefault(); if (!missing.length) save.mutate(undefined); }}
    >
      <p className="mb-4 text-[13px] leading-relaxed text-ink-600">{def.intro}</p>
      {status.source === "env" && <p className="mb-4 rounded-xl bg-sky-50 px-3 py-2 text-[12.5px] text-sky-900">This studio is currently using the connection set on the server. Saving here replaces it for this studio.</p>}
      {status.configured && def.changeWarning && <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">{def.changeWarning}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {shown.map((f) => {
          const id = `${def.kind}-${f.key}`;
          const hint = f.key === "endpoint" && provider ? provider.endpointHint : f.hint;
          if (f.type === "checkbox") {
            return (
              <label key={f.key} className={clsx("flex cursor-pointer items-start gap-2.5 text-sm", f.wide && "sm:col-span-2")}>
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={!!v[f.key]} onChange={(e) => set(f.key, e.target.checked)} />
                <span><span className="font-medium text-ink-800">{f.label}</span>{hint && <span className="block text-[12.5px] text-ink-500">{hint}</span>}</span>
              </label>
            );
          }
          return (
            <Field key={f.key} label={f.label} required={f.required && !(f.secret && status.hasSecret)} hint={f.secret && status.hasSecret ? "Saved. Leave empty to keep it, or type a new one to replace it." : hint} className={clsx(f.wide && "sm:col-span-2")}>
              {f.type === "select" ? (
                <Select id={id} value={String(v[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)}>
                  {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              ) : (
                <Input
                  id={id}
                  type={f.type === "password" ? "password" : "text"}
                  inputMode={f.type === "number" ? "numeric" : undefined}
                  autoComplete={f.secret ? "new-password" : "off"}
                  spellCheck={false}
                  value={String(v[f.key] ?? "")}
                  onChange={(e) => set(f.key, e.target.value)}
                  placeholder={f.secret && status.hasSecret ? "••••••••••••" : f.key === "endpoint" && provider ? provider.endpoint : f.placeholder}
                  className={clsx((f.secret || f.key === "endpoint" || f.key === "accessKeyId" || f.key === "phoneNumberId") && "font-mono text-[13px]")}
                />
              )}
            </Field>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <p className="mr-auto flex items-center gap-1.5 text-[12px] text-ink-500"><IconLock size={13} /> Encrypted before it is stored. Secrets are never shown again.</p>
        <Button type="button" variant="ghost" onClick={() => onDone(false)}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!!missing.length} loading={save.isPending}>Save {def.kind === "storage" ? "and test" : "connection"}</Button>
      </div>
    </form>
  );
}

function Row({ def, status }: { def: Def; status: IntegrationStatus }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const test = useAction(() => api.post<{ data: { ok: boolean; message: string } }>("/integrations/test", { target: def.kind, to: def.test ? to : undefined }).then((r) => r.data), { onSuccess: setResult });
  const disconnect = useAction(() => api.delete(`/integrations/${def.kind}`), { success: `${def.name} disconnected`, invalidate: [["integrations"], ["gallery"], ["galleries"]], onSuccess: () => { setConfirmOff(false); setResult(null); } });
  useEffect(() => { if (open) setResult(null); }, [open]);

  const where = status.source === "app" ? `Saved here${status.savedBy ? ` by ${status.savedBy}` : ""}${status.savedAt ? ` ${ago(status.savedAt)}` : ""}` : status.source === "env" ? "Set on the server" : null;

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", status.configured ? "bg-emerald-50 text-emerald-600" : "bg-ink-100 text-ink-400")}>{def.icon}</span>
        <div className="min-w-0 flex-1 basis-56">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-900">{def.name} <Badge tone={status.configured ? "green" : "gray"}>{status.configured ? "Configured" : "Not connected"}</Badge></p>
          <p className="mt-0.5 break-words text-[12.5px] text-ink-500">{status.configured ? def.detail(status) : def.missing}{status.configured && where && <span className="text-ink-400"> · {where}</span>}</p>
        </div>
        {!open && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {status.configured && def.test && <Input type={def.test.type} aria-label={def.test.label} placeholder={def.test.placeholder} value={to} onChange={(e) => setTo(e.target.value)} className="h-9 min-w-0 flex-1 sm:w-44 sm:flex-none" />}
            {status.configured && <Button size="sm" disabled={!!def.test && !to.trim()} loading={test.isPending} onClick={() => test.mutate(undefined)}>{def.test ? "Send test" : "Test connection"}</Button>}
            <Button size="sm" variant={status.configured ? "secondary" : "primary"} onClick={() => setOpen(true)}>{status.source === "app" ? "Edit" : status.configured ? "Change" : "Connect"}</Button>
            {status.source === "app" && <Button size="sm" variant="ghost" aria-label={`Disconnect ${def.name}`} title="Disconnect" icon={<IconPlugConnectedX size={16} />} onClick={() => setConfirmOff(true)} />}
          </div>
        )}
      </div>
      {status.unreadable && !open && <p className="mt-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-800">The saved keys can no longer be read because the server's encryption key changed. Press {status.configured ? "Change" : "Connect"} and enter them again.</p>}
      {result && !open && <p role="status" className={clsx("mt-2 rounded-xl px-3.5 py-2.5 text-[13px]", result.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800")}>{result.ok ? "✓" : "✕"} {result.message}</p>}
      {open && <ConfigForm def={def} status={status} onDone={(saved) => { setOpen(false); if (saved && !def.test) test.mutate(undefined); }} />}
      <ConfirmModal open={confirmOff} onClose={() => setConfirmOff(false)} onConfirm={() => disconnect.mutate(undefined)} loading={disconnect.isPending} danger title={`Disconnect ${def.name}?`} confirmLabel="Disconnect">
        <p>The saved keys are deleted from this app. {def.kind === "storage" ? "Files stay in your bucket, but galleries uploaded to it will stop showing until you connect it again." : "Messages will be logged as skipped until you connect it again."}</p>
      </ConfirmModal>
    </li>
  );
}

export function IntegrationsCard() {
  const q = useIntegrations();
  const d = q.data;
  return (
    <Card title="Integrations" description="Connect your own photo storage, email and WhatsApp. Enter the keys here — they are encrypted and only the server can read them.">
      {!d ? <SkeletonRows rows={3} className="p-0" /> : (
        <>
          <ul className="-my-1 divide-y divide-ink-100">
            {DEFS.map((def) => <Row key={def.kind} def={def} status={d[def.kind]} />)}
          </ul>
          {!d.encryptionKeySet && <p className="mt-4 border-t border-ink-100 pt-3 text-[12px] leading-relaxed text-ink-500">Before going live, set <code className="rounded bg-ink-100 px-1">SETTINGS_ENCRYPTION_KEY</code> on the server to a long random value. Without it the encryption key is tied to the database address, and saved keys would need re-entering if that ever changes.</p>}
        </>
      )}
    </Card>
  );
}
