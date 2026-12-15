/**
 * Product screens for the marketing site: a faithful, illustrative copy of the
 * Kromac app (sidebar, top bar and the main views), drawn at a fixed design size
 * and scaled to fit, so it reads the same on a phone as on a desktop.
 *
 * Always dark (it sits inside the camera-body hero and viewfinder), and kept off
 * the site's light/dark colour mappings by using its own palette.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { IconBell, IconCheck, IconHeartFilled, IconPlus, IconSearch } from "@tabler/icons-react";
import { BokehMark } from "@/components/Logo";
import { NAV, navIcon } from "@/layout/nav";
import { PHOTOS, type Photo } from "./photos";

export type Screen = "dashboard" | "leads" | "booking" | "calendar" | "gallery" | "invoice";

const ROUTE: Record<Screen, string> = {
  dashboard: "/dashboard", leads: "/leads", booking: "/bookings", calendar: "/calendar", gallery: "/galleries", invoice: "/finance",
};

export const DESIGN = { w: 1200, h: 760 };

/** Renders children at a fixed design size, scaled to the container's width. */
export function Scaled({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const fit = () => setS(el.clientWidth / DESIGN.w);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={clsx("relative", className)} style={{ aspectRatio: `${DESIGN.w} / ${DESIGN.h}` }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: DESIGN.w, height: DESIGN.h, transform: `scale(${s})`, visibility: s ? "visible" : "hidden" }}>
        {children}
      </div>
    </div>
  );
}

/**
 * The app window. `screens` lists the views to keep mounted (they crossfade);
 * `screen` is the one showing. A camera focus box finds the view's key element.
 */
export function AppWindow({ screen, screens = [screen], focus = "locked", focusLabel }: { screen: Screen; screens?: Screen[]; focus?: "off" | "on" | "locked"; focusLabel?: string }) {
  const body = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Measure the target in design pixels (the window is scaled, so divide it out).
  useLayoutEffect(() => {
    const root = body.current;
    const t = root?.querySelector<HTMLElement>(`[data-screen="${screen}"] [data-focus]`);
    if (!root || !t) return;
    // Offsets ignore CSS transforms, so this is already in design pixels.
    let x = 0, y = 0;
    for (let el: HTMLElement | null = t; el && el !== root; el = el.offsetParent as HTMLElement | null) { x += el.offsetLeft; y += el.offsetTop; }
    setBox({ x: x - 8, y: y - 8, w: t.offsetWidth + 16, h: t.offsetHeight + 16 });
  }, [screen]);

  return (
    <div ref={body} className="pu relative flex h-full w-full overflow-hidden rounded-[22px] text-left border border-white/10 bg-[#141318] text-[#e6e1e9] shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)]">
      <Sidebar active={ROUTE[screen]} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <div className="relative flex-1">
          {screens.map((s) => (
            <div key={s} data-screen={s} aria-hidden={s !== screen} className={clsx("pu-view absolute inset-0 p-7", s === screen && "is-on")}>
              {VIEWS[s]}
            </div>
          ))}
        </div>
      </div>
      {box && (
        <div className={clsx("cam-focus pu-focus", focus !== "off" && "is-on", focus === "locked" && "is-locked")} style={{ left: box.x, top: box.y, width: box.w, height: box.h }}>
          <i /><i /><i /><i />
          {focusLabel && <span className="cam-hud">{focusLabel}</span>}
        </div>
      )}
    </div>
  );
}

/* ── Chrome ──────────────────────────────────────────────────────────────── */

