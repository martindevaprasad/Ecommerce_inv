import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, stagger } from "animejs";
import clsx from "clsx";
import { IconCheck, IconHeartFilled } from "@tabler/icons-react";
import { BokehField, Frame, reducedMotion, type Tone } from "../art";
import { FEATURES } from "../content";
import { ClosingCta, Eyebrow, PageHero } from "../Layout";

export default function Features() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      // Leads: one card travels from "Quoted" to "Won", on a loop.
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.4, scrollTrigger: { trigger: "[data-board]", start: "top 80%", toggleActions: "play pause resume pause" } });
      tl.to("[data-card-move]", { scale: 1.06, rotate: -3, boxShadow: "0 24px 40px -18px rgb(20 18 50 / 0.5)", duration: 0.35, ease: "power2.out" }, 0.8)
        .to("[data-card-move]", { x: () => (document.querySelector<HTMLElement>("[data-col-won]")?.offsetLeft ?? 0) - (document.querySelector<HTMLElement>("[data-col-quoted]")?.offsetLeft ?? 0), y: 58, duration: 0.9, ease: "power3.inOut" })
        .to("[data-card-move]", { scale: 1, rotate: 0, boxShadow: "0 1px 2px rgb(20 18 50 / 0.08)", duration: 0.3 })
        .to("[data-won-tag]", { autoAlpha: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, "<")
        .to({}, { duration: 1.6 })
        .to(["[data-card-move]", "[data-won-tag]"], { autoAlpha: 0, duration: 0.3 })
        .set("[data-card-move]", { x: 0, y: 0 })
        .set("[data-won-tag]", { scale: 0.6 })
        .to("[data-card-move]", { autoAlpha: 1, duration: 0.4 });

      // Finance: bars grow from the baseline.
      gsap.from("[data-bar]", { scaleY: 0, transformOrigin: "50% 100%", duration: 0.9, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: "[data-bars]", start: "top 82%" } });
      gsap.from("[data-fill]", { scaleX: 0, transformOrigin: "0 50%", duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: "[data-fill]", start: "top 88%" } });

      // Calendar events and gallery picks (anime.js), once each is on screen.
      ScrollTrigger.create({ trigger: "[data-cal]", start: "top 78%", once: true, onEnter: () => animate("[data-cal-event]", { opacity: [0, 1], scale: [0.6, 1], duration: 520, delay: stagger(110), ease: "outBack" }) });
      ScrollTrigger.create({ trigger: "[data-proof]", start: "top 78%", once: true, onEnter: () => animate("[data-pick]", { opacity: [0, 1], scale: [0, 1], duration: 460, delay: stagger(260, { start: 300 }), ease: "outBack" }) });
      gsap.set(["[data-cal-event]", "[data-pick]"], { opacity: 0 });
      ScrollTrigger.create({ trigger: "[data-roles]", start: "top 80%", once: true, onEnter: () => animate("[data-role-row]", { opacity: [0, 1], translateX: [-18, 0], duration: 520, delay: stagger(90), ease: "outCubic" }) });
      gsap.set("[data-role-row]", { opacity: 0 });
    }, root);
    return () => ctx.revert();
  }, []);

  const visuals: Record<string, ReactNode> = { leads: <Board />, bookings: <Calendar />, galleries: <Proofing />, finance: <Finance />, team: <Roles /> };

  return (
    <div ref={root}>
      <PageHero eyebrow="Features" title="Everything behind" accent="the picture." body="Five parts of the studio that usually live in five different places. Here they share one record, so a booking knows its enquiry, its crew, its gallery and its balance.">
        <BokehField count={14} seed={7} />
      </PageHero>

      <nav aria-label="Features" className="sticky top-0 z-30 border-b border-black/[0.06] bg-[#f5f4f8]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1180px] gap-2 overflow-x-auto px-5 py-3 sm:px-8 [scrollbar-width:none]">
          {FEATURES.map((f) => <a key={f.id} href={`#${f.id}`} className="shrink-0 rounded-full border border-black/10 bg-white/70 px-4 py-2 text-[14px] font-medium hover:bg-white">{f.eyebrow}</a>)}
        </div>
      </nav>

      {FEATURES.map((f, i) => (
        <section key={f.id} id={f.id} className={clsx("scroll-mt-16", i % 2 && "bg-white/60")}>
          <div className="mx-auto grid max-w-[1180px] items-center gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2 lg:gap-16">
            <div data-reveal className={clsx(i % 2 && "lg:order-2")}>
              <Eyebrow>{f.eyebrow}</Eyebrow>
              <h2 className="mt-4 text-[34px] font-bold leading-[1.06] sm:text-[48px]">{f.title}</h2>
              <p className="mt-5 max-w-[520px] text-[17px] text-[#52515f]">{f.body}</p>
              <ul className="mt-7 space-y-3">
                {f.points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[16px]">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#12121a] text-white"><IconCheck size={14} stroke={2.6} /></span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div data-reveal data-tilt className={clsx("mx-auto w-full max-w-[540px]", i % 2 && "lg:order-1")}>{visuals[f.id]}</div>
          </div>
        </section>
      ))}

      <ClosingCta title="See it with" accent="your own bookings." />
    </div>
  );
}

