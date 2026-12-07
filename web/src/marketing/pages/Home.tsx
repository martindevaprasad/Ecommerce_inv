import { useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, stagger, svg } from "animejs";
import { IconArrowRight, IconArrowUpRight } from "@tabler/icons-react";
import { useMe } from "@/lib/session";
import { PRODUCT_NAME } from "@/components/Logo";
import { BokehField, F_STOPS, Frame, Lens, reducedMotion, SHUTTER, type LensHandle, type Motif, type Tone } from "../art";
import { MARQUEE, SHOOTS } from "../content";
import { ClosingCta, Eyebrow } from "../Layout";

const HEADLINE = [["Every", "wedding,"], ["in", "sharp", "focus."]];
const STATEMENT = "You became a photographer for the light, the vows and the unrepeatable half-second. Not for the follow-ups, the crew sheets and the unpaid balances. Bokeh keeps all of that in order, quietly, behind the picture.".split(" ");

const SHEET: { to: string; label: string; body: string; tone: Tone; motif: Motif; exif: string }[] = [
  { to: "/features#leads", label: "Enquiries", body: "Every lead on one board", tone: "dusk", motif: "message", exif: "Pipeline" },
  { to: "/features#bookings", label: "Bookings", body: "Functions, venues, crew", tone: "gold", motif: "rings", exif: "Calendar" },
  { to: "/weddings", label: "Shoot days", body: "Everyone knows where to be", tone: "ember", motif: "camera", exif: "Crew" },
  { to: "/features#galleries", label: "Galleries", body: "Proofing and selections", tone: "blush", motif: "heart", exif: "Delivery" },
  { to: "/features#finance", label: "Payments", body: "Advance, balance, done", tone: "ivory", motif: "rupee", exif: "Finance" },
  { to: "/features#team", label: "Team", body: "Roles for every seat", tone: "violet", motif: "portrait", exif: "Branches" },
];

const STEPS = [
  { t: "Enquiry", d: "A couple writes in" },
  { t: "Booking", d: "The date is theirs" },
  { t: "Shoot", d: "Crew on location" },
  { t: "Delivery", d: "Gallery and final payment" },
];

