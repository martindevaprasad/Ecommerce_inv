import { useLayoutEffect, useRef, useState } from "react";
import { animate, stagger } from "animejs";
import clsx from "clsx";
import { IconArrowRight } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { BokehField, Frame, reducedMotion } from "../art";
import { SHOOTS } from "../content";
import { ClosingCta, Eyebrow, PageHero } from "../Layout";

const GROUPS = ["All", "Weddings", "Family", "Commercial"] as const;

export default function Shoots() {
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("All");
  const grid = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const list = SHOOTS.filter((s) => group === "All" || s.group === group);

  // Re-deal the cards whenever the filter changes (anime.js).
  useLayoutEffect(() => {
    if (first.current) return void (first.current = false);
    if (!grid.current || reducedMotion()) return;
    const a = animate(grid.current.children, { opacity: [0, 1], translateY: [34, 0], rotate: [() => (Math.random() - 0.5) * 8, 0], scale: [0.94, 1], duration: 620, delay: stagger(70), ease: "outCubic" });
    return () => void a.revert();
  }, [group]);

  return (
    <div>
      <PageHero eyebrow="Shoots" title="Whatever is" accent="in front of the lens." body="Weddings pay the bills, but the calendar is full of everything else. Each kind of shoot has its own rhythm, and one booking fits them all.">
        <BokehField count={16} seed={9} />
      </PageHero>

      <section className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 sm:py-24">
        <div role="radiogroup" aria-label="Shoot type" className="flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button key={g} role="radio" aria-checked={group === g} onClick={() => setGroup(g)} className={clsx("h-11 rounded-full px-5 text-[15px] font-semibold transition-colors", group === g ? "bg-[#12121a] text-white" : "border border-black/10 bg-white/70 hover:bg-white")}>
              {g}
              <span className={clsx("ml-2 text-[12px]", group === g ? "text-white/60" : "text-[#8a8998]")}>{g === "All" ? SHOOTS.length : SHOOTS.filter((s) => s.group === g).length}</span>
            </button>
          ))}
        </div>

        <div ref={grid} className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s, i) => (
            <article key={s.key} data-tilt className="mk-glass overflow-hidden p-3">
              <Frame develop tone={s.tone} motif={s.motif} seed={i + 40} exif={s.exif} no={s.group} className="aspect-[5/4]" />
              <div className="p-3 pt-4">
                <h2 className="text-[24px] font-bold leading-tight">{s.title}</h2>
                <p className="mk-serif mt-1 text-[20px] leading-snug text-[#7c3aed]">{s.line}</p>
                <ol className="mt-4 space-y-2">
                  {s.flow.map((f, k) => (
                    <li key={f} className="flex items-center gap-3 text-[14.5px] text-[#3a3946]">
                      <span className="mk-mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#12121a]/[0.06] text-[10px] text-[#12121a]">{k + 1}</span>
                      {f}
                    </li>
                  ))}
                </ol>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-white/60">
        <div className="mx-auto grid max-w-[1180px] items-center gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2">
          <div data-reveal>
            <Eyebrow>One shape for every job</Eyebrow>
            <h2 className="mt-4 text-[36px] font-bold leading-[1.05] sm:text-[52px]">Customer, events, crew, <span className="mk-serif font-normal text-[#7c3aed]">gallery, money.</span></h2>
            <p className="mt-5 max-w-[500px] text-[17px] text-[#52515f]">Big or small, every job is the same five things. That is why a newborn session and a five-function wedding sit side by side on the same calendar and in the same reports.</p>
            <Link to="/features" className="mk-btn mk-btn-ink mt-8">Explore the features <IconArrowRight size={17} /></Link>
          </div>
          <ul data-reveal className="grid grid-cols-2 gap-3 sm:grid-cols-5 lg:grid-cols-2 xl:grid-cols-5">
            {["Customer", "Events", "Crew", "Gallery", "Money"].map((t, i) => (
              <li key={t} className="mk-glass flex aspect-square flex-col justify-between p-4">
                <span className="mk-mono text-[#7c3aed]">0{i + 1}</span>
                <span className="font-display text-[19px] font-bold tracking-tight">{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ClosingCta title="Book the next one" accent="in a minute." />
    </div>
  );
}
