import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { IconSettings } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { useCan, useOrg } from "@/lib/session";
import { dateTime } from "@/lib/format";
import { Badge, Button, Card, Field, Input, PageHeader, Pagination, SkeletonRows, StickyActionBar, usePagination } from "@/components/ui";
import { InterfaceStylePicker } from "@/layout/InterfaceStyle";
import { DocumentsCard, JobsCard, MessageLogCard, NotificationsCard } from "./settings/SettingsPanels";
import { IntegrationsCard } from "./settings/IntegrationsCard";
import { MeetingsCard } from "./settings/MeetingsCard";

const COLORS = ["#7c3aed", "#5b5fc7", "#2563eb", "#0891b2", "#059669", "#d97706", "#e11d48", "#18181b"];

export default function Settings() {
  const { organization: org } = useOrg();
  const admin = useCan()("organization.settings.manage");
  const [f, setF] = useState({ name: org.name, businessType: org.businessType, email: org.email ?? "", phone: org.phone ?? "", brandColor: org.brandColor });
  const save = useAction(() => api.patch("/organizations/current", f), { success: "Settings saved", invalidate: [["org"], ["me"]] });
  const audit = useQuery({ queryKey: ["audit"], queryFn: () => api.get<{ data: { id: string; actorName: string; action: string; entity: string; createdAt: string }[] }>("/audit").then((r) => r.data) });
  const auditPages = usePagination(audit.data ?? [], { pageSize: 10, remember: false });

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader icon={<IconSettings />} title="Settings" description="Organization profile, documents, integrations and security log" />
      <div className="space-y-6">
        <Card title="Organization profile" action={<Badge tone="brand">{org.plan} plan</Badge>}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Name"><Input autoComplete="organization" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Business type"><Input value={f.businessType} onChange={(e) => setF({ ...f, businessType: e.target.value })} /></Field>
            <Field label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Phone"><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Workspace URL" hint="Contact support to change"><Input value={`/o/${org.slug}`} disabled /></Field>
            <Field label="Currency · Time zone"><Input value={`${org.currency} · ${org.timezone}`} disabled /></Field>
            <Field label="Brand colour" className="sm:col-span-2">
              <div className="flex flex-wrap gap-2 max-md:gap-3" role="radiogroup" aria-label="Brand colour">
                {COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setF({ ...f, brandColor: c })} role="radio" aria-checked={f.brandColor === c} className={clsx("tap-target h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition active:scale-90 max-md:h-10 max-md:w-10", f.brandColor === c && "ring-2 ring-ink-900")} style={{ background: c }} aria-label={c} />
                ))}
              </div>
            </Field>
          </div>
          <StickyActionBar pin={false} className="mt-5"><Button variant="primary" loading={save.isPending} onClick={() => save.mutate(undefined)}>Save changes</Button></StickyActionBar>
        </Card>

        {admin && <DocumentsCard />}
        {admin && <IntegrationsCard />}
        {admin && <MeetingsCard />}
        {admin && <NotificationsCard />}
        {admin && <JobsCard />}
        {admin && <MessageLogCard />}

        <Card title="Interface style" description="How the app looks on this device. Classic is the default; Teams is an optional customization.">
          <InterfaceStylePicker />
          <p className="mt-3 text-[12.5px] text-ink-500">Saved in this browser. Your brand colour and light or dark mode apply to both styles.</p>
        </Card>

        <Card title="Audit log" description="Security-relevant actions in this organization" bodyClassName="p-0">
          {audit.isLoading ? <SkeletonRows rows={6} /> : (
            <>
            <ul className="divide-y divide-ink-100">
              {auditPages.pageRows.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-sm max-md:flex-wrap max-md:gap-x-2 max-md:gap-y-0.5 max-md:px-4">
                  <code className="rounded bg-ink-100 px-1.5 py-0.5 text-xs text-ink-700">{a.action}</code>
                  <span className="min-w-0 flex-1 truncate text-ink-600">{a.actorName}</span>
                  <span className="text-xs text-ink-400 max-md:w-full">{dateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
            <Pagination state={auditPages} noun="entries" sizes={false} />
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
