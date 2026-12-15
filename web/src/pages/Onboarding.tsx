import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { IconArrowLeft, IconArrowRight, IconCheck } from "@tabler/icons-react";
import { BokehLogo } from "@/components/Logo";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { useMe, useSwitchOrg } from "@/lib/session";
import { toast } from "@/lib/store";
import { money } from "@/lib/format";
import { Button, Field, Input, Select, StickyActionBar } from "@/components/ui";

const BUSINESS_TYPES = ["Wedding Photography", "Portrait Photography", "Commercial Photography", "Event Photography", "Product Photography", "School Photography", "Photography Agency", "Multi-branch Studio"];
const COLORS = ["#7c3aed", "#5b5fc7", "#2563eb", "#0891b2", "#059669", "#d97706", "#e11d48", "#18181b"];
const SERVICE_PRESETS = [
  { name: "Wedding photography", category: "Photography", basePrice: 40000 },
  { name: "Pre-wedding shoot", category: "Photography", basePrice: 25000 },
  { name: "Engagement photography", category: "Photography", basePrice: 20000 },
  { name: "Maternity shoot", category: "Photography", basePrice: 12000 },
  { name: "Newborn shoot", category: "Photography", basePrice: 10000 },
  { name: "Portrait session", category: "Photography", basePrice: 5000 },
  { name: "Corporate event coverage", category: "Photography", basePrice: 25000 },
  { name: "Product photography", category: "Commercial", basePrice: 800 },
  { name: "Cinematography", category: "Video", basePrice: 45000 },
  { name: "Photo albums & prints", category: "Prints", basePrice: 15000 },
];
const STEPS = ["Business", "Primary branch", "Services", "Review"];
const DRAFT_KEY = "shutterdesk.onboarding-draft";

interface Draft {
  step: number;
  name: string;
  slug: string;
  businessType: string;
  email: string;
  phone: string;
  brandColor: string;
  branch: { name: string; code: string; city: string; state: string; address: string; phone: string };
  services: string[];
}

const emptyDraft: Draft = {
  step: 0, name: "", slug: "", businessType: BUSINESS_TYPES[0], email: "", phone: "", brandColor: COLORS[0],
  branch: { name: "", code: "", city: "", state: "", address: "", phone: "" },
  services: ["Wedding photography", "Pre-wedding shoot", "Photo albums & prints"],
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);

