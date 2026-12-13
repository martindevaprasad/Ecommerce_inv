import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import clsx from "clsx";
import gsap from "gsap";
import { IconArrowRight, IconBattery3, IconBrush, IconChartBar, IconDeviceMobile, IconReceipt, IconTargetArrow, IconUsersGroup } from "@tabler/icons-react";
import type { Icon as NavIcon } from "@/layout/nav";
import { useMe } from "@/lib/session";
import { PRODUCT_NAME } from "@/components/Logo";
import { IconCamera, IconLens, IconMemoryCard, IconPanorama, IconPortrait, IconTripod } from "@/components/studio-icons";
import { reducedMotion } from "../art";
import { SHOOTS } from "../content";
import { ClosingCta, Eyebrow } from "../Layout";
import { AppWindow, Scaled, type Screen } from "../ProductUI";

/** The exposure scale under the product doubles as the studio's stages. */
const STAGES = ["Enquiry", "Quote", "Booking", "Shoot", "Edit", "Deliver"];

const STATEMENT = "One record replaces the enquiry spreadsheet, the paper diary, the crew WhatsApp group and the separate invoice app. Every booking knows its enquiry, its crew, its gallery and its balance.".split(" ");

const MODES: { key: string; label: string; screen: Screen; focus: string; title: string; body: string }[] = [
  { key: "enquire", label: "Enquire", screen: "leads", focus: "Hot lead · Instagram", title: "Every enquiry on one board.", body: "Instagram, WhatsApp, a referral or a call: each lead lands with its date, budget and source, and someone who owns the next follow-up." },
  { key: "book", label: "Book", screen: "booking", focus: "Wedding · crew of 3", title: "A yes becomes a booking.", body: "Quote from your packages, convert the lead without retyping, and add every function from haldi to reception, with the advance recorded." },
  { key: "shoot", label: "Shoot", screen: "calendar", focus: "Fri 14 · City Palace", title: "Everyone knows where to be.", body: "Assign photographers, cinematographers and assistants to each event. The calendar shows who is where, so two weddings never share one crew." },
  { key: "edit", label: "Edit", screen: "gallery", focus: "312 of 400 picked", title: "Proofing without the email chain.", body: "Editing becomes a queue with owners and due dates. The couple picks favourites in a private gallery, within the package limit." },
  { key: "deliver", label: "Deliver", screen: "invoice", focus: "Balance received", title: "Hand over. Close the books.", body: "Raise the final invoice, record the balance and send the receipt. The dashboard shows what is collected and what is still due." },
];
const SCREENS = MODES.map((m) => m.screen);

/** The features as a camera settings menu. */
const MENU: { icon: NavIcon; title: string; body: string; value: string; to: string }[] = [
  { icon: IconPortrait, title: "Leads", body: "Every source, every follow-up", value: "On", to: "/features#leads" },
  { icon: IconLens, title: "Quotations", body: "Packages priced once", value: "Auto", to: "/features#leads" },
  { icon: IconCamera, title: "Bookings and events", body: "Every function in one booking", value: "On", to: "/features#bookings" },
  { icon: IconTripod, title: "Crew calendar", body: "Who is where, by branch or person", value: "Sync", to: "/features#bookings" },
  { icon: IconPanorama, title: "Client galleries", body: "Proofing with selection limits", value: "On", to: "/features#galleries" },
  { icon: IconReceipt, title: "Invoices and payments", body: "Advance, balance, receipts", value: "Due", to: "/features#finance" },
  { icon: IconUsersGroup, title: "Roles and branches", body: "A view for every seat", value: "6", to: "/features#team" },
  { icon: IconMemoryCard, title: "Import data", body: "Leads and customers from spreadsheets", value: "CSV", to: "/login" },
];

const SEATS: { icon: NavIcon; role: string; sees: string }[] = [
  { icon: IconChartBar, role: "Owner", sees: "Bookings, revenue and balance due across every branch." },
  { icon: IconTargetArrow, role: "Sales", sees: "Leads, follow-ups due today and quotations to send." },
  { icon: IconDeviceMobile, role: "Photographer", sees: "Today's call sheet on the phone: time, venue, crew." },
  { icon: IconBrush, role: "Editor", sees: "The editing queue and the couple's gallery picks." },
  { icon: IconReceipt, role: "Accounts", sees: "Invoices, receipts and who still owes what." },
];

