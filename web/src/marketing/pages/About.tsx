import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { animate } from "animejs";
import clsx from "clsx";
import { IconPlus } from "@tabler/icons-react";
import { BokehMark, PRODUCT_NAME } from "@/components/Logo";
import { BokehField, reducedMotion } from "../art";
import { FAQ, ROLES } from "../content";
import { ClosingCta, Eyebrow, PageHero } from "../Layout";

const PRINCIPLES = [
  { n: "f/1.4", t: "Subject first", b: "The booking is the subject. Enquiry, crew, gallery and invoice are all attached to it, so you never hunt for context." },
  { n: "1/8000", t: "Fast on location", b: "Built for a phone held in one hand between ceremonies: big targets, bottom sheets, and nothing three menus deep." },
  { n: "ISO 100", t: "Low noise", b: "No feeds, no badges begging for attention. The dashboard shows today's shoots, what is due and what needs a reply." },
];

export default function About() {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(0);

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      // The sentence starts soft and comes into focus as you scroll to it.
      gsap.fromTo("[data-focus]", { filter: "blur(14px)", opacity: 0.4 }, { filter: "blur(0px)", opacity: 1, ease: "none", scrollTrigger: { trigger: "[data-focus]", start: "top 92%", end: "top 45%", scrub: true } });
      gsap.to("[data-mark]", { rotate: 180, ease: "none", scrollTrigger: { trigger: "[data-mark]", start: "top bottom", end: "bottom top", scrub: true } });
    }, root);
    return () => ctx.revert();
  }, []);

  const toggle = (i: number) => {
    const next = open === i ? null : i;
    setOpen(next);
    if (reducedMotion() || next == null) return;
    requestAnimationFrame(() => {
      const el = root.current?.querySelector<HTMLElement>(`[data-answer="${next}"]`);
      if (el) animate(el, { height: [0, el.scrollHeight], opacity: [0, 1], duration: 380, ease: "outCubic", onComplete: () => (el.style.height = "") });
    });
  };

  return (
    <div ref={root}>
      <PageHero eyebrow="The studio" title="Named after" accent="colour." body="Kromac takes its name from chroma, the colour that gives a photograph its life. We build it so studios keep their attention on the pictures, not the paperwork.">
        <BokehField count={18} seed={13} />
      </PageHero>

      <section className="mx-auto max-w-[1040px] px-5 py-24 sm:px-8 sm:py-36">
        <div className="grid items-center gap-10 md:grid-cols-[auto_1fr]">
          <div data-mark className="mx-auto text-[#7c3aed] will-change-transform"><BokehMark size={150} motion="glow" /></div>
          <p data-focus className="font-display text-[30px] font-semibold leading-[1.2] tracking-[-0.02em] sm:text-[44px]">
            A studio has its own background noise: follow-ups, crew sheets, proofs, balances. {PRODUCT_NAME} holds all of it softly out of focus, <span className="mk-serif font-normal text-[#7c3aed]">so the work in front of you stays sharp.</span>
          </p>
        </div>
      </section>

      <section className="bg-[#0b0a10] text-white">
        <div className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8 sm:py-28">
          <div data-reveal><Eyebrow dark>How we built it</Eyebrow></div>
          <h2 data-reveal className="mt-4 max-w-[640px] text-[38px] font-bold leading-[1.05] sm:text-[56px]">Three settings <span className="mk-serif font-normal text-[#e9b872]">we never change.</span></h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {PRINCIPLES.map((p) => (
              <div key={p.t} data-reveal data-tilt className="mk-dark-glass p-7">
                <p className="mk-mono text-[#e9b872]">{p.n}</p>
                <h3 className="mt-10 text-[26px] font-bold">{p.t}</h3>
                <p className="mt-3 text-[15.5px] leading-relaxed text-white/65">{p.b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8 sm:py-28">
        <div data-reveal className="max-w-[640px]">
          <Eyebrow>A seat for everyone</Eyebrow>
          <h2 className="mt-4 text-[38px] font-bold leading-[1.05] sm:text-[56px]">The whole crew, <span className="mk-serif font-normal text-[#7c3aed]">each with their own view.</span></h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROLES.map((r, i) => (
            <div key={r.title} data-reveal className="mk-glass p-6">
              <span className="mk-mono text-[#7c3aed]">0{i + 1}</span>
              <h3 className="mt-6 text-[22px] font-bold">{r.title}</h3>
              <p className="mt-2 text-[15.5px] text-[#52515f]">{r.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 bg-white/60">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.8fr_1.2fr]">
          <div data-reveal>
            <Eyebrow>Questions</Eyebrow>
            <h2 className="mt-4 text-[38px] font-bold leading-[1.05] sm:text-[52px]">Before you <span className="mk-serif font-normal text-[#7c3aed]">press the shutter.</span></h2>
          </div>
          <div data-reveal className="space-y-3">
            {FAQ.map((f, i) => (
              <div key={f.q} className="mk-glass overflow-hidden">
                <h3>
                  <button onClick={() => toggle(i)} aria-expanded={open === i} aria-controls={`mk-faq-${i}`} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-sans text-[17px] font-semibold tracking-normal">
                    {f.q}
                    <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#12121a] text-white transition-transform duration-300", open === i && "rotate-45")}><IconPlus size={16} /></span>
                  </button>
                </h3>
                {open === i && (
                  <div id={`mk-faq-${i}`} data-answer={i} className="overflow-hidden">
                    <p className="px-6 pb-6 text-[16px] text-[#52515f]">{f.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <ClosingCta />
    </div>
  );
}