function Sidebar({ active }: { active: string }) {
  return (
    <aside className="flex w-[232px] shrink-0 flex-col border-r border-white/[0.06] bg-[#1b1a20] px-3 py-4">
      <div className="flex items-center gap-2.5 px-2.5 pb-5">
        <BokehMark size={26} motion="glow" className="text-white" />
        <div className="leading-tight">
          <p className="text-[15px] font-semibold">Lumen Studio</p>
          <p className="text-[11.5px] text-[#938f99]">Jaipur branch</p>
        </div>
      </div>
      {NAV.slice(0, 4).map((g) => (
        <div key={g.group} className="mb-2">
          {g.group && <p className="px-3 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#938f99]">{g.group}</p>}
          {g.items.map((it) => {
            const on = it.to === active;
            const { Icon, stroke } = navIcon(it, on);
            return (
              <div key={it.to} className={clsx("relative flex h-9 items-center gap-3 rounded-full px-3 text-[13.5px]", on ? "bg-[#c5c0ff]/90 font-semibold text-[#211a63]" : "text-[#cac4d0]")}>
                <Icon size={18} stroke={stroke} />
                {it.label}
              </div>
            );
          })}
        </div>
      ))}
    </aside>
  );
}

function TopBar() {
  return (
    <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] px-7">
      <div className="flex h-10 w-[340px] items-center gap-2.5 rounded-full bg-[#2b2930] px-4 text-[13.5px] text-[#938f99]">
        <IconSearch size={17} /> Search customers, bookings, invoices
      </div>
      <div className="ml-auto flex items-center gap-3">
        <span className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#cac4d0]"><IconBell size={20} /><span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#ffb4ab]" /></span>
        <span className="flex h-10 items-center gap-2 rounded-full bg-[#c5c0ff] px-4 text-[13.5px] font-semibold text-[#211a63]"><IconPlus size={17} stroke={2.4} /> Create</span>
        <Avatar name="Priya Sharma" tone="#e9b872" size={36} />
      </div>
    </div>
  );
}

/* ── Bits ────────────────────────────────────────────────────────────────── */

const Card = ({ children, className, focus }: { children: ReactNode; className?: string; focus?: boolean }) => (
  <div data-focus={focus || undefined} className={clsx("rounded-[18px] bg-[#211f26] p-4", className)}>{children}</div>
);

const Label = ({ children }: { children: ReactNode }) => <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#938f99]">{children}</p>;