export default function Home() {
  const me = useMe();
  const root = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<"off" | "on" | "locked">("off");
  const [stage, setStage] = useState(0);
  const [mode, setMode] = useState(0);
  const [modeFocus, setModeFocus] = useState<"on" | "locked">("locked");

  // Opening: the camera finds focus on the dashboard and the stage marker settles. Once.
  useEffect(() => {
    if (reducedMotion()) return void (setFocus("locked"), setStage(2));
    const t = [setTimeout(() => setFocus("on"), 1100), setTimeout(() => setStage(2), 900), setTimeout(() => setFocus("locked"), 1900)];
    return () => t.forEach(clearTimeout);
  }, []);

  // Each mode change: the focus box travels, then locks.
  useEffect(() => {
    setModeFocus("on");
    const t = setTimeout(() => setModeFocus("locked"), 700);
    return () => clearTimeout(t);
  }, [mode]);

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-hero-fade]", { autoAlpha: 0, y: 18, duration: 0.9, ease: "power3.out", stagger: 0.08, delay: 0.15 });
      gsap.from("[data-hero-shot]", { autoAlpha: 0, y: 60, duration: 1.2, ease: "power3.out", delay: 0.35 });
      // Scrolling in: the product rises from a slight tilt to face the viewer.
      gsap.fromTo("[data-hero-tilt]", { rotateX: 14, scale: 0.92 }, { rotateX: 0, scale: 1, ease: "none", scrollTrigger: { trigger: "[data-hero-tilt]", start: "top 95%", end: "top 15%", scrub: true } });
      // Statement: each word comes up as it is read.
      gsap.fromTo("[data-statement] span", { opacity: 0.16 }, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: "[data-statement]", start: "top 80%", end: "bottom 50%", scrub: true } });
    }, root);
    return () => ctx.revert();
  }, []);

  // Which mode's text is in the middle of the screen.
  useEffect(() => {
    const steps = root.current?.querySelectorAll<HTMLElement>("[data-mode]");
    if (!steps?.length) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setMode(Number((e.target as HTMLElement).dataset.mode))),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    steps.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  const goToMode = (i: number) => root.current?.querySelector(`[data-mode="${i}"]`)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });

  if (me.data) return <Navigate to="/dashboard" replace />;
  const m = MODES[mode];

  return (
    <div ref={root}>
      {/* ── Hero: the product in the viewfinder ─────────────────────────── */}
      <section className="hero-body relative overflow-hidden text-white">
        <div className="mx-auto max-w-[1240px] px-5 pb-16 pt-[120px] text-center sm:px-8 sm:pb-24 sm:pt-[150px]">
          <p data-hero-fade className="cam-hud inline-flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-2"><span className="cam-rec" /> Studio CRM</p>
          <h1 data-hero-fade className="mx-auto mt-6 max-w-[920px] text-[40px] font-semibold leading-[1.04] tracking-[-0.025em] sm:text-[72px]">
            The CRM for photography studios, <span className="mk-serif font-normal text-[#e9b872]">in sharp focus.</span>
          </h1>
          <p data-hero-fade className="mx-auto mt-6 max-w-[620px] text-[17px] leading-relaxed text-white/70 sm:text-[19px]">
            Leads, quotations, bookings, the crew calendar, client galleries and invoices. One place for every seat in the studio, from the first message to the final album.
          </p>
          <div data-hero-fade className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link to="/login" className="md-btn md-btn-lg md-btn-photo-filled md-state">Sign in to your studio <IconArrowRight size={18} /></Link>
            <button type="button" onClick={() => goToMode(0)} className="md-btn md-btn-lg md-btn-on-photo md-state">See the product</button>
          </div>

          {/* Viewfinder around the app */}
          <div data-hero-shot className="mx-auto mt-14 max-w-[1120px] [perspective:1600px] sm:mt-20">
            <div data-hero-tilt className="relative origin-top px-2 pb-3 pt-9 sm:px-5 sm:pb-5 sm:pt-11">
              <span className="mk-vf tl" /><span className="mk-vf tr" /><span className="mk-vf bl" /><span className="mk-vf br" />
              <div className="cam-hud absolute inset-x-5 top-3 flex items-center justify-between gap-4 sm:inset-x-8 sm:top-4">
                <span className="flex items-center gap-2"><span className="cam-rec" /> Live · Lumen Studio</span>
                <span className="max-sm:hidden">AF-C · 3 shoots today</span>
                <span className="flex items-center gap-2"><span className="max-sm:hidden">Synced</span> <IconBattery3 size={18} stroke={1.6} /></span>
              </div>
              <Scaled>
                <AppWindow screen="dashboard" focus={focus} focusLabel="Focus · Balance due" />
              </Scaled>
            </div>
            {/* Exposure scale = studio stages */}
            <div className="cam-scale mx-4 mt-8 pt-4 sm:mx-10" aria-label={`Stage: ${STAGES[stage]}`}>
              <span className="cam-scale-mark" style={{ left: `${((stage + 0.5) / STAGES.length) * 100}%` }} />
              {STAGES.map((s, i) => (
                <span key={s} className={clsx("cam-hud text-center transition-colors duration-700", i === stage ? "!text-[#8ee6a4]" : "!text-white/50", i % 2 && "max-sm:invisible")}>{s}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Statement ────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1040px] px-6 py-24 sm:px-8 sm:py-36">
        <Eyebrow>Why studios switch to {PRODUCT_NAME}</Eyebrow>
        <p data-statement className="mt-7 font-display text-[30px] font-semibold leading-[1.2] tracking-[-0.02em] sm:text-[46px]">
          {STATEMENT.map((w, i) => <span key={i}>{w} </span>)}
        </p>
      </section>

      {/* ── Modes: the product follows the text ──────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-5 pb-12 sm:px-8">
        <div data-reveal className="max-w-[680px]">
          <Eyebrow>From enquiry to album</Eyebrow>
          <h2 className="mt-4 text-[38px] font-semibold leading-[1.05] sm:text-[56px]">Five modes. <span className="md-muted">One studio record.</span></h2>
        </div>

        <div className="mt-10 lg:grid lg:grid-cols-[0.62fr_1.38fr] lg:gap-14">
          <div>
            {MODES.map((x, i) => (
              <article key={x.key} data-mode={i} className="flex flex-col justify-center py-10 lg:min-h-[80vh] lg:py-0">
                <div className="mb-6 lg:hidden"><Scaled><AppWindow screen={x.screen} /></Scaled></div>
                <p className={clsx("mk-mono transition-colors duration-500", i === mode ? "md-primary-text" : "md-muted")}>0{i + 1} · {x.label}</p>
                <h3 className={clsx("mt-3 text-[30px] font-semibold leading-[1.1] transition-opacity duration-500 sm:text-[38px]", i === mode ? "opacity-100" : "lg:opacity-40")}>{x.title}</h3>
                <p className={clsx("md-muted mt-4 max-w-[420px] text-[17px] transition-opacity duration-500", i === mode ? "opacity-100" : "lg:opacity-40")}>{x.body}</p>
              </article>
            ))}
          </div>
          <div className="hidden lg:block">
            <div className="sticky top-[14vh] flex h-[72vh] flex-col justify-center gap-5">
              <div className="mode-strip self-center" role="tablist" aria-label="Mode">
                {MODES.map((x, i) => <button key={x.key} type="button" role="tab" aria-selected={i === mode} onClick={() => goToMode(i)} className="md-state">{x.label}</button>)}
              </div>
              <Scaled><AppWindow screen={m.screen} screens={SCREENS} focus={modeFocus} focusLabel={m.focus} /></Scaled>
            </div>
          </div>
        </div>
      </section>

      {/* ── Camera menu = feature list ───────────────────────────────────── */}
      <section className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div data-reveal>
            <Eyebrow>Features</Eyebrow>
            <h2 className="mt-4 text-[38px] font-semibold leading-[1.05] sm:text-[52px]">Every setting, <span className="md-muted">one menu.</span></h2>
            <p className="md-muted mt-5 max-w-[420px] text-[17px]">Everything a studio runs on, set up once and working in the background.</p>
            <Link to="/features" className="md-btn md-btn-outlined md-state mt-8">All features <IconArrowRight size={17} /></Link>
          </div>
          <div data-reveal className="md-card p-2 sm:p-3">
            <div className="flex items-center justify-between px-4 pb-2 pt-3">
              <span className="mk-mono md-muted">Studio menu</span>
              <span className="mk-mono md-muted">1 / 1</span>
            </div>
            <ul className="grid sm:grid-cols-2">
              {MENU.map(({ icon: Icon, title, body, value, to }) => (
                <li key={title}>
                  <Link to={to} className="cam-menu-row md-state">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"><Icon size={20} stroke={1.8} /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">{title}</span>
                      <span className="md-muted block truncate text-[13px]">{body}</span>
                    </span>
                    <span className="cam-val">{value}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Seats: roles and shoot types ─────────────────────────────────── */}
      <section className="mx-auto max-w-[1240px] px-5 pb-12 sm:px-8">
        <div data-reveal className="max-w-[680px]">
          <Eyebrow>Roles</Eyebrow>
          <h2 className="mt-4 text-[38px] font-semibold leading-[1.05] sm:text-[52px]">A view for every seat. <span className="md-muted">Nothing more.</span></h2>
        </div>
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SEATS.map(({ icon: Icon, role, sees }) => (
            <div key={role} data-reveal className="md-card-outlined p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"><Icon size={21} stroke={1.8} /></span>
              <p className="mt-5 text-[17px] font-semibold">{role}</p>
              <p className="md-muted mt-1.5 text-[14.5px] leading-relaxed">{sees}</p>
            </div>
          ))}
        </div>
        <div data-reveal className="mt-12 flex flex-wrap items-center gap-2">
          <span className="md-muted mr-2 text-[15px]">Built for</span>
          {SHOOTS.map((s) => <Link key={s.key} to="/shoots" className="md-chip md-state">{s.title}</Link>)}
        </div>
      </section>

      <ClosingCta title="Your studio," accent="in sharp focus." />
    </div>
  );
}
