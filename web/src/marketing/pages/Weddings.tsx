import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { animate, stagger } from "animejs";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import clsx from "clsx";
import { IconArrowRight, IconClockHour4, IconMapPin } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { BokehField, Frame, reducedMotion } from "../art";
import { STAGES } from "../content";
import { ClosingCta, Eyebrow, PageHero } from "../Layout";

const FUNCTIONS = [
  { name: "Haldi", when: "Thu · 9:00 am", venue: "Family home", crew: ["bg-amber-500", "bg-sky-500"], tone: "bg-amber-400" },
  { name: "Mehndi", when: "Thu · 4:00 pm", venue: "Garden lawn", crew: ["bg-amber-500", "bg-rose-500"], tone: "bg-emerald-400" },
  { name: "Sangeet", when: "Fri · 7:00 pm", venue: "Banquet hall", crew: ["bg-violet-500", "bg-sky-500", "bg-rose-500"], tone: "bg-rose-400" },
  { name: "Wedding", when: "Sat · 6:30 am", venue: "Temple mandapam", crew: ["bg-violet-500", "bg-amber-500", "bg-sky-500", "bg-rose-500"], tone: "bg-violet-500" },
  { name: "Reception", when: "Sat · 7:00 pm", venue: "Hotel ballroom", crew: ["bg-violet-500", "bg-sky-500", "bg-rose-500"], tone: "bg-sky-400" },
];

