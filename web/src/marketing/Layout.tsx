import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import clsx from "clsx";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { IconArrowRight, IconMenu2, IconX } from "@tabler/icons-react";
import { useMe } from "@/lib/session";
import { useWorkspace } from "@/lib/store";
import { applyTheme, applyUiStyle } from "@/lib/theme";
import { BokehMark, PRODUCT_NAME, TAGLINE } from "@/components/Logo";
import { NAV_LINKS } from "./content";
import { reducedMotion } from "./art";
import "./site.css";

gsap.registerPlugin(ScrollTrigger);

/**
 * Shell for the public site: floating nav, footer, the shutter transition
 * between pages, the viewfinder cursor and the scroll-driven reveals.
 *
 * Markup hooks any page can use:
 *   data-reveal            fade/slide in when scrolled into view
 *   data-tilt              3D tilt towards the pointer
 *   data-magnetic          button that leans towards the pointer
 */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const me = useMe();
  const signedIn = !!me.data;

  // The site has one fixed look. Park the app's theme while it is on screen
  // and put it back when the visitor moves on to sign-in or the app.
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.remove("dark");
    delete html.dataset.ui;
    return () => {
      const s = useWorkspace.getState();
      applyTheme(s.theme);
      applyUiStyle(s.uiStyle ?? "classic");
    };
  }, []);

  useEffect(() => setMenu(false), [pathname]);

  // Per-page effects. Children have already rendered when this runs.
  useLayoutEffect(() => {
    const still = reducedMotion();
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);

    const ctx = gsap.context(() => {
      // Shutter: the curtains start closed and open onto the new page.
      gsap.set(".mk-shutter.top", { yPercent: still ? -101 : 0 });
      gsap.set(".mk-shutter.bottom", { yPercent: still ? 101 : 0 });
      if (!still) {
        gsap.to(".mk-shutter.top", { yPercent: -101, duration: 0.75, ease: "power3.inOut", delay: 0.08 });
        gsap.to(".mk-shutter.bottom", { yPercent: 101, duration: 0.75, ease: "power3.inOut", delay: 0.08 });
      }
      if (still) return;

      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]");
      gsap.set(items, { autoAlpha: 0, y: 34 });
      ScrollTrigger.batch(items, {
        start: "top 90%",
        once: true,
        onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.09, overwrite: true }),
      });

      // Nav tucks away on the way down and returns on the way up.
      ScrollTrigger.create({
        start: 120,
        end: "max",
        onUpdate: (self) => gsap.to(".mk-nav", { yPercent: self.direction === 1 ? -160 : 0, duration: 0.35, ease: "power2.out", overwrite: true }),
        onLeaveBack: () => gsap.to(".mk-nav", { yPercent: 0, duration: 0.35, overwrite: true }),
      });
    }, root);

    // Pointer-driven pieces (fine pointers only).
    const cleanups: (() => void)[] = [];
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (fine && !still) {
      root.current?.querySelectorAll<HTMLElement>("[data-tilt]").forEach((el) => {
        gsap.set(el, { transformPerspective: 900, transformStyle: "preserve-3d" });
        const rx = gsap.quickTo(el, "rotationX", { duration: 0.5, ease: "power3.out" });
        const ry = gsap.quickTo(el, "rotationY", { duration: 0.5, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const b = el.getBoundingClientRect();
          ry(((e.clientX - b.left) / b.width - 0.5) * 12);
          rx(-((e.clientY - b.top) / b.height - 0.5) * 12);
        };
        const leave = () => (rx(0), ry(0));
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => (el.removeEventListener("pointermove", move), el.removeEventListener("pointerleave", leave), gsap.set(el, { clearProps: "transform" })));
      });
      root.current?.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
        const x = gsap.quickTo(el, "x", { duration: 0.4, ease: "power3.out" });
        const y = gsap.quickTo(el, "y", { duration: 0.4, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const b = el.getBoundingClientRect();
          x((e.clientX - (b.left + b.width / 2)) * 0.25);
          y((e.clientY - (b.top + b.height / 2)) * 0.35);
        };
        const leave = () => (x(0), y(0));
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => (el.removeEventListener("pointermove", move), el.removeEventListener("pointerleave", leave), gsap.set(el, { clearProps: "transform" })));
      });
    }

    // Layout shifts once the web fonts arrive; re-measure the triggers.
    let alive = true;
    document.fonts?.ready.then(() => alive && ScrollTrigger.refresh());
    return () => {
      alive = false;
      cleanups.forEach((f) => f());
      ctx.revert();
    };
  }, [pathname, hash]);

  // Viewfinder ring that trails the pointer and swells over anything clickable.
  const cursor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = cursor.current;
    if (!el || reducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const x = gsap.quickTo(el, "x", { duration: 0.35, ease: "power3.out" });
    const y = gsap.quickTo(el, "y", { duration: 0.35, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      x(e.clientX);
      y(e.clientY);
      el.classList.add("on");
      el.classList.toggle("hot", !!(e.target as Element | null)?.closest?.("a, button, input, [data-tilt]"));
    };
    const out = () => el.classList.remove("on");
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", out);
    return () => (window.removeEventListener("pointermove", move), document.documentElement.removeEventListener("pointerleave", out));
  }, []);

  const cta = signedIn ? { to: "/dashboard", label: "Open your studio" } : { to: "/login", label: "Sign in" };

  return (
    <div ref={root} className="mk relative min-h-screen bg-[#f5f4f8]">
      <div className="mk-shutter top" aria-hidden />
      <div className="mk-shutter bottom" aria-hidden />
      <div ref={cursor} className="mk-cursor" aria-hidden />

      <header className="mk-nav fixed inset-x-0 top-0 z-[70] px-3 pt-[max(12px,env(safe-area-inset-top))] sm:px-5">
        <div className="mx-auto flex h-[60px] max-w-[1180px] items-center gap-2 rounded-full border border-white/80 bg-white/80 pl-3 pr-2 shadow-[0_14px_40px_-18px_rgb(20_18_50/0.45)] backdrop-blur-xl">
          <Link to="/" className="flex items-center gap-2.5 rounded-full pr-3" aria-label={`${PRODUCT_NAME} home`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#12121a] text-white"><BokehMark size={22} strokeWidth={1.9} /></span>
            <span className="font-display text-[19px] font-bold tracking-tight">{PRODUCT_NAME}</span>
          </Link>
          <nav aria-label="Site" className="mx-auto hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => clsx("rounded-full px-4 py-2 text-[14.5px] font-medium transition-colors", isActive ? "bg-[#12121a] text-white" : "text-[#3a3946] hover:bg-black/[0.06]")}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <Link to={cta.to} className="mk-btn mk-btn-ink mk-btn-sm ml-auto md:ml-0">
            {cta.label} <IconArrowRight size={16} />
          </Link>
          <button onClick={() => setMenu((m) => !m)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-black/[0.06] md:hidden" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu}>
            {menu ? <IconX size={20} /> : <IconMenu2 size={20} />}
          </button>
        </div>
        {menu && (
          <nav aria-label="Site" className="mk-glass mx-auto mt-2 max-w-[1180px] p-2 md:hidden">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => clsx("flex h-12 items-center justify-between rounded-2xl px-4 text-[16px] font-medium", isActive ? "bg-[#12121a] text-white" : "active:bg-black/[0.06]")}>
                {l.label} <IconArrowRight size={17} className="opacity-50" />
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main>
        {children}
      </main>

      <footer className="relative overflow-hidden bg-[#0b0a10] text-white">
        <div className="mx-auto max-w-[1180px] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-16 sm:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-3">
                <BokehMark size={34} strokeWidth={1.6} className="text-[#e9b872]" />
                <span className="font-display text-[26px] font-bold tracking-tight">{PRODUCT_NAME}</span>
              </div>
              <p className="mk-serif mt-4 max-w-[340px] text-[26px] leading-[1.15] text-white/90">{TAGLINE}</p>
            </div>
            <div>
              <p className="mk-mono text-white/50">Explore</p>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                <li><Link to="/" className="mk-link text-white/85 hover:text-white">Home</Link></li>
                {NAV_LINKS.map((l) => <li key={l.to}><Link to={l.to} className="mk-link text-white/85 hover:text-white">{l.label}</Link></li>)}
              </ul>
            </div>
            <div>
              <p className="mk-mono text-white/50">Your studio</p>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                <li><Link to={cta.to} className="mk-link text-white/85 hover:text-white">{cta.label}</Link></li>
                <li><Link to="/about#faq" className="mk-link text-white/85 hover:text-white">Questions</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-14 flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {PRODUCT_NAME}. The CRM for photography studios.</p>
            <p className="mk-mono">85mm · f/1.4 · ISO 100</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ─── Shared page pieces ──────────────────────────────────────────────────────

/** Small uppercase label above a heading. */
export function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <p className={clsx("mk-mono inline-flex items-center gap-2", dark ? "text-[#e9b872]" : "text-[#7c3aed]")}>
      <span className={clsx("h-1.5 w-1.5 rounded-full", dark ? "bg-[#e9b872]" : "bg-[#7c3aed]")} />
      {children}
    </p>
  );
}

/** Dark page header used by the inner pages. */
export function PageHero({ eyebrow, title, accent, body, children }: { eyebrow: string; title: string; accent: string; body: string; children?: ReactNode }) {
  return (
    <section className="mk-grain relative overflow-hidden bg-[#0b0a10] pb-16 pt-[150px] text-white sm:pb-24 sm:pt-[190px]" style={{ ["--dof" as string]: 0.85 }}>
      <div className="absolute inset-0 bg-[radial-gradient(60rem_34rem_at_85%_-10%,rgb(124_58_237/0.4),transparent_60%),radial-gradient(48rem_30rem_at_0%_110%,rgb(233_184_114/0.22),transparent_60%)]" />
      {children}
      <div className="relative mx-auto max-w-[1180px] px-5 sm:px-8">
        <div data-reveal><Eyebrow dark>{eyebrow}</Eyebrow></div>
        <h1 data-reveal className="mt-5 max-w-[900px] text-[44px] font-bold leading-[1.02] sm:text-[76px]">
          {title} <span className="mk-serif font-normal text-[#e9b872]">{accent}</span>
        </h1>
        <p data-reveal className="mt-6 max-w-[620px] text-[17px] leading-relaxed text-white/70 sm:text-[19px]">{body}</p>
      </div>
    </section>
  );
}

/** Closing call to action shared by every page. */
export function ClosingCta({ title = "Ready when", accent = "the light is.", body = "Sign in and pick up where your studio left off." }: { title?: string; accent?: string; body?: string }) {
  const signedIn = !!useMe().data;
  return (
    <section className="relative px-4 py-16 sm:px-8 sm:py-24">
      <div data-reveal className="mk-grain relative mx-auto max-w-[1180px] overflow-hidden rounded-[36px] bg-[#12121a] px-6 py-16 text-center text-white sm:px-12 sm:py-24">
        <div className="absolute inset-0 bg-[radial-gradient(40rem_24rem_at_15%_0%,rgb(124_58_237/0.55),transparent_60%),radial-gradient(40rem_24rem_at_90%_110%,rgb(233_184_114/0.4),transparent_60%)]" />
        <div className="relative">
          <BokehMark size={52} strokeWidth={1.4} className="mx-auto text-[#e9b872]" />
          <h2 className="mx-auto mt-6 max-w-[760px] text-[38px] font-bold leading-[1.05] sm:text-[64px]">
            {title} <span className="mk-serif font-normal text-[#e9b872]">{accent}</span>
          </h2>
          <p className="mx-auto mt-5 max-w-[480px] text-[17px] text-white/70">{body}</p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link to={signedIn ? "/dashboard" : "/login"} data-magnetic className="mk-btn mk-btn-light">{signedIn ? "Open your studio" : `Sign in to ${PRODUCT_NAME}`} <IconArrowRight size={17} /></Link>
            <Link to="/features" className="mk-btn mk-btn-ghost">See the features</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