// ─── Drawn product moments ───────────────────────────────────────────────────

const panel = "mk-glass overflow-hidden p-4 sm:p-5";
const chip = (c: string) => clsx("inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-semibold", c);

function Board() {
  const cols: { name: string; dot: string; total: string; cards: [string, string][]; key?: string }[] = [
    { name: "New", dot: "bg-sky-500", total: "₹4.2L", cards: [["Priya & Dev", "Wedding · Feb"], ["Studio Nine", "Product shoot"]] },
    { name: "Quotation sent", dot: "bg-amber-500", total: "₹2.8L", cards: [["Rahul & Isha", "Pre-wedding"]], key: "quoted" },
    { name: "Won", dot: "bg-emerald-500", total: "₹6.1L", cards: [["Kapoor family", "Portraits"]], key: "won" },
  ];
  return (
    <div data-board className={clsx(panel, "relative")}>
      <div className="grid grid-cols-3 gap-2.5">
        {cols.map((c) => (
          <div key={c.name} data-col-quoted={c.key === "quoted" ? "" : undefined} data-col-won={c.key === "won" ? "" : undefined} className="min-h-[230px] rounded-2xl bg-[#12121a]/[0.045] p-2">
            <p className="flex items-center gap-1.5 px-1 pb-2 text-[12px] font-semibold"><span className={clsx("h-2 w-2 rounded-full", c.dot)} /><span className="truncate">{c.name}</span></p>
            <p className="mk-mono px-1 pb-2 text-[10px] text-[#8a8998]">{c.total}</p>
            <div className="space-y-2">
              {c.cards.map(([who, what], i) => (
                <div key={who} data-card-move={c.key === "quoted" && i === 0 ? "" : undefined} className="relative z-10 rounded-xl border border-black/[0.06] bg-white p-2.5 shadow-[0_1px_2px_rgb(20_18_50/0.08)]">
                  <p className="truncate text-[12.5px] font-semibold">{who}</p>
                  <p className="truncate text-[11.5px] text-[#70707e]">{what}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <span data-won-tag className="invisible absolute bottom-5 right-5 scale-[0.6] rounded-full bg-emerald-500 px-3 py-1.5 text-[12px] font-semibold text-white shadow-lg">Won · booking created</span>
    </div>
  );
}

function Calendar() {
  const events: Record<number, [string, string]> = {
    2: ["Haldi", "bg-amber-100 text-amber-900 border-amber-500"], 3: ["Wedding", "bg-violet-100 text-violet-900 border-violet-600"], 4: ["Reception", "bg-rose-100 text-rose-900 border-rose-500"],
    9: ["Maternity", "bg-sky-100 text-sky-900 border-sky-500"], 12: ["Product", "bg-emerald-100 text-emerald-900 border-emerald-500"], 17: ["Newborn", "bg-amber-100 text-amber-900 border-amber-500"], 20: ["Wedding", "bg-violet-100 text-violet-900 border-violet-600"], 24: ["Portraits", "bg-sky-100 text-sky-900 border-sky-500"],
  };
  return (
    <div data-cal className={panel}>
      <div className="flex items-center justify-between pb-3">
        <p className="font-display text-[18px] font-bold tracking-tight">February</p>
        <div className="flex -space-x-2">{["bg-violet-500", "bg-amber-500", "bg-sky-500"].map((c) => <span key={c} className={clsx("h-7 w-7 rounded-full ring-2 ring-white", c)} />)}</div>
      </div>
      <div className="grid grid-cols-7 text-center text-[10.5px] font-semibold text-[#8a8998]">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="pb-2">{d}</span>)}</div>
      <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-black/[0.07] bg-white">
        {Array.from({ length: 28 }, (_, i) => (
          <div key={i} className="h-[54px] border-b border-r border-black/[0.06] p-1 [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0">
            <span className={clsx("flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px]", i === 9 ? "bg-[#12121a] font-semibold text-white" : "text-[#70707e]")}>{i + 1}</span>
            {events[i] && <span data-cal-event className={clsx("mt-0.5 block truncate rounded border-l-2 px-1 text-[9px] font-semibold leading-[15px]", events[i][1])}>{events[i][0]}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Proofing() {
  const tiles: [Tone, boolean][] = [["gold", true], ["rose", false], ["dusk", true], ["blush", true], ["ember", false], ["ivory", true], ["violet", false], ["noir", true]];
  const picked = tiles.filter(([, p]) => p).length;
  return (
    <div data-proof className={panel}>
      <div className="flex items-center justify-between pb-3">
        <div>
          <p className="font-display text-[18px] font-bold tracking-tight">Ananya & Rohit</p>
          <p className="text-[12.5px] text-[#70707e]">Wedding gallery · proofing</p>
        </div>
        <span className={chip("bg-[#12121a] text-white")}>{picked} of 40 picked</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {tiles.map(([tone, pick], i) => (
          <Frame key={i} tone={tone} seed={i + 20} className="aspect-square !rounded-xl">
            {pick && <span data-pick className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-rose-500 shadow"><IconHeartFilled size={13} /></span>}
          </Frame>
        ))}
      </div>
    </div>
  );
}

function Finance() {
  const bars = [42, 58, 50, 72, 64, 88];
  return (
    <div className={panel}>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[12.5px] text-[#70707e]">Collected this month</p>
          <p className="font-display text-[34px] font-bold leading-none tracking-tight">₹8.4L</p>
        </div>
        <span className={chip("bg-emerald-100 text-emerald-800")}>78% collected</span>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/[0.07]"><div data-fill className="h-full w-[78%] rounded-full bg-[#7c3aed]" /></div>
      <div data-bars className="mt-5 flex h-28 items-end gap-2.5">
        {bars.map((h, i) => <span key={i} data-bar className={clsx("flex-1 rounded-t-lg", i === bars.length - 1 ? "bg-[#12121a]" : "bg-[#12121a]/[0.12]")} style={{ height: `${h}%` }} />)}
      </div>
      <div className="mt-4 divide-y divide-black/[0.07] text-[13px]">
        {([["Ananya & Rohit · advance", "Paid", "bg-emerald-100 text-emerald-800"], ["Kapoor family · balance", "Partial", "bg-amber-100 text-amber-900"], ["Lumen Co. · invoice", "Overdue", "bg-rose-100 text-rose-800"]] as const).map(([l, t, c]) => (
          <div key={l} className="flex items-center justify-between gap-3 py-2.5"><span className="truncate font-medium">{l}</span><span className={chip(c)}>{t}</span></div>
        ))}
      </div>
    </div>
  );
}

function Roles() {
  const rows: [string, string, boolean[]][] = [
    ["Owner", "bg-violet-500", [true, true, true, true]],
    ["Branch manager", "bg-sky-500", [true, true, true, true]],
    ["Photographer", "bg-amber-500", [false, true, false, false]],
    ["Editor", "bg-rose-500", [false, false, true, false]],
    ["Accountant", "bg-emerald-500", [false, false, false, true]],
  ];
  return (
    <div data-roles className={panel}>
      <div className="grid grid-cols-[1.4fr_repeat(4,1fr)] items-center gap-y-1 text-center text-[11px] font-semibold text-[#8a8998]">
        <span />
        {["Leads", "Shoots", "Galleries", "Finance"].map((h) => <span key={h} className="pb-2">{h}</span>)}
        {rows.map(([name, color, cells]) => (
          <div key={name} data-role-row className="col-span-5 grid grid-cols-[1.4fr_repeat(4,1fr)] items-center rounded-xl bg-white px-2 py-2.5 shadow-[0_1px_2px_rgb(20_18_50/0.06)]">
            <span className="flex items-center gap-2 text-left text-[13px] font-semibold text-[#12121a]"><span className={clsx("h-6 w-6 shrink-0 rounded-full", color)} /><span className="truncate">{name}</span></span>
            {cells.map((on, i) => (
              <span key={i} className="flex justify-center">
                <span className={clsx("flex h-6 w-6 items-center justify-center rounded-full", on ? "bg-[#12121a] text-white" : "bg-black/[0.06] text-transparent")}><IconCheck size={13} stroke={3} /></span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