/** Guided, resumable organization setup (the draft survives a closed tab). */
export default function Onboarding() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const switchOrg = useSwitchOrg();
  const { data: me } = useMe();
  const [d, setD] = useState<Draft>(() => {
    try {
      return { ...emptyDraft, ...JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "{}") };
    } catch {
      return emptyDraft;
    }
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(d)), [d]);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setBranch = (patch: Partial<Draft["branch"]>) => setD((x) => ({ ...x, branch: { ...x.branch, ...patch } }));

  const slug = useDebounced(d.slug, 300);
  const slugCheck = useQuery({
    queryKey: ["slug", slug],
    queryFn: () => api.get<{ available: boolean }>("/organizations/slug-available", { slug }),
    enabled: slug.length >= 2,
  });

  const valid = [
    d.name.trim().length >= 2 && d.slug.length >= 2 && slugCheck.data?.available !== false,
    d.branch.name.trim().length >= 2 && d.branch.code.trim().length >= 2 && d.branch.city.trim().length >= 2,
    true,
    true,
  ];

  const submit = async () => {
    setSaving(true);
    try {
      const res = await api.post<{ data: { id: string } }>("/organizations", {
        name: d.name, slug: d.slug, businessType: d.businessType, email: d.email, phone: d.phone, brandColor: d.brandColor,
        branch: d.branch,
        services: SERVICE_PRESETS.filter((s) => d.services.includes(s.name)),
      });
      localStorage.removeItem(DRAFT_KEY);
      await qc.invalidateQueries({ queryKey: ["me"] });
      switchOrg(res.data.id);
      toast.success("Workspace created", `Welcome to ${d.name}!`);
      navigate("/dashboard");
    } catch (e) {
      toast.error("Couldn't create workspace", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <header className="flex items-center justify-between border-b border-ink-200 max-md:px-4 max-md:pt-safe classic:h-16 classic:bg-surface classic:px-6 classic:max-md:h-[calc(64px+env(safe-area-inset-top))] teams:h-12 teams:bg-chrome teams:px-5 teams:max-md:h-[calc(48px+env(safe-area-inset-top))]">
        <BokehLogo size={26} />
        {!!me?.memberships.length && <Button variant="ghost" onClick={() => navigate("/dashboard")}>Cancel</Button>}
      </header>

      <div className="mx-auto max-w-2xl px-4 py-10 max-md:py-6">
        <h1 className="classic:text-2xl classic:font-bold teams:text-[24px] teams:font-semibold">Set up your studio</h1>
        <p className="mt-1 text-sm text-ink-500">A few details and your workspace is ready. You can change everything later — progress is saved as you go.</p>

        {/* Stepper */}
        <ol className="mt-8 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2">
              <span className={clsx("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold", i < d.step ? "bg-brand-600 text-white" : i === d.step ? "bg-brand-100 text-brand-700 ring-2 ring-brand-600" : "bg-ink-200 text-ink-500")}>
                {i < d.step ? <IconCheck size={14} /> : i + 1}
              </span>
              <span className={clsx("hidden text-sm font-medium sm:block", i === d.step ? "text-ink-900" : "text-ink-500")}>{s}</span>
              {i < STEPS.length - 1 && <span className={clsx("h-px flex-1", i < d.step ? "bg-brand-600" : "bg-ink-200")} />}
            </li>
          ))}
        </ol>

        <div className="card mt-6 p-6 max-md:p-4">
          {d.step === 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Studio name" required className="sm:col-span-2">
                <Input autoFocus autoComplete="organization" value={d.name} placeholder="LensCraft Photography" onChange={(e) => set({ name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} />
              </Field>
              <Field label="Workspace URL" required className="sm:col-span-2" error={slugCheck.data?.available === false ? "That URL is taken" : undefined} hint={slugCheck.data?.available ? "Available ✓" : undefined}>
                <div className="flex items-center overflow-hidden bg-surface classic:rounded-lg classic:border classic:border-ink-200 classic:focus-within:border-brand-500 classic:focus-within:ring-4 classic:focus-within:ring-brand-500/10 teams:rounded-md teams:border teams:border-ink-300 teams:focus-within:border-b-2 teams:focus-within:border-b-brand-600">
                  <span className="border-r border-ink-200 bg-ink-50 px-3 py-2 text-sm text-ink-500">app.kromac.studio/o/</span>
                  <input className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="Workspace URL" value={d.slug} onChange={(e) => (setSlugTouched(true), set({ slug: slugify(e.target.value) }))} />
                </div>
              </Field>
              <Field label="Business type" className="sm:col-span-2">
                <Select value={d.businessType} onChange={(e) => set({ businessType: e.target.value })}>
                  {BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
              <Field label="Business email"><Input type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} /></Field>
              <Field label="Business phone"><Input type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
              <Field label="Brand colour" className="sm:col-span-2">
                <div className="flex gap-2">
                  {COLORS.map((c) => (
                    <button key={c} type="button" onClick={() => set({ brandColor: c })} className={clsx("h-8 w-8 rounded-full ring-offset-2 transition", d.brandColor === c && "ring-2 ring-ink-900")} style={{ background: c }} aria-label={c} />
                  ))}
                </div>
              </Field>
            </div>
          )}

          {d.step === 1 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
              <Field label="Branch name" required className="sm:col-span-4"><Input autoFocus value={d.branch.name} placeholder="Chennai Studio" onChange={(e) => setBranch({ name: e.target.value })} /></Field>
              <Field label="Code" required className="sm:col-span-2" hint="2–5 letters"><Input autoCapitalize="characters" value={d.branch.code} maxLength={5} placeholder="CHN" onChange={(e) => setBranch({ code: e.target.value.toUpperCase() })} /></Field>
              <Field label="City" required className="sm:col-span-3"><Input autoComplete="address-level2" value={d.branch.city} onChange={(e) => setBranch({ city: e.target.value })} /></Field>
              <Field label="State" className="sm:col-span-3"><Input autoComplete="address-level1" value={d.branch.state} onChange={(e) => setBranch({ state: e.target.value })} /></Field>
              <Field label="Address" className="sm:col-span-6"><Input autoComplete="street-address" value={d.branch.address} onChange={(e) => setBranch({ address: e.target.value })} /></Field>
              <Field label="Contact number" className="sm:col-span-3"><Input type="tel" value={d.branch.phone} onChange={(e) => setBranch({ phone: e.target.value })} /></Field>
              <p className="text-xs text-ink-500 sm:col-span-6">Single-location studio? This becomes your only branch — you can add more later from Team & branches.</p>
            </div>
          )}

          {d.step === 2 && (
            <div>
              <p className="mb-4 text-sm text-ink-600">Pick the services you offer. Prices are starting points you can edit later.</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SERVICE_PRESETS.map((s) => {
                  const on = d.services.includes(s.name);
                  return (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => set({ services: on ? d.services.filter((x) => x !== s.name) : [...d.services, s.name] })}
                      className={clsx("flex items-center gap-3 rounded-xl border p-3 text-left transition", on ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-ink-200 hover:border-ink-300")}
                    >
                      <span className={clsx("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border", on ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300")}>{on && <IconCheck size={13} />}</span>
                      <span className="flex-1">
                        <span className="block text-sm font-medium text-ink-900">{s.name}</span>
                        <span className="block text-xs text-ink-500">{s.category} · from {money(s.basePrice)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {d.step === 3 && (
            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 rounded-xl" style={{ background: d.brandColor }} />
                <div>
                  <p className="font-semibold text-ink-900">{d.name}</p>
                  <p className="text-ink-500">{d.businessType} · /o/{d.slug}</p>
                </div>
              </div>
              <div className="rounded-lg bg-ink-50 p-3">
                <p className="font-medium text-ink-800">{d.branch.name} ({d.branch.code})</p>
                <p className="text-ink-500">{[d.branch.address, d.branch.city, d.branch.state].filter(Boolean).join(", ")}</p>
              </div>
              <div>
                <p className="mb-1.5 font-medium text-ink-800">{d.services.length} services</p>
                <div className="flex flex-wrap gap-1.5">{d.services.map((s) => <span key={s} className="rounded-md bg-ink-100 px-2 py-0.5 text-xs text-ink-700">{s}</span>)}</div>
              </div>
              <p className="text-ink-500">Next: create packages, invite your team and import customers from the onboarding checklist on your dashboard.</p>
            </div>
          )}
        </div>

        <StickyActionBar className="mt-5 !justify-between">
          <Button variant="ghost" icon={<IconArrowLeft size={16} />} disabled={d.step === 0} onClick={() => set({ step: d.step - 1 })}>Back</Button>
          {d.step < STEPS.length - 1 ? (
            <Button variant="primary" disabled={!valid[d.step]} onClick={() => set({ step: d.step + 1 })}>
              Continue <IconArrowRight size={16} />
            </Button>
          ) : (
            <Button variant="primary" loading={saving} onClick={submit}>Create workspace</Button>
          )}
        </StickyActionBar>
      </div>
    </div>
  );
}