export default function Home() {
  const me = useMe();
  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const lens = useRef<LensHandle>(null);
  const aperture = useRef({ v: 7 });
  const [stop, setStop] = useState(1);

  /** Push an aperture value to the lens, the bokeh lights and the read-out. */
  const apply = () => {
    const v = aperture.current.v;
    lens.current?.setAperture(v);
    hero.current?.style.setProperty("--dof", (1 - v / 7).toFixed(3));
  };
  const setAperture = (i: number) => {
    setStop(i);
    if (reducedMotion()) return void ((aperture.current.v = i), apply());
    gsap.to(aperture.current, { v: i, duration: 0.7, ease: "power3.out", onUpdate: apply, overwrite: true });
  };

  useLayoutEffect(() => {
    const still = reducedMotion();
    aperture.current.v = still ? 1 : 7;
    apply();
    if (still) return;

    const ctx = gsap.context(() => {
      // Opening: the iris opens from f/16 while the headline pulls into focus.
      gsap.to(aperture.current, { v: 1, duration: 2.1, delay: 0.7, ease: "power2.inOut", onUpdate: apply });
      gsap.from("[data-hero-fade]", { autoAlpha: 0, y: 24, duration: 0.9, ease: "power3.out", stagger: 0.12, delay: 1.5 });
      gsap.from("[data-lens]", { scale: 0.8, autoAlpha: 0, rotate: -40, duration: 1.6, ease: "power3.out", delay: 0.5 });

      // Scrolling away: the lens turns and drops back, the copy lifts.
      gsap.to("[data-lens]", { yPercent: 22, rotate: 70, scale: 0.86, ease: "none", scrollTrigger: { trigger: hero.current, start: "top top", end: "bottom top", scrub: true } });
      gsap.to("[data-hero-copy]", { yPercent: -18, autoAlpha: 0.15, ease: "none", scrollTrigger: { trigger: hero.current, start: "40% top", end: "bottom top", scrub: true } });

      // Film strip: runs on its own, and faster while the page is moving.
      const strip = gsap.to("[data-strip]", { xPercent: -50, duration: 36, ease: "none", repeat: -1 });
      ScrollTrigger.create({
        trigger: "[data-strip-wrap]", start: "top bottom", end: "bottom top",
        onUpdate: (self) => {
          gsap.to(strip, { timeScale: 1 + Math.min(5, Math.abs(self.getVelocity()) / 350), duration: 0.2, overwrite: true });
          gsap.to(strip, { timeScale: 1, duration: 0.9, delay: 0.2 });
        },
      });

      // Statement: each word comes up as it is read.
      gsap.fromTo("[data-statement] span", { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: "[data-statement]", start: "top 82%", end: "bottom 48%", scrub: true } });

      // Shoot cards slide against each other.
      gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((el, i) => {
        gsap.fromTo(el, { y: i % 2 ? 60 : -30 }, { y: i % 2 ? -60 : 30, ease: "none", scrollTrigger: { trigger: "[data-drift-wrap]", start: "top bottom", end: "bottom top", scrub: true } });
      });

      // The journey line draws itself, then the stops pop in.
      const line = svg.createDrawable("[data-journey-line]");
      gsap.set("[data-journey-stop]", { autoAlpha: 0, y: 18 });
      ScrollTrigger.create({
        trigger: "[data-journey]", start: "top 72%", once: true,
        onEnter: () => {
          animate(line, { draw: ["0 0", "0 1"], duration: 1800, ease: "inOutQuad" });
          animate("[data-journey-stop]", { opacity: [0, 1], translateY: [18, 0], visibility: "visible", duration: 700, delay: stagger(380, { start: 200 }), ease: "outCubic" });
        },
      });
    }, root);

    // Headline focus pull (anime.js): blurred and soft, then sharp, word by word.
    const words = root.current?.querySelectorAll("[data-word]");
    const pull = words?.length
      ? animate(words, { opacity: [0, 1], filter: ["blur(18px)", "blur(0px)"], translateY: [26, 0], duration: 1300, delay: stagger(110, { start: 650 }), ease: "outCubic" })
      : null;

    return () => {
      pull?.revert();
      ctx.revert();
    };
  }, []);

  if (me.data) return <Navigate to="/dashboard" replace />;

  return (
    <div ref={root}>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section ref={hero} className="mk-grain relative overflow-hidden bg-[#0b0a10] text-white" style={{ ["--dof" as string]: 0.86 }}>
        <div className="absolute inset-0 bg-[radial-gradient(70rem_40rem_at_78%_30%,rgb(124_58_237/0.34),transparent_62%),radial-gradient(50rem_32rem_at_8%_100%,rgb(233_184_114/0.2),transparent_60%)]" />
        <BokehField />

        <div className="relative mx-auto grid min-h-[100svh] max-w-[1180px] items-center gap-8 px-5 pb-10 pt-[120px] sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pb-16">
          <div data-hero-copy>
            <div data-hero-fade><Eyebrow dark>The CRM for wedding and portrait studios</Eyebrow></div>
            <h1 className="mt-6 text-[52px] font-bold leading-[0.98] sm:text-[84px] lg:text-[92px]" aria-label="Every wedding, in sharp focus.">
              {HEADLINE.map((line, i) => (
                <span key={i} className="block" aria-hidden>
                  {line.map((w) => (
                    <span key={w} data-word className={i === 1 && w !== "in" ? "mk-serif mr-[0.22em] inline-block font-normal text-[#e9b872]" : "mr-[0.22em] inline-block"} style={{ willChange: "filter, transform" }}>
                      {w}
                    </span>
                  ))}
                </span>
              ))}
            </h1>
            <p data-hero-fade className="mt-7 max-w-[520px] text-[17px] leading-relaxed text-white/70 sm:text-[19px]">
              {PRODUCT_NAME} runs the studio behind the pictures: enquiries, bookings, crew, galleries and payments, from the first message to the final album.
            </p>
            <div data-hero-fade className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/login" data-magnetic className="mk-btn mk-btn-light">Sign in to your studio <IconArrowRight size={17} /></Link>
              <Link to="/weddings" className="mk-btn mk-btn-ghost">Follow a wedding</Link>
            </div>
          </div>

          {/* The lens, with a working aperture */}
          <div data-hero-fade className="relative mx-auto w-full max-w-[520px]">
            <div className="relative p-4">
              <span className="mk-vf tl" /><span className="mk-vf tr" /><span className="mk-vf bl" /><span className="mk-vf br" />
              <div data-lens className="will-change-transform">
                <Lens ref={lens} className="h-auto w-full drop-shadow-[0_40px_60px_rgb(0_0_0/0.6)]" />
              </div>
            </div>
            <div className="mk-dark-glass mt-5 px-5 pb-3 pt-4 backdrop-blur">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="mk-aperture" className="mk-mono text-white/60">Turn the aperture ring</label>
                <p className="mk-mono text-white" aria-live="polite">
                  <span className="text-[#e9b872]">f/{F_STOPS[stop]}</span> · {SHUTTER[stop]} · ISO 100
                </p>
              </div>
              <input id="mk-aperture" className="mk-range mt-1" type="range" min={0} max={7} step={1} value={stop} onChange={(e) => setAperture(Number(e.target.value))} aria-valuetext={`f/${F_STOPS[stop]}`} />
              <div className="mk-mono flex justify-between text-[10px] text-white/45" aria-hidden>
                {F_STOPS.map((f, i) => <span key={f} className={i === stop ? "text-[#e9b872]" : undefined}>{f}</span>)}
              </div>
            </div>
            <p className="mt-3 text-center text-[13px] text-white/50">Open it up and the background lights melt into bokeh. Stop down and they sharpen.</p>
          </div>
        </div>
      </section>

      {/* ── Film strip ───────────────────────────────────────────────────── */}
      <div data-strip-wrap className="mk-film overflow-hidden">
        <div data-strip className="flex w-max items-center gap-10 whitespace-nowrap py-2 pr-10 will-change-transform">
          {[...MARQUEE, ...MARQUEE, ...MARQUEE, ...MARQUEE].map((m, i) => (
            <span key={i} className="flex items-center gap-10 text-[34px] font-bold tracking-tight text-white/90 sm:text-[48px]">
              <span className={i % 3 === 1 ? "mk-serif font-normal text-[#e9b872]" : "font-display"}>{m}</span>
              <span className="text-[18px] text-white/30">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Statement ────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1040px] px-5 py-24 sm:px-8 sm:py-36">
        <Eyebrow>Why studios choose {PRODUCT_NAME}</Eyebrow>
        <p data-statement className="mt-7 font-display text-[30px] font-semibold leading-[1.2] tracking-[-0.02em] sm:text-[48px]">
          {STATEMENT.map((w, i) => <span key={i}>{w} </span>)}
        </p>
      </section>

      {/* ── Contact sheet ────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1180px] px-5 pb-24 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div data-reveal>
            <Eyebrow>The contact sheet</Eyebrow>
            <h2 className="mt-4 max-w-[640px] text-[38px] font-bold leading-[1.05] sm:text-[56px]">Six frames. <span className="mk-serif font-normal text-[#7c3aed]">One whole studio.</span></h2>
          </div>
          <Link data-reveal to="/features" className="mk-btn mk-btn-outline">All features <IconArrowRight size={17} /></Link>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {SHEET.map((s, i) => (
            <Link key={s.label} to={s.to} data-reveal data-tilt className="group block rounded-[22px] focus-visible:outline-offset-4">
              <Frame develop tone={s.tone} motif={s.motif} seed={i + 2} no={`${String(i + 1).padStart(2, "0")}A`} label={s.label} exif={s.exif} className="aspect-[4/5] sm:aspect-[5/4]">
                <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#12121a] opacity-0 transition group-hover:opacity-100"><IconArrowUpRight size={18} /></span>
              </Frame>
              <p className="mt-3 px-1 text-[15px] text-[#52515f]">{s.body}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ── The journey ──────────────────────────────────────────────────── */}
      <section data-journey className="relative overflow-hidden bg-white/60 py-24 sm:py-32">
        <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
          <div data-reveal className="max-w-[700px]">
            <Eyebrow>From first message to final album</Eyebrow>
            <h2 className="mt-4 text-[38px] font-bold leading-[1.05] sm:text-[56px]">A wedding is a hundred small promises. <span className="mk-serif font-normal text-[#7c3aed]">Keep every one.</span></h2>
          </div>
          <div className="relative mt-14">
            <svg viewBox="0 0 1000 120" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[120px] w-full md:block" fill="none" aria-hidden>
              <path data-journey-line d="M20 60 C 150 -10, 220 130, 340 60 S 540 -10, 660 60 S 860 130, 980 60" stroke="#7c3aed" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 0" vectorEffect="non-scaling-stroke" />
            </svg>
            <ol className="relative grid gap-4 md:grid-cols-4 md:pt-[104px]">
              {STEPS.map((s, i) => (
                <li key={s.t} data-journey-stop className="mk-glass p-6">
                  <span className="mk-mono text-[#7c3aed]">0{i + 1}</span>
                  <p className="mt-3 font-display text-[24px] font-bold tracking-tight">{s.t}</p>
                  <p className="mt-1 text-[15px] text-[#52515f]">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
          <div data-reveal className="mt-10">
            <Link to="/weddings" className="mk-btn mk-btn-ink">See all eight stages <IconArrowRight size={17} /></Link>
          </div>
        </div>
      </section>

      {/* ── Shoots ───────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1180px] px-5 py-24 sm:px-8 sm:py-32">
        <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div data-reveal>
            <Eyebrow>Not only weddings</Eyebrow>
            <h2 className="mt-4 text-[38px] font-bold leading-[1.05] sm:text-[56px]">Maternity on Monday. <span className="mk-serif font-normal text-[#7c3aed]">A product shoot by Friday.</span></h2>
            <p className="mt-5 max-w-[480px] text-[17px] text-[#52515f]">The same booking handles a three-day wedding and a one-hour portrait session. Pick the shoot type and the rest follows.</p>
            <Link to="/shoots" className="mk-btn mk-btn-outline mt-8">Browse shoot types <IconArrowRight size={17} /></Link>
          </div>
          <div data-drift-wrap className="grid grid-cols-2 gap-3 sm:gap-5">
            {[SHOOTS[0], SHOOTS[3], SHOOTS[6], SHOOTS[1]].map((s, i) => (
              <div key={s.key} data-drift className={i % 2 ? "mt-10" : undefined}>
                <Frame tone={s.tone} motif={s.motif} seed={i + 9} label={s.title} exif={s.exif} className="aspect-[4/5] shadow-[0_30px_60px_-30px_rgb(20_18_50/0.5)]" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <ClosingCta />
    </div>
  );
}
