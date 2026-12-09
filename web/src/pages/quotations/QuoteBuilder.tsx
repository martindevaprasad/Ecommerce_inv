import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { format } from "date-fns";
import { IconArchive, IconArrowLeft, IconCheck, IconCopy, IconDotsVertical, IconDownload, IconPlus, IconSend, IconShare, IconTrash, IconX } from "@tabler/icons-react";
import type { QuoteSection, TermsSection } from "@shared/domain";
import { api } from "@/lib/api";
import { useAction, useBreadcrumb, usePageMeta } from "@/lib/hooks";
import { useCan, useOrg } from "@/lib/session";
import { useDevice } from "@/lib/device";
import { toast } from "@/lib/store";
import { money } from "@/lib/format";
import { QuotePdf, type QuoteDoc } from "@/documents/QuotePdf";
import { PdfPreview, blobToBase64, renderPdf, saveBlob, sharePdf } from "@/documents/pdf";
import { QUOTE_THEME_LIST, THEME_GROUPS, type QuoteTheme } from "@/documents/themes";
import { H, SVG_PRIMS, ThemeArt, W } from "@/documents/art";
import { Button, Card, ErrorState, Field, Input, Menu, MenuItem, MenuSeparator, Modal, PageHeader, Segmented, Skeleton, StatusBadge, StickyActionBar, Textarea } from "@/components/ui";
import { ConfirmModal } from "@/components/ConfirmModal";
import type { Quotation } from "./Quotations";

interface Defaults {
  theme: string;
  heading: string;
  terms: TermsSection[];
}

interface Form {
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  leadId: string | null;
  customerId: string | null;
  title: string;
  heading: string;
  theme: string;
  sections: QuoteSection[];
  customTerms: boolean;
  terms: TermsSection[];
  showTerms: boolean;
  notes: string;
  discount: string;
  issueDate: string;
  validUntil: string;
}

const iso = (d: Date | string) => format(new Date(d), "yyyy-MM-dd");
const blankSection = (): QuoteSection => ({ title: "", dateLabel: "", items: [], amount: 0 });
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/** A miniature of the design, drawn from the theme's own colours and panel shape. */
/** A real miniature of the design: the same artwork as the PDF, with grey bars standing in for the text. */
function ThemeCard({ t, active, onPick }: { t: QuoteTheme; active: boolean; onPick: () => void }) {
  const c = t.content;
  const inner = W - 2 * c.side;
  return (
    <button type="button" onClick={onPick} role="radio" aria-checked={active} title={t.mood} className={clsx("group rounded-xl p-1.5 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500", active ? "bg-brand-50 ring-2 ring-brand-500" : "hover:bg-ink-50")}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full overflow-hidden rounded-lg shadow-sm" aria-hidden>
        <ThemeArt P={SVG_PRIMS} t={t} />
        <rect x={W / 2 - 95} y={c.top + 6} width={190} height={34} rx={5} fill={t.accent} />
        <rect x={c.side} y={c.top + 58} width={inner} height={3} fill={t.rule} />
        <rect x={c.side + 8} y={c.top + 72} width={inner * 0.55} height={12} rx={4} fill={t.ink} opacity={0.75} />
        <rect x={c.side + 8} y={c.top + 94} width={inner * 0.4} height={8} rx={4} fill={t.muted} opacity={0.6} />
        <rect x={c.side} y={c.top + 114} width={inner} height={3} fill={t.rule} />
        {[0, 1, 2, 3].map((k) => <rect key={k} x={W / 2 - inner * 0.3} y={c.top + 160 + k * 52} width={inner * (0.42 + (k % 2) * 0.12)} height={12} rx={4} fill={t.ink} opacity={0.5} />)}
        <rect x={W / 2 - 80} y={H - c.bottom - 74} width={160} height={22} rx={5} fill={t.accent} opacity={0.9} />
      </svg>
      <p className="mt-1.5 truncate px-0.5 text-[11.5px] font-medium text-ink-800">{t.name}</p>
    </button>
  );
}

