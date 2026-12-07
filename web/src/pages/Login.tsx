import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { IconArrowRight, IconCalendarEvent, IconCash, IconLock, IconShieldCheck, IconSparkles, IconTargetArrow } from "@tabler/icons-react";
import { ROLE_LABEL, type Role } from "@shared/permissions";
import { api } from "@/lib/api";
import { useWorkspace } from "@/lib/store";
import { Avatar, Button, Field, Input, Sparkline } from "@/components/ui";
import { BokehMark, PRODUCT_NAME, TAGLINE } from "@/components/Logo";

const schema = z.object({ email: z.string().email("Enter a valid email"), password: z.string().min(1, "Enter your password") });
type Form = z.infer<typeof schema>;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const setOrg = useWorkspace((s) => s.setOrg);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setValue, formState } = useForm<Form>({ resolver: zodResolver(schema) });
  const demo = useQuery({ queryKey: ["demo-accounts"], queryFn: () => api.get<{ name: string; email: string; role: string; organization: string }[]>("/auth/demo-accounts") });

  const onSubmit = async (v: Form) => {
    setError(null);
    try {
      await api.post("/auth/login", v);
      qc.clear();
      setOrg(null);
      navigate((location.state as { from?: string } | null)?.from ?? "/dashboard", { replace: true });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="grid min-h-screen min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Form */}
      <div className="flex flex-col px-6 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))] sm:px-12">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5" aria-label={`${PRODUCT_NAME} home`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]">
              <BokehMark size={21} strokeWidth={1.9} />
            </span>
            <span className="font-display text-lg font-bold text-ink-900">{PRODUCT_NAME}</span>
          </Link>
          <Link to="/" className="text-[13px] font-medium text-ink-500 hover:text-ink-900">← Back to site</Link>
        </div>

        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-12 max-md:py-8">
          <h1 className="text-[28px] font-bold leading-tight">Sign in to your studio</h1>
          <p className="mt-2 text-[13.5px] text-ink-500">Welcome back. Enter your details to access your workspace.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4">
            <Field label="Work email" error={formState.errors.email?.message}>
              <Input type="email" autoComplete="email" enterKeyHint="next" placeholder="you@studio.com" className="h-10" {...register("email")} invalid={!!formState.errors.email} />
            </Field>
            <Field label="Password" error={formState.errors.password?.message}>
              <Input type="password" autoComplete="current-password" enterKeyHint="go" placeholder="••••••••" className="h-10" {...register("password")} invalid={!!formState.errors.password} />
            </Field>
            {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{error}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full justify-center" loading={formState.isSubmitting}>
              Continue <IconArrowRight size={17} />
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-[12px] text-ink-400">
              <IconLock size={13} /> Secured with HttpOnly sessions · Tenant-isolated data
            </p>
          </form>

          {!!demo.data?.length && (
            <div className="mt-10">
              <div className="mb-3 flex items-center gap-3">
                <span className="h-px flex-1 bg-ink-200" />
                <span className="eyebrow">Demo accounts</span>
                <span className="h-px flex-1 bg-ink-200" />
              </div>
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-ink-200 bg-surface p-1.5 shadow-card scrollbar-thin">
                {demo.data.map((a) => (
                  <button
                    key={a.email}
                    type="button"
                    onClick={() => {
                      setValue("email", a.email);
                      setValue("password", "password123");
                      handleSubmit(onSubmit)();
                    }}
                    className="group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-ink-100 active:bg-ink-100 max-md:min-h-[52px]"
                  >
                    <Avatar name={a.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink-900">{a.name}</span>
                      <span className="block truncate text-[11.5px] text-ink-500">{ROLE_LABEL[a.role as Role] ?? a.role} · {a.organization}</span>
                    </span>
                    <IconArrowRight size={15} className="text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-600" />
                  </button>
                ))}
              </div>
              <p className="mt-2 text-center text-[11.5px] text-ink-400">All demo accounts use the password “password123”.</p>
            </div>
          )}
        </div>
        <p className="text-[12px] text-ink-400">© {new Date().getFullYear()} {PRODUCT_NAME} · {TAGLINE}</p>
      </div>

      {/* Showcase panel — intentionally dark in both themes */}
      <div className="relative hidden overflow-hidden bg-zinc-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_10%,rgba(124,58,237,0.35),transparent_55%),radial-gradient(ellipse_at_90%_80%,rgba(14,165,233,0.22),transparent_50%)]" />
        <div className="absolute inset-0 opacity-[0.15] [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />

        <div className="relative flex h-full flex-col justify-center px-14 py-16 xl:px-20">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[12px] font-medium text-violet-200 backdrop-blur">
            <IconSparkles size={14} /> Built for photography studios
          </span>
          <h2 className="mt-6 max-w-lg font-display text-[40px] font-bold leading-[1.1] tracking-tight text-white">
            From first enquiry to <span className="bg-gradient-to-r from-violet-300 to-sky-300 bg-clip-text text-transparent">final gallery</span>.
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-zinc-400">One workspace for leads, bookings, shoots, editing, delivery and payments across every branch.</p>

          {/* Product preview */}
          <div className="relative mt-12 max-w-xl">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[12px] text-zinc-400">Collected this month</p>
                  <p className="mt-1 font-display text-3xl font-bold text-white">₹8.4L</p>
                </div>
                <span className="rounded-md bg-emerald-500/15 px-2 py-1 text-[12px] font-semibold text-emerald-300">↑ 24%</span>
              </div>
              <Sparkline data={[22, 30, 26, 38, 35, 48, 44, 58, 54, 66, 72, 84]} color="#a78bfa" className="mt-4 h-20 w-full" />
            </div>
            <div className="absolute -bottom-10 -left-8 w-64 rounded-xl border border-white/10 bg-zinc-900/90 p-4 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-300"><IconCalendarEvent size={18} /></span>
                <div>
                  <p className="text-[13px] font-semibold text-white">Ananya's Wedding</p>
                  <p className="text-[11.5px] text-zinc-400">Sat · ITC Grand Chola · 3 crew</p>
                </div>
              </div>
            </div>
            <div className="absolute -right-6 -top-8 w-56 rounded-xl border border-white/10 bg-zinc-900/90 p-4 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300"><IconTargetArrow size={18} /></span>
                <div>
                  <p className="text-[13px] font-semibold text-white">12 new enquiries</p>
                  <p className="text-[11.5px] text-zinc-400">5 follow-ups due today</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-24 flex flex-wrap gap-x-8 gap-y-3 text-[12.5px] text-zinc-400">
            <span className="flex items-center gap-2"><IconShieldCheck size={16} className="text-emerald-400" /> Role-based access</span>
            <span className="flex items-center gap-2"><IconCash size={16} className="text-emerald-400" /> GST-ready invoicing</span>
            <span className="flex items-center gap-2"><IconCalendarEvent size={16} className="text-emerald-400" /> Conflict-free scheduling</span>
          </div>
        </div>
      </div>
    </div>
  );
}