function Avatar({ name, tone = "#c5c0ff", size = 26, photo }: { name: string; tone?: string; size?: number; photo?: Photo }) {
  const initials = name.split(" ").map((p) => p[0]).join("").slice(0, 2);
  return photo ? (
    <img src={photo.src(120)} alt="" className="shrink-0 rounded-full object-cover ring-2 ring-[#211f26]" style={{ width: size, height: size, objectPosition: photo.focus }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full font-semibold text-[#1b1a20] ring-2 ring-[#211f26]" style={{ width: size, height: size, background: tone, fontSize: size * 0.38 }}>{initials}</span>
  );
}

const Crew = ({ names }: { names: [string, string][] }) => (
  <div className="flex -space-x-2">{names.map(([n, t]) => <Avatar key={n} name={n} tone={t} size={26} />)}</div>
);

const Chip = ({ children, tone = "violet" }: { children: ReactNode; tone?: "violet" | "green" | "amber" | "rose" | "sky" }) => (
  <span className={clsx("inline-flex h-6 items-center rounded-md px-2 text-[11.5px] font-semibold", {
    violet: "bg-[#c5c0ff]/15 text-[#c5c0ff]", green: "bg-[#8ee6a4]/15 text-[#8ee6a4]", amber: "bg-[#e9b872]/15 text-[#e9b872]", rose: "bg-[#ffb4ab]/15 text-[#ffb4ab]", sky: "bg-[#9ecaff]/15 text-[#9ecaff]",
  }[tone])}>{children}</span>
);

const Thumb = ({ p, className }: { p: Photo; className?: string }) => (
  <img src={p.src(320)} alt="" loading="lazy" className={clsx("object-cover", className)} style={{ objectPosition: p.focus }} />
);

const Bar = ({ value, tone = "#c5c0ff" }: { value: number; tone?: string }) => (
  <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${value}%`, background: tone }} /></div>
);

const CREW: Record<string, [string, string]> = {
  arjun: ["Arjun Mehta", "#9ecaff"], kavya: ["Kavya Rao", "#8ee6a4"], dev: ["Dev Nair", "#e9b872"], sara: ["Sara Khan", "#ffb4ab"],
};

/* ── Views ───────────────────────────────────────────────────────────────── */

function Dashboard() {
  const stats = [
    { label: "Open enquiries", value: "18", note: "+4 this week", tone: "#c5c0ff" },
    { label: "Bookings this month", value: "12", note: "₹14.2L booked", tone: "#9ecaff" },
    { label: "Galleries in proofing", value: "5", note: "2 due Friday", tone: "#e9b872" },
    { label: "Balance due", value: "₹3.4L", note: "6 invoices", tone: "#8ee6a4", focus: true },
  ];
  const shoots: { t: string; title: string; where: string; p: Photo; crew: [string, string][]; chip: [string, "green" | "amber" | "violet"] }[] = [
    { t: "07:30", title: "Haldi · Ananya & Rohan", where: "Samode Haveli", p: PHOTOS.mehndi, crew: [CREW.arjun, CREW.kavya], chip: ["On site", "green"] },
    { t: "12:00", title: "Maternity · Meera", where: "Studio A", p: PHOTOS.maternity, crew: [CREW.sara], chip: ["Confirmed", "violet"] },
    { t: "16:30", title: "Wedding ceremony", where: "City Palace", p: PHOTOS.couple, crew: [CREW.arjun, CREW.dev, CREW.kavya], chip: ["Crew of 3", "amber"] },
  ];
  return (
    <div className="flex h-full flex-col gap-5">
      <div>
        <h3 className="text-[25px] font-semibold tracking-tight">Good morning, Priya</h3>
        <p className="mt-0.5 text-[13.5px] text-[#938f99]">Tuesday, 11 February · 3 shoots today</p>
      </div>
      <div className="grid grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label} focus={s.focus}>
            <Label>{s.label}</Label>
            <p className="mt-2 text-[28px] font-semibold tracking-tight">{s.value}</p>
            <p className="mt-1 text-[12.5px]" style={{ color: s.tone }}>{s.note}</p>
          </Card>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[1.6fr_1fr] gap-4">
        <Card className="flex flex-col">
          <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">Today's shoots</p><span className="text-[12.5px] text-[#c5c0ff]">Calendar</span></div>
          <div className="mt-3 space-y-2">
            {shoots.map((s) => (
              <div key={s.t} className="flex items-center gap-3 rounded-[14px] bg-[#2b2930] p-2.5">
                <Thumb p={s.p} className="h-11 w-11 rounded-[10px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{s.title}</p>
                  <p className="text-[12px] text-[#938f99]">{s.t} · {s.where}</p>
                </div>
                <Crew names={s.crew} />
                <Chip tone={s.chip[1]}>{s.chip[0]}</Chip>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <p className="text-[15px] font-semibold">Pipeline</p>
          <div className="mt-4 space-y-3.5">
            {[["Enquiry", 18, 90], ["Quoted", 9, 55], ["Booked", 12, 70], ["Editing", 7, 42], ["Delivered", 21, 100]].map(([s, n, v]) => (
              <div key={s as string}>
                <div className="mb-1.5 flex justify-between text-[12.5px]"><span className="text-[#cac4d0]">{s}</span><span className="font-semibold">{n}</span></div>
                <Bar value={v as number} tone={s === "Booked" ? "#8ee6a4" : "#c5c0ff"} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Leads() {
  const cols: { name: string; n: number; cards: { who: string; what: string; date: string; src: string; amt: string; hot?: boolean; focus?: boolean }[] }[] = [
    { name: "New", n: 6, cards: [{ who: "Ananya & Rohan", what: "Wedding · Udaipur", date: "14 Feb", src: "Instagram", amt: "₹3.2L", hot: true, focus: true }, { who: "Neha Gupta", what: "Maternity", date: "2 Mar", src: "Website", amt: "₹18k" }] },
    { name: "Contacted", n: 5, cards: [{ who: "Kabir & Isha", what: "Pre-wedding", date: "20 Feb", src: "Referral", amt: "₹65k" }, { who: "Sunrise Foods", what: "Product shoot", date: "28 Feb", src: "Call", amt: "₹40k" }] },
    { name: "Quoted", n: 4, cards: [{ who: "Rhea & Aman", what: "Wedding · 4 events", date: "9 Apr", src: "WhatsApp", amt: "₹4.8L" }] },
    { name: "Won", n: 3, cards: [{ who: "Meera Iyer", what: "Newborn", date: "18 Feb", src: "Repeat", amt: "₹22k" }] },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-end justify-between">
        <div><h3 className="text-[25px] font-semibold tracking-tight">Leads</h3><p className="mt-0.5 text-[13.5px] text-[#938f99]">18 open · 4 follow-ups due today</p></div>
        <div className="flex gap-2"><Chip>All sources</Chip><Chip tone="amber">Due today</Chip></div>
      </div>
      <div className="mt-5 grid flex-1 grid-cols-4 gap-4">
        {cols.map((c) => (
          <div key={c.name} className="rounded-[18px] bg-[#1b1a20] p-3">
            <p className="flex items-center justify-between px-1 pb-3 text-[13px] font-semibold">{c.name}<span className="text-[#938f99]">{c.n}</span></p>
            <div className="space-y-2.5">
              {c.cards.map((x) => (
                <Card key={x.who} focus={x.focus} className="!p-3.5">
                  <div className="flex items-center justify-between"><p className="text-[13.5px] font-semibold">{x.who}</p>{x.hot && <span className="h-2 w-2 rounded-full bg-[#ffb4ab]" />}</div>
                  <p className="mt-0.5 text-[12px] text-[#938f99]">{x.what}</p>
                  <div className="mt-3 flex items-center justify-between"><div className="flex gap-1.5"><Chip tone="sky">{x.date}</Chip><Chip>{x.src}</Chip></div><span className="text-[12.5px] font-semibold">{x.amt}</span></div>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Booking() {
  const events: [string, string, string, string, [string, string][]][] = [
    ["Haldi", "12 Feb · 08:00", "Samode Haveli", "Photo", [CREW.arjun, CREW.kavya]],
    ["Mehndi", "12 Feb · 17:00", "Samode Haveli", "Photo + film", [CREW.arjun, CREW.dev]],
    ["Wedding", "14 Feb · 16:30", "City Palace", "Photo + film", [CREW.arjun, CREW.dev, CREW.kavya]],
    ["Reception", "15 Feb · 19:30", "Rambagh Palace", "Photo", [CREW.sara, CREW.kavya]],
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-4">
        <Avatar name="Ananya" photo={PHOTOS.couple} size={52} />
        <div className="flex-1"><p className="text-[12px] text-[#938f99]">BK-0142 · Royal wedding package</p><h3 className="text-[25px] font-semibold tracking-tight">Ananya & Rohan</h3></div>
        <Chip tone="green">Confirmed</Chip>
      </div>
      <div className="mt-5 grid flex-1 grid-cols-[1.55fr_1fr] gap-4">
        <Card>
          <p className="text-[15px] font-semibold">Events</p>
          <div className="mt-3 space-y-2">
            {events.map(([n, when, where, cover, crew], i) => (
              <div key={n} data-focus={i === 2 || undefined} className="flex items-center gap-3 rounded-[14px] bg-[#2b2930] p-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#c5c0ff]/15 text-[13px] font-semibold text-[#c5c0ff]">{i + 1}</span>
                <div className="flex-1"><p className="text-[13.5px] font-semibold">{n}</p><p className="text-[12px] text-[#938f99]">{when} · {where}</p></div>
                <span className="text-[12px] text-[#cac4d0]">{cover}</span>
                <Crew names={crew} />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <p className="text-[15px] font-semibold">Payments</p>
          <p className="mt-4 text-[12.5px] text-[#938f99]">Package total</p>
          <p className="text-[28px] font-semibold tracking-tight">₹3,20,000</p>
          <div className="mt-4"><Bar value={31} tone="#8ee6a4" /></div>
          <div className="mt-4 space-y-2.5 text-[13px]">
            <div className="flex justify-between"><span className="text-[#cac4d0]">Advance · 3 Jan</span><span className="font-semibold text-[#8ee6a4]">₹1,00,000</span></div>
            <div className="flex justify-between"><span className="text-[#cac4d0]">Balance</span><span className="font-semibold">₹2,20,000</span></div>
            <div className="flex justify-between"><span className="text-[#cac4d0]">Due on</span><span>15 Feb</span></div>
          </div>
          <div className="mt-5 flex gap-2"><span className="rounded-full bg-[#c5c0ff] px-3.5 py-2 text-[12.5px] font-semibold text-[#211a63]">Record payment</span><span className="rounded-full border border-white/15 px-3.5 py-2 text-[12.5px]">Invoice</span></div>
        </Card>
      </div>
    </div>
  );
}

function Calendar() {
  const days = ["Mon 10", "Tue 11", "Wed 12", "Thu 13", "Fri 14", "Sat 15", "Sun 16"];
  const ev: { d: number; top: number; h: number; t: string; who: string; tone: string; crew: [string, string][]; focus?: boolean }[] = [
    { d: 1, top: 30, h: 110, t: "Haldi", who: "Ananya & Rohan", tone: "#e9b872", crew: [CREW.arjun, CREW.kavya] },
    { d: 1, top: 170, h: 80, t: "Maternity", who: "Meera · Studio A", tone: "#9ecaff", crew: [CREW.sara] },
    { d: 2, top: 60, h: 90, t: "Mehndi", who: "Ananya & Rohan", tone: "#ffb4ab", crew: [CREW.arjun, CREW.dev] },
    { d: 3, top: 200, h: 80, t: "Product", who: "Sunrise Foods", tone: "#8ee6a4", crew: [CREW.dev] },
    { d: 4, top: 120, h: 150, t: "Wedding", who: "City Palace", tone: "#c5c0ff", crew: [CREW.arjun, CREW.dev, CREW.kavya], focus: true },
    { d: 5, top: 230, h: 110, t: "Reception", who: "Rambagh Palace", tone: "#ffb4ab", crew: [CREW.sara, CREW.kavya] },
    { d: 6, top: 40, h: 80, t: "Newborn", who: "Iyer family", tone: "#9ecaff", crew: [CREW.sara] },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-end justify-between">
        <div><h3 className="text-[25px] font-semibold tracking-tight">Calendar</h3><p className="mt-0.5 text-[13.5px] text-[#938f99]">10 – 16 February · Jaipur</p></div>
        <div className="flex gap-1 rounded-full bg-[#2b2930] p-1 text-[12.5px]"><span className="rounded-full px-3 py-1 text-[#cac4d0]">Day</span><span className="rounded-full bg-[#c5c0ff] px-3 py-1 font-semibold text-[#211a63]">Week</span><span className="rounded-full px-3 py-1 text-[#cac4d0]">Month</span></div>
      </div>
      <div className="mt-5 grid flex-1 grid-cols-7 gap-2">
        {days.map((d, i) => (
          <div key={d} className={clsx("relative rounded-[16px] bg-[#1b1a20] px-2 pt-2.5", i === 1 && "ring-1 ring-[#c5c0ff]/50")}>
            <p className={clsx("px-1 text-[12px] font-semibold", i === 1 ? "text-[#c5c0ff]" : "text-[#cac4d0]")}>{d}</p>
            {ev.filter((e) => e.d === i).map((e) => (
              <div key={e.t} data-focus={e.focus || undefined} className="absolute inset-x-2 rounded-[12px] p-2.5" style={{ top: e.top, height: e.h, background: `color-mix(in srgb, ${e.tone} 18%, #211f26)`, borderLeft: `3px solid ${e.tone}` }}>
                <p className="text-[12.5px] font-semibold">{e.t}</p>
                <p className="text-[11px] text-[#cac4d0]">{e.who}</p>
                <div className="mt-2"><Crew names={e.crew} /></div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Gallery() {
  const pics = [PHOTOS.couple, PHOTOS.mehndi, PHOTOS.bridalHands, PHOTOS.palace, PHOTOS.shooting, PHOTOS.couple, PHOTOS.bridalHands, PHOTOS.mehndi, PHOTOS.palace, PHOTOS.shooting];
  const picked = new Set([0, 2, 3, 6, 8]);
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-end justify-between gap-6">
        <div><h3 className="text-[25px] font-semibold tracking-tight">Ananya & Rohan · Proofing</h3><p className="mt-0.5 text-[13.5px] text-[#938f99]">Shared with the couple · editing due Friday</p></div>
        <Card focus className="w-[260px] !p-3.5">
          <div className="flex justify-between text-[12.5px]"><span className="text-[#cac4d0]">Selected</span><span className="font-semibold">312 of 400</span></div>
          <div className="mt-2"><Bar value={78} tone="#e9b872" /></div>
        </Card>
      </div>
      <div className="mt-5 grid flex-1 grid-cols-5 grid-rows-2 gap-3">
        {pics.map((p, i) => (
          <div key={i} className="relative overflow-hidden rounded-[14px]">
            <Thumb p={p} className="absolute inset-0 h-full w-full" />
            {picked.has(i) && <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-[#ffb4ab] backdrop-blur"><IconHeartFilled size={15} /></span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Invoice() {
  const lines: [string, string][] = [["Royal wedding package · 4 events", "₹2,80,000"], ["Second cinematographer · Wedding", "₹25,000"], ["Premium album · 40 spreads", "₹15,000"]];
  const bars = [42, 64, 50, 78, 58, 92];
  return (
    <div className="grid h-full grid-cols-[1.4fr_1fr] gap-4">
      <Card className="flex flex-col !p-6">
        <div className="flex items-start justify-between">
          <div><p className="text-[12px] text-[#938f99]">Invoice INV-0231</p><h3 className="mt-1 text-[22px] font-semibold tracking-tight">Ananya & Rohan</h3><p className="text-[12.5px] text-[#938f99]">BK-0142 · issued 15 Feb</p></div>
          <Chip tone="green">Paid</Chip>
        </div>
        <div className="mt-6 divide-y divide-white/[0.07] text-[13.5px]">
          {lines.map(([a, b]) => <div key={a} className="flex justify-between py-3"><span className="text-[#cac4d0]">{a}</span><span>{b}</span></div>)}
        </div>
        <div className="mt-auto space-y-2 border-t border-white/10 pt-4 text-[13.5px]">
          <div className="flex justify-between"><span className="text-[#cac4d0]">Advance received</span><span>− ₹1,00,000</span></div>
          <div data-focus className="flex items-center justify-between rounded-[12px] bg-[#8ee6a4]/10 px-3 py-2.5"><span className="font-semibold">Balance received</span><span className="flex items-center gap-1.5 font-semibold text-[#8ee6a4]"><IconCheck size={16} stroke={2.6} /> ₹2,20,000</span></div>
        </div>
      </Card>
      <div className="flex flex-col gap-4">
        <Card>
          <Label>Collected this month</Label>
          <p className="mt-2 text-[28px] font-semibold tracking-tight">₹9.8L</p>
          <div className="mt-4 flex h-[120px] items-end gap-2.5">
            {bars.map((v, i) => <div key={i} className="flex-1 rounded-t-[6px]" style={{ height: `${v}%`, background: i === bars.length - 1 ? "#8ee6a4" : "rgb(197 192 255 / 0.35)" }} />)}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-[#938f99]">{["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"].map((m) => <span key={m}>{m}</span>)}</div>
        </Card>
        <Card className="flex-1">
          <Label>Still due</Label>
          <div className="mt-3 space-y-2.5 text-[13px]">
            {[["Rhea & Aman", "₹1,20,000", "rose"], ["Sunrise Foods", "₹40,000", "amber"], ["Kabir & Isha", "₹32,500", "amber"]].map(([n, a, t]) => (
              <div key={n} className="flex items-center justify-between"><span className="text-[#cac4d0]">{n}</span><Chip tone={t as "rose" | "amber"}>{a}</Chip></div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

const VIEWS: Record<Screen, ReactNode> = {
  dashboard: <Dashboard />, leads: <Leads />, booking: <Booking />, calendar: <Calendar />, gallery: <Gallery />, invoice: <Invoice />,
};
