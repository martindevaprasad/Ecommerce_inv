import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { IconCopy, IconLock, IconPlugConnectedX } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { toast } from "@/lib/store";
import { ago } from "@/lib/format";
import { PROVIDER_LABEL, ProviderIcon, useMeetingProviders, type MeetingProviderInfo, type ProviderId } from "@/lib/meetings";
import { Badge, Button, Card, Field, Input, SkeletonRows } from "@/components/ui";
import { ConfirmModal } from "@/components/ConfirmModal";

/**
 * Video meeting providers. The list, the forms and the setup steps all come
 * from the server (services/meetings), so a new provider needs no change here.
 *
 *   OAuth providers (Google Meet): "Connect" sends the browser to the provider's
 *   sign-in page; the server stores the tokens and sends the browser back here
 *   with ?meetings=<provider>&result=connected|error.
 *   Credentials providers (Zoom): the keys are typed in and checked on save.
 */

function CredentialsForm({ p, onDone }: { p: MeetingProviderInfo; onDone: () => void }) {
  const [v, setV] = useState<Record<string, string>>(() => ({ ...Object.fromEntries((p.fields ?? []).map((f) => [f.key, ""])), ...(p.connection?.form ?? {}) }));
  const saved = p.connection?.hasSecret ?? {};
  const missing = (p.fields ?? []).filter((f) => f.required && !v[f.key]?.trim() && !(f.secret && saved[f.key]));
  const save = useAction(() => api.put<{ data: { accountEmail: string | null } }>(`/meetings/providers/${p.id}`, v), {
    success: (r) => `${p.label} connected${r.data.accountEmail ? ` as ${r.data.accountEmail}` : ""}`,
    invalidate: [["meeting-providers"]],
    onSuccess: onDone,
  });
  return (
    <form className="mt-3 w-full rounded-2xl border border-ink-200 bg-ink-50/60 p-4" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (!missing.length) save.mutate(undefined); }}>
      {!!p.setup?.length && (
        <ol className="mb-4 list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-ink-600">
          {p.setup.map((s) => <li key={s}>{s}</li>)}
        </ol>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {(p.fields ?? []).map((f) => (
          <Field key={f.key} label={f.label} required={f.required && !(f.secret && saved[f.key])} hint={f.secret && saved[f.key] ? "Saved. Leave empty to keep it, or type a new one to replace it." : f.hint}>
            <Input
              type={f.secret ? "password" : "text"}
              autoComplete={f.secret ? "new-password" : "off"}
              spellCheck={false}
              className="font-mono text-[13px]"
              placeholder={f.secret && saved[f.key] ? "••••••••••••" : f.placeholder}
              value={v[f.key] ?? ""}
              onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <p className="mr-auto flex items-center gap-1.5 text-[12px] text-ink-500"><IconLock size={13} /> Encrypted before it is stored. Checked with {p.label} when you save.</p>
        <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!!missing.length} loading={save.isPending}>Save and test</Button>
      </div>
    </form>
  );
}

function ProviderRow({ p }: { p: MeetingProviderInfo }) {
  const [open, setOpen] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const c = p.connection;
  const reauth = c?.status === "NEEDS_REAUTH";

  const connect = useAction(() => api.post<{ data: { url: string } }>(`/meetings/providers/${p.id}/connect`), { onSuccess: (r) => { window.location.href = r.data.url; } });
  const test = useAction(() => api.post<{ data: { ok: boolean; message: string } }>(`/meetings/providers/${p.id}/test`).then((r) => r.data), { onSuccess: setResult, invalidate: [["meeting-providers"]] });
  const disconnect = useAction(() => api.delete(`/meetings/providers/${p.id}`), { success: `${p.label} disconnected`, invalidate: [["meeting-providers"]], onSuccess: () => { setConfirmOff(false); setResult(null); } });

  const start = () => (p.auth === "oauth" ? connect.mutate(undefined) : setOpen(true));
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success("Copied"));

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", c && !reauth ? "bg-emerald-50 text-emerald-600" : reauth ? "bg-amber-50 text-amber-600" : "bg-ink-100 text-ink-400")}><ProviderIcon id={p.id} size={19} /></span>
        <div className="min-w-0 flex-1 basis-56">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-900">
            {p.label}
            <Badge tone={reauth ? "amber" : c ? "green" : "gray"}>{reauth ? "Reconnect needed" : c ? "Connected" : p.available ? "Not connected" : "Not set up on the server"}</Badge>
          </p>
          <p className="mt-0.5 break-words text-[12.5px] text-ink-500">
            {c ? <>{c.accountEmail ? `Signed in as ${c.accountEmail}` : "Connected"}<span className="text-ink-400"> · {c.connectedBy ? `by ${c.connectedBy} ` : ""}{ago(c.updatedAt)}</span></> : p.available ? p.description : p.id === "google_meet" ? "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server first — see docs/INTEGRATIONS.md." : p.description}
          </p>
        </div>
        {!open && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {c && !reauth && <Button size="sm" loading={test.isPending} onClick={() => test.mutate(undefined)}>Test connection</Button>}
            {p.available && <Button size="sm" variant={c && !reauth ? "secondary" : "primary"} loading={connect.isPending} onClick={start}>{reauth ? "Reconnect" : c ? (p.auth === "oauth" ? "Switch account" : "Edit") : "Connect"}</Button>}
            {c && <Button size="sm" variant="ghost" aria-label={`Disconnect ${p.label}`} title="Disconnect" icon={<IconPlugConnectedX size={16} />} onClick={() => setConfirmOff(true)} />}
          </div>
        )}
      </div>
      {reauth && c?.lastError && <p className="mt-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">{p.label} stopped accepting this connection ({c.lastError}). New meetings can't be created until you reconnect.</p>}
      {result && !open && <p role="status" className={clsx("mt-2 rounded-xl px-3.5 py-2.5 text-[13px]", result.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800")}>{result.ok ? "✓" : "✕"} {result.message}</p>}
      {c?.webhookUrl && !open && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-ink-50 px-3.5 py-2.5 text-[12.5px] text-ink-600">
          <span className="shrink-0">Webhook address{c.hasSecret?.webhookSecret ? "" : " (add the secret token to use it)"}:</span>
          <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink-800">{c.webhookUrl}</code>
          <Button size="xs" variant="ghost" icon={<IconCopy size={14} />} onClick={() => copy(c.webhookUrl!)}>Copy</Button>
        </div>
      )}
      {open && <CredentialsForm p={p} onDone={() => setOpen(false)} />}
      <ConfirmModal open={confirmOff} onClose={() => setConfirmOff(false)} onConfirm={() => disconnect.mutate(undefined)} loading={disconnect.isPending} danger title={`Disconnect ${p.label}?`} confirmLabel="Disconnect">
        <p>The app forgets this {p.label} connection{p.auth === "oauth" ? " and gives up its access to the account" : ""}. Meetings already scheduled keep their links, but they can't be moved or cancelled from here until you connect again.</p>
      </ConfirmModal>
    </li>
  );
}

export function MeetingsCard() {
  const q = useMeetingProviders();
  const [params, setParams] = useSearchParams();

  // Back from a provider's sign-in page.
  useEffect(() => {
    const provider = params.get("meetings") as ProviderId | null;
    if (!provider) return;
    const label = PROVIDER_LABEL[provider] ?? provider;
    if (params.get("result") === "connected") toast.success(`${label} connected`);
    else toast.error(`Couldn't connect ${label}`, params.get("message") ?? undefined);
    const next = new URLSearchParams(params);
    ["meetings", "result", "message"].forEach((k) => next.delete(k));
    setParams(next, { replace: true });
    document.getElementById("meetings")?.scrollIntoView({ block: "start" });
  }, [params, setParams]);

  return (
    <div id="meetings" className="scroll-mt-24">
      <Card title="Online meetings" description="Connect Google Meet or Zoom to schedule video calls from an enquiry or a booking. The join link is sent to the client by email and WhatsApp.">
        {!q.data ? <SkeletonRows rows={2} className="p-0" /> : (
          <ul className="-my-1 divide-y divide-ink-100">
            {q.data.map((p) => <ProviderRow key={p.id} p={p} />)}
          </ul>
        )}
      </Card>
    </div>
  );
}