export default function QuoteBuilder() {
  const { id } = useParams();
  const isNew = !id;
  const [params] = useSearchParams();
  const leadId = params.get("leadId");
  const nav = useNavigate();
  const can = useCan();
  const { organization: org } = useOrg();
  const canManage = can("quotations.manage");
  const { isMobile } = useDevice();

  const defaults = useQuery({ queryKey: ["quotations", "defaults"], queryFn: () => api.get<{ data: Defaults }>("/quotations/defaults").then((r) => r.data) });
  const existing = useQuery({ queryKey: ["quotation", id], enabled: !isNew, queryFn: () => api.get<{ data: Quotation }>(`/quotations/${id}`).then((r) => r.data) });
  const lead = useQuery({
    queryKey: ["lead", leadId],
    enabled: isNew && !!leadId && can("leads.read"),
    queryFn: () => api.get<{ data: { id: string; name: string; phone: string | null; email: string | null; eventType: string; eventDate: string | null; budget: number | null } }>(`/leads/${leadId}`).then((r) => r.data),
  });
  const packages = useQuery({
    queryKey: ["packages"],
    enabled: can("catalog.read"),
    queryFn: () => api.get<{ data: { id: string; name: string; price: number; items: { quantity: number; service: { name: string } }[] }[] }>("/packages").then((r) => r.data),
  });

  const [f, setF] = useState<Form | null>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [sendOpen, setSendOpen] = useState(false);
  const [notify, setNotify] = useState(true);
  const [confirm, setConfirm] = useState<"archive" | "delete" | null>(null);
  const [busy, setBusy] = useState<"download" | "share" | null>(null);

  // Seed the form once its sources have loaded.
  useEffect(() => {
    if (f || !defaults.data) return;
    if (!isNew) {
      const q = existing.data;
      if (!q) return;
      setF({
        clientName: q.clientName, clientPhone: q.clientPhone ?? "", clientEmail: q.clientEmail ?? "", leadId: q.leadId, customerId: q.customerId,
        title: q.title, heading: q.heading ?? defaults.data.heading, theme: q.theme,
        sections: q.sections.length ? q.sections : [blankSection()],
        customTerms: !!q.terms, terms: q.terms ?? defaults.data.terms, showTerms: q.showTerms,
        notes: q.notes ?? "", discount: q.discount ? String(q.discount) : "", issueDate: iso(q.issueDate), validUntil: iso(q.validUntil),
      });
      return;
    }
    if (leadId && can("leads.read") && !lead.data && !lead.isError) return;
    const l = lead.data;
    const today = new Date();
    setF({
      clientName: l?.name ?? "", clientPhone: l?.phone ?? "", clientEmail: l?.email ?? "", leadId: l?.id ?? null, customerId: null,
      title: "Quote", heading: defaults.data.heading, theme: defaults.data.theme,
      sections: [{ title: l?.eventType ?? "", dateLabel: l?.eventDate ? format(new Date(l.eventDate), "dd.MM.yyyy") : "", items: [], amount: l?.budget ?? 0 }],
      customTerms: false, terms: defaults.data.terms, showTerms: true,
      notes: "", discount: "", issueDate: iso(today), validUntil: iso(new Date(today.getTime() + 15 * 86400_000)),
    });
  }, [f, defaults.data, existing.data, lead.data, lead.isError, isNew, leadId, can]);

  const number = existing.data?.number ?? "Draft";
  useBreadcrumb(isNew ? "New quotation" : existing.data?.number);
  usePageMeta({ title: isNew ? "New quotation" : number, back: "/quotations", hideTabBar: true, fab: null });

  const gross = f?.sections.reduce((s, x) => s + (Number(x.amount) || 0), 0) ?? 0;
  const discount = Number(f?.discount) || 0;
  const total = Math.max(0, gross - discount);

  const doc: QuoteDoc | null = useMemo(
    () =>
      f && {
        number, title: f.title || "Quote", heading: f.heading, clientName: f.clientName || "Client name", issueDate: f.issueDate || new Date(), validUntil: f.validUntil || null,
        theme: f.theme, sections: f.sections.map((s) => ({ ...s, title: s.title || "Your event", amount: Number(s.amount) || 0 })), terms: f.terms, showTerms: f.showTerms, discount, notes: f.notes,
      },
    [f, number, discount],
  );
  const depKey = useMemo(() => JSON.stringify(doc), [doc]);
  const fileName = `${number === "Draft" ? "Quotation" : number} - ${f?.clientName || "client"}.pdf`.replace(/[\\/:*?"<>|]/g, "");

  const payload = () => ({
    clientName: f!.clientName.trim(), clientPhone: f!.clientPhone.trim() || null, clientEmail: f!.clientEmail.trim() || null, leadId: f!.leadId, customerId: f!.customerId,
    title: f!.title.trim() || "Quote", heading: f!.heading.trim() || null, theme: f!.theme,
    sections: f!.sections.map((s) => ({ title: s.title.trim(), dateLabel: s.dateLabel.trim(), items: s.items.map((i) => i.trim()).filter(Boolean), amount: Number(s.amount) || 0 })),
    terms: f!.customTerms ? f!.terms.filter((t) => t.title.trim()).map((t) => ({ title: t.title.trim(), points: t.points.filter(Boolean) })) : null,
    showTerms: f!.showTerms, notes: f!.notes.trim() || null, discount, issueDate: f!.issueDate, validUntil: f!.validUntil,
  });

  const invalidate = [["quotations"], ["quotation"], ["lead"], ["leads"]];
  const save = useAction(() => (isNew ? api.post<{ data: Quotation }>("/quotations", payload()) : api.patch<{ data: Quotation }>(`/quotations/${id}`, payload())), {
    success: "Quotation saved",
    invalidate,
    onSuccess: (r) => isNew && nav(`/quotations/${r.data.id}`, { replace: true }),
  });
  const setStatus = useAction(
    async (v: { status: string; notify?: boolean }) => {
      // Save first so the client gets exactly what is on screen.
      if (v.status === "SENT") await api.patch(`/quotations/${id}`, payload());
      const pdf = v.notify && doc ? await blobToBase64(await renderPdf(<QuotePdf doc={doc} />)) : undefined;
      return api.post<{ queued: number }>(`/quotations/${id}/status`, { status: v.status, notify: !!v.notify, pdf });
    },
    {
      invalidate,
      onSuccess: (r, v) => {
        setSendOpen(false);
        if (v.status !== "SENT") toast.success(`Marked ${v.status.toLowerCase()}`);
        else if (v.notify) toast.success("Marked as sent", r.queued ? `${r.queued} message${r.queued > 1 ? "s" : ""} queued for the client` : "No message was queued");
        else toast.success("Marked as sent");
      },
    },
  );
  const duplicate = useAction(() => api.post<{ data: Quotation }>(`/quotations/${id}/duplicate`), { success: "Copy created", invalidate, onSuccess: (r) => { setF(null); nav(`/quotations/${r.data.id}`); } });
  const archive = useAction((archived: boolean) => api.post(`/quotations/${id}/archive`, { archived }), { success: "Quotation updated", invalidate, onSuccess: () => nav("/quotations") });
  const remove = useAction(() => api.delete(`/quotations/${id}`), { success: "Quotation deleted", invalidate, onSuccess: () => nav("/quotations") });

  if (existing.isError) return <ErrorState error={existing.error} onRetry={() => existing.refetch()} />;
  if (!f || !doc) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96 w-full" /></div>;

  const q = existing.data;
  const locked = q?.status === "ACCEPTED";
  const editable = canManage && !locked;
  const compactBar = isMobile && editable;
  const set = (patch: Partial<Form>) => setF((cur) => (cur ? { ...cur, ...patch } : cur));
  const setSection = (i: number, patch: Partial<QuoteSection>) => set({ sections: f.sections.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const setTerm = (i: number, patch: Partial<TermsSection>) => set({ terms: f.terms.map((t, k) => (k === i ? { ...t, ...patch } : t)) });
  const problem = !f.clientName.trim() || f.clientName.trim().length < 2 ? "Enter the client's name" : f.sections.some((s) => !s.title.trim()) ? "Give every section a title" : !f.issueDate || !f.validUntil ? "Set the issue and validity dates" : null;
  const reach = [f.clientEmail && "email", f.clientPhone && "WhatsApp"].filter(Boolean).join(" and ");

  const download = async () => {
    setBusy("download");
    try {
      saveBlob(await renderPdf(<QuotePdf doc={doc} />), fileName);
    } catch (e) {
      toast.error("Couldn't create the PDF", (e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const share = async () => {
    setBusy("share");
    try {
      const r = await sharePdf(<QuotePdf doc={doc} />, fileName, `Quotation for ${f.clientName}`);
      if (r === "downloaded") toast.info("PDF downloaded", "Sharing isn't available in this browser, so the file was saved instead.");
    } catch (e) {
      toast.error("Couldn't share the PDF", (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const form = (
    <div className="space-y-5">
      <Card title="Client">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Client name" required className="sm:col-span-2"><Input value={f.clientName} disabled={!editable} onChange={(e) => set({ clientName: e.target.value })} placeholder="e.g. Sundramoorthy" /></Field>
          <Field label="Phone" hint="For WhatsApp"><Input type="tel" inputMode="tel" value={f.clientPhone} disabled={!editable} onChange={(e) => set({ clientPhone: e.target.value })} placeholder="+91 98xxx xxxxx" /></Field>
          <Field label="Email"><Input type="email" value={f.clientEmail} disabled={!editable} onChange={(e) => set({ clientEmail: e.target.value })} /></Field>
          <Field label="Issue date" required><Input type="date" value={f.issueDate} disabled={!editable} onChange={(e) => set({ issueDate: e.target.value })} /></Field>
          <Field label="Valid until" required><Input type="date" value={f.validUntil} disabled={!editable} onChange={(e) => set({ validUntil: e.target.value })} /></Field>
        </div>
        {(q?.lead || lead.data) && <p className="mt-3 text-[12.5px] text-ink-500">Linked to enquiry: <Link to="/leads" className="font-medium text-brand-700 hover:underline">{q?.lead?.name ?? lead.data?.name}</Link></p>}
      </Card>

      <Card title="Design" description="Pick a look. The preview updates as you go.">
        <div className="space-y-4" role="radiogroup" aria-label="Quotation design">
          {THEME_GROUPS.map((g) => (
            <div key={g.key}>
              <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-ink-500">{g.label}</p>
              <div className="grid grid-cols-4 gap-2.5 max-sm:grid-cols-3">
                {QUOTE_THEME_LIST.filter((t) => t.group === g.key).map((t) => <ThemeCard key={t.key} t={t} active={f.theme === t.key} onPick={() => editable && set({ theme: t.key })} />)}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Heading line" hint="Shown above the title, e.g. your studio and town"><Input value={f.heading} disabled={!editable} onChange={(e) => set({ heading: e.target.value })} placeholder="VENUS - karaikal" /></Field>
          <Field label="Title"><Input value={f.title} disabled={!editable} maxLength={20} onChange={(e) => set({ title: e.target.value })} placeholder="Quote" /></Field>
        </div>
      </Card>

      {f.sections.map((s, i) => (
        <Card
          key={i}
          title={f.sections.length > 1 ? `Page ${i + 1} — ${s.title || "event"}` : "What you are quoting for"}
          description={i === 0 ? "Each section becomes one page with its own list of services and price." : undefined}
          action={editable && f.sections.length > 1 && <Button size="sm" variant="ghost" icon={<IconX size={15} />} onClick={() => set({ sections: f.sections.filter((_, k) => k !== i) })}>Remove</Button>}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Event" required><Input value={s.title} disabled={!editable} onChange={(e) => setSection(i, { title: e.target.value })} placeholder="Engagement and Sadangu" /></Field>
            <Field label="Date" hint="Free text, so a range works too"><Input value={s.dateLabel} disabled={!editable} onChange={(e) => setSection(i, { dateLabel: e.target.value })} placeholder="13.03.2027 to 14.03.2027" /></Field>
            <Field label="Services" hint="One per line" className="sm:col-span-2">
              <Textarea rows={Math.max(5, s.items.length + 1)} value={s.items.join("\n")} disabled={!editable} onChange={(e) => setSection(i, { items: e.target.value.split("\n") })} placeholder={"TRADITIONAL PHOTO\nTRADITIONAL VIDEO\nCANDID VIDEO\nSYNTHETIC ALBUM 150 PHOTOS"} />
            </Field>
            <Field label="Amount (₹)" required><Input type="number" inputMode="numeric" min={0} value={s.amount || ""} disabled={!editable} onChange={(e) => setSection(i, { amount: Number(e.target.value) })} placeholder="50000" /></Field>
            {editable && !!packages.data?.length && (
              <Field label="Fill from a package">
                <Menu trigger={() => <Button className="w-full justify-between">Choose package</Button>} title="Packages">
                  {(close) => packages.data!.map((p) => (
                    <MenuItem key={p.id} onClick={() => { close(); setSection(i, { items: p.items.map((it) => `${it.quantity > 1 ? `${it.quantity} × ` : ""}${it.service.name}`), amount: p.price, title: s.title || p.name }); }}>
                      {p.name} · {money(p.price)}
                    </MenuItem>
                  ))}
                </Menu>
              </Field>
            )}
          </div>
        </Card>
      ))}
      {editable && f.sections.length < 12 && <Button icon={<IconPlus size={16} />} onClick={() => set({ sections: [...f.sections, blankSection()] })}>Add another event</Button>}

      <Card title="Total">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Discount (₹)"><Input type="number" inputMode="numeric" min={0} value={f.discount} disabled={!editable} onChange={(e) => set({ discount: e.target.value })} placeholder="0" /></Field>
          <div className="flex items-end justify-between rounded-xl bg-ink-50 px-4 py-3">
            <span className="text-sm text-ink-500">Total amount</span>
            <span className="font-display text-2xl font-semibold tabular-nums text-ink-900">{money(total)}</span>
          </div>
          <Field label="Note on the quote" hint="Optional, printed under the total" className="sm:col-span-2"><Input value={f.notes} disabled={!editable} maxLength={300} onChange={(e) => set({ notes: e.target.value })} placeholder="Travel and stay outside Karaikal charged at actuals" /></Field>
        </div>
      </Card>

      <Card
        title="Terms & conditions"
        description={f.customTerms ? "Edited for this quotation only." : "Using your studio's standard terms (change them in Settings)."}
        action={
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-700">
            <input type="checkbox" checked={f.showTerms} disabled={!editable} onChange={(e) => set({ showTerms: e.target.checked })} /> Include page
          </label>
        }
      >
        {!f.showTerms ? <p className="text-sm text-ink-500">The terms page is left out of this quotation.</p> : !f.customTerms ? (
          <div className="space-y-3">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-700">{f.terms.map((t, i) => <li key={i}>{t.title} <span className="text-ink-400">· {t.points.length} point{t.points.length === 1 ? "" : "s"}</span></li>)}</ol>
            {editable && <Button size="sm" onClick={() => set({ customTerms: true })}>Edit for this quotation</Button>}
          </div>
        ) : (
          <div className="space-y-4">
            {f.terms.map((t, i) => (
              <div key={i} className="rounded-xl border border-ink-200 p-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-ink-400">{i + 1}.</span>
                  <Input value={t.title} disabled={!editable} onChange={(e) => setTerm(i, { title: e.target.value })} placeholder="Heading" aria-label={`Terms heading ${i + 1}`} />
                  {editable && <Button size="sm" variant="ghost" aria-label="Remove section" icon={<IconX size={15} />} onClick={() => set({ terms: f.terms.filter((_, k) => k !== i) })} />}
                </div>
                <Textarea className="mt-2" rows={Math.max(2, t.points.length + 1)} value={t.points.join("\n")} disabled={!editable} onChange={(e) => setTerm(i, { points: e.target.value.split("\n") })} onBlur={(e) => setTerm(i, { points: lines(e.target.value) })} placeholder="One point per line" aria-label={`Terms points ${i + 1}`} />
              </div>
            ))}
            {editable && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" icon={<IconPlus size={15} />} onClick={() => set({ terms: [...f.terms, { title: "", points: [] }] })}>Add section</Button>
                <Button size="sm" variant="ghost" onClick={() => set({ customTerms: false, terms: defaults.data!.terms })}>Back to standard terms</Button>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );

  return (
    <div>
      <Link to="/quotations" className="mb-4 hidden items-center gap-1 text-sm text-ink-500 hover:text-ink-800 xl:inline-flex"><IconArrowLeft size={16} /> Quotations</Link>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{isNew ? "New quotation" : number}{q && <StatusBadge status={q.archivedAt ? "ARCHIVED" : q.status} />}</span>}
        description={locked ? "Accepted quotations are locked. Duplicate it to make a revised version." : `${f.sections.length} page${f.sections.length > 1 ? "s" : ""}${f.showTerms ? " + terms" : ""} · ${money(total)}`}
        actions={
          <StickyActionBar>
            {/* Phones: Save and Mark as sent stay as buttons; download and share move into the ⋮ menu. */}
            {!compactBar && <Button icon={<IconDownload size={16} />} loading={busy === "download"} onClick={download}>Download PDF</Button>}
            {!compactBar && <Button className="xl:hidden" icon={<IconShare size={16} />} loading={busy === "share"} onClick={share}>Share</Button>}
            {editable && <Button variant={isNew || q?.status !== "DRAFT" ? "primary" : "secondary"} disabled={!!problem} title={problem ?? undefined} loading={save.isPending} onClick={() => save.mutate(undefined)}>{isNew ? "Save quotation" : "Save"}</Button>}
            {editable && q && (q.status === "DRAFT" || q.status === "EXPIRED") && <Button variant="primary" icon={<IconSend size={16} />} disabled={!!problem} onClick={() => setSendOpen(true)}>Mark as sent</Button>}
            {((q && canManage) || compactBar) && (
              <div className="max-md:!w-12 max-md:!flex-none">
              <Menu align="right" title="Quotation" trigger={() => <Button aria-label="More actions" className="max-md:!h-12 max-md:!w-12 max-md:justify-center" icon={<IconDotsVertical size={16} />} />}>
                {(close) => (
                  <>
                    {compactBar && <MenuItem icon={<IconDownload size={16} />} onClick={() => (close(), download())}>Download PDF</MenuItem>}
                    {compactBar && <MenuItem icon={<IconShare size={16} />} onClick={() => (close(), share())}>Share</MenuItem>}
                    {compactBar && q && canManage && <MenuSeparator />}
                    {q && canManage && <>
                    {q.status === "SENT" && <MenuItem icon={<IconCheck size={16} />} onClick={() => (close(), setStatus.mutate({ status: "ACCEPTED" }))}>Client accepted</MenuItem>}
                    {q.status === "SENT" && <MenuItem icon={<IconX size={16} />} onClick={() => (close(), setStatus.mutate({ status: "REJECTED" }))}>Client declined</MenuItem>}
                    {q.status === "SENT" && <MenuItem icon={<IconSend size={16} />} onClick={() => (close(), setSendOpen(true))}>Send again</MenuItem>}
                    {(q.status === "SENT" || q.status === "REJECTED") && <MenuItem onClick={() => (close(), setStatus.mutate({ status: "DRAFT" }))}>Back to draft</MenuItem>}
                    <MenuItem icon={<IconCopy size={16} />} onClick={() => (close(), duplicate.mutate(undefined))}>Duplicate</MenuItem>
                    {q.lead && q.status === "ACCEPTED" && can("leads.convert") && <MenuItem onClick={() => (close(), nav("/leads"))}>Go to enquiry to convert</MenuItem>}
                    <MenuSeparator />
                    {q.archivedAt ? <MenuItem icon={<IconArchive size={16} />} onClick={() => (close(), archive.mutate(false))}>Restore from archive</MenuItem> : <MenuItem icon={<IconArchive size={16} />} onClick={() => (close(), setConfirm("archive"))}>Archive</MenuItem>}
                    {q.status !== "ACCEPTED" && <MenuItem danger icon={<IconTrash size={16} />} onClick={() => (close(), setConfirm("delete"))}>Delete</MenuItem>}
                    </>}
                  </>
                )}
              </Menu>
              </div>
            )}
          </StickyActionBar>
        }
      />
      {problem && editable && <p className="-mt-2 mb-4 text-[13px] text-amber-700">{problem} to save.</p>}

      <div className="mb-4 xl:hidden">
        <Segmented value={view} onChange={setView} options={[{ value: "edit", label: "Edit" }, { value: "preview", label: "Preview" }]} className="w-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]">
        <div className={clsx("min-w-0", view === "preview" && "max-xl:hidden")}>{form}</div>
        <div className={clsx(view === "edit" && "max-xl:hidden")}>
          <div className="xl:sticky classic:xl:top-20 teams:xl:top-[108px] xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto xl:pr-1 scrollbar-thin">
            <PdfPreview doc={<QuotePdf doc={doc} />} depKey={depKey} className="mx-auto max-w-[520px]" />
          </div>
        </div>
      </div>

      <Modal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        size="sm"
        title="Mark as sent"
        icon={<IconSend size={18} />}
        footer={<><Button variant="ghost" onClick={() => setSendOpen(false)}>Cancel</Button><Button variant="primary" loading={setStatus.isPending} onClick={() => setStatus.mutate({ status: "SENT", notify: notify && !!reach })}>Mark as sent</Button></>}
      >
        <div className="space-y-3 text-sm text-ink-600">
          <p>This saves the quotation and records it as sent{q?.lead ? ", and moves the enquiry to “Quotation sent”" : ""}.</p>
          {reach ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-ink-200 p-3">
              <input type="checkbox" className="mt-0.5" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
              <span>
                <span className="font-medium text-ink-800">Also send it to {f.clientName} by {reach}</span>
                <span className="mt-0.5 block text-[12.5px] text-ink-500">The PDF is attached to the email. Messages go out only if email or WhatsApp is connected in Settings; otherwise they are logged as skipped.</span>
              </span>
            </label>
          ) : (
            <p className="rounded-xl bg-ink-50 p-3 text-[12.5px]">Add the client's phone or email if you want the app to message them. You can still download the PDF and send it yourself.</p>
          )}
        </div>
      </Modal>
      <ConfirmModal open={confirm === "archive"} onClose={() => setConfirm(null)} onConfirm={() => archive.mutate(true)} loading={archive.isPending} title="Archive this quotation?" confirmLabel="Archive">
        <p>It moves out of your quotation list. You can find it under “Archived” and restore it at any time.</p>
      </ConfirmModal>
      <ConfirmModal open={confirm === "delete"} onClose={() => setConfirm(null)} onConfirm={() => remove.mutate(undefined)} loading={remove.isPending} title="Delete this quotation?" confirmLabel="Delete for good" danger>
        <p>{number} for {f.clientName} will be removed permanently. This cannot be undone.</p>
      </ConfirmModal>
    </div>
  );
}