export default function Weddings() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const mm = gsap.matchMedia(root);
    // Wide screens: the page stops and the roll of film winds sideways.
    mm.add("(min-width: 1024px)", () => {
      const track = root.current!.querySelector<HTMLElement>("[data-roll]")!;
      const distance = () => track.scrollWidth - window.innerWidth;
      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: "[data-roll-wrap]", start: "top top", end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: (self) => {
            gsap.set("[data-roll-bar]", { scaleX: self.progress });
            const n = Math.min(STAGES.length, Math.floor(self.progress * STAGES.length) + 1);
            const el = root.current?.querySelector("[data-roll-count]");
            if (el) el.textContent = String(n).padStart(2, "0");
          },
        },
      });
      // Each frame straightens and brightens as it passes the middle.
      gsap.utils.toArray<HTMLElement>("[data-roll-frame]").forEach((el) => {
        gsap.fromTo(el, { rotate: 3, scale: 0.9, filter: "grayscale(1) brightness(0.8)" }, { rotate: 0, scale: 1, filter: "grayscale(0) brightness(1)", ease: "none", scrollTrigger: { trigger: el, containerAnimation: tween, start: "left 92%", end: "left 48%", scrub: true } });
      });
    });
    const ctx = gsap.context(() => {
      gsap.set("[data-fn]", { opacity: 0 });
      ScrollTrigger.create({ trigger: "[data-fns]", start: "top 76%", once: true, onEnter: () => animate("[data-fn]", { opacity: [0, 1], translateX: [40, 0], duration: 650, delay: stagger(130), ease: "outCubic" }) });
    }, root);
    return () => (mm.revert(), ctx.revert());
  }, []);

  return (
    <div ref={root}>
      <PageHero eyebrow="Weddings" title="One wedding." accent="Eight frames." body="Follow a single booking from the first message to the final payment, and see what Kromac is doing for you at every stage.">
        <BokehField count={16} seed={5} />
      </PageHero>

      {/* The roll of film */}
      <section data-roll-wrap className="relative overflow-hidden bg-[#0b0a10] text-white lg:h-screen">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 hidden items-center justify-between px-8 pt-[92px] lg:flex">
          <p className="mk-mono text-white/60">Roll 01 · the wedding journey</p>
          <p className="mk-mono text-white/60"><span data-roll-count className="text-[#e9b872]">01</span> / {String(STAGES.length).padStart(2, "0")}</p>
        </div>
        <div data-roll className="flex flex-col gap-6 px-5 py-14 will-change-transform sm:px-8 lg:h-full lg:w-max lg:flex-row lg:items-center lg:gap-10 lg:px-[12vw] lg:py-0">
          {STAGES.map((s, i) => (
            <article key={s.no} className="grid shrink-0 gap-5 sm:grid-cols-[minmax(0,0.85fr)_1fr] lg:w-[min(860px,74vw)] lg:gap-9">
              <div data-roll-frame className="will-change-transform">
                <Frame tone={s.tone} motif={s.motif} seed={i + 30} no={`${s.no}A`} exif={s.exif} className="aspect-[4/3] sm:aspect-[4/5]" />
              </div>
              <div className="flex flex-col justify-center">
                <p className="mk-mono text-[#e9b872]">Stage {s.no}</p>
                <h2 className="mt-3 text-[36px] font-bold leading-[1.02] sm:text-[52px]">{s.title}</h2>
                <p className="mk-serif mt-2 text-[24px] leading-tight text-white/80 sm:text-[28px]">{s.lead}</p>
                <p className="mt-4 max-w-[420px] text-[16px] text-white/65">{s.body}</p>
                <ul className="mt-5 space-y-2">
                  {s.points.map((p) => <li key={p} className="flex items-center gap-2.5 text-[15px] text-white/85"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e9b872]" />{p}</li>)}
                </ul>
              </div>
            </article>
          ))}
          <div className="flex shrink-0 flex-col justify-center lg:w-[420px]">
            <p className="mk-serif text-[40px] leading-[1.05] text-[#e9b872] sm:text-[56px]">And then the next couple writes in.</p>
            <Link to="/login" data-magnetic className="mk-btn mk-btn-light mt-7 self-start">Sign in to your studio <IconArrowRight size={17} /></Link>
          </div>
        </div>
        <div className="absolute inset-x-8 bottom-8 hidden h-[3px] overflow-hidden rounded-full bg-white/15 lg:block"><div data-roll-bar className="h-full origin-left scale-x-0 rounded-full bg-[#e9b872]" /></div>
      </section>

      {/* Functions */}
      <section className="mx-auto max-w-[1180px] px-5 py-24 sm:px-8 sm:py-32">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div data-reveal>
            <Eyebrow>Three days, one booking</Eyebrow>
            <h2 className="mt-4 text-[38px] font-bold leading-[1.05] sm:text-[56px]">Haldi to reception, <span className="mk-serif font-normal text-[#7c3aed]">on a single record.</span></h2>
            <p className="mt-5 max-w-[500px] text-[17px] text-[#52515f]">A wedding is rarely one event. Add every function to the same booking, each with its own time, venue and crew. The calendar, the crew's phones and the invoice all read from it.</p>
            <Link to="/features#bookings" className="mk-btn mk-btn-outline mt-8">How bookings work <IconArrowRight size={17} /></Link>
          </div>
          <div data-fns className="mk-glass p-4 sm:p-6">
            <div className="flex items-center justify-between pb-4">
              <div>
                <p className="font-display text-[20px] font-bold tracking-tight">Ananya & Rohit</p>
                <p className="text-[13px] text-[#70707e]">Wedding · 5 functions</p>
              </div>
              <span className="rounded-full bg-[#12121a] px-3 py-1.5 text-[12px] font-semibold text-white">Confirmed</span>
            </div>
            <ol className="space-y-2.5">
              {FUNCTIONS.map((f) => (
                <li key={f.name} data-fn className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgb(20_18_50/0.06)]">
                  <span className={clsx("h-10 w-1.5 shrink-0 rounded-full", f.tone)} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold">{f.name}</p>
                    <p className="flex flex-wrap items-center gap-x-3 text-[12.5px] text-[#70707e]">
                      <span className="flex items-center gap-1"><IconClockHour4 size={13} />{f.when}</span>
                      <span className="flex items-center gap-1"><IconMapPin size={13} />{f.venue}</span>
                    </p>
                  </div>
                  <div className="flex -space-x-2">{f.crew.map((c, i) => <span key={i} className={clsx("h-7 w-7 rounded-full ring-2 ring-white", c)} />)}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <ClosingCta title="Wedding season," accent="under control." />
    </div>
  );
}
