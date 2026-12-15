import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import clsx from "clsx";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { IconArrowRight, IconCheck, IconMenu2, IconMoon, IconX } from "@tabler/icons-react";
import { useMe } from "@/lib/session";
import { useWorkspace } from "@/lib/store";
import { applyTheme, applyUiStyle } from "@/lib/theme";
import { BokehMark, PRODUCT_NAME, TAGLINE } from "@/components/Logo";
import { NAV_LINKS } from "./content";
import { reducedMotion } from "./art";
import { PHOTOS, srcSet } from "./photos";
import "./site.css";

gsap.registerPlugin(ScrollTrigger);

type SiteTheme = "dark" | "light";
const THEME_KEY = "kromac-site-theme";
const readTheme = (): SiteTheme => (typeof localStorage !== "undefined" && localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark");

/**
 * Shell for the public site: Material 3 top app bar, footer (with the
 * light / dark switch), the shutter transition between pages and the
 * scroll reveals. Dark by default.
 *
 * Markup hook any page can use:
 *   data-reveal   fade up once when scrolled into view
 */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState<SiteTheme>(readTheme);
  const [scrolled, setScrolled] = useState(false);
  const me = useMe();
  const signedIn = !!me.data;

  // The site keeps its own theme. Park the app's while it is on screen and
  // put it back when the visitor moves on to sign-in or the app.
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

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem(THEME_KEY, next);
  };

  useEffect(() => setMenu(false), [pathname]);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // Per-page effects. Children have already rendered when this runs.
  useLayoutEffect(() => {
    const still = reducedMotion();
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);

    const ctx = gsap.context(() => {
      // Shutter: the curtains start closed and open onto the new page.
      gsap.set(".mk-shutter.top", { yPercent: still ? -101 : 0 });
      gsap.set(".mk-shutter.bottom", { yPercent: still ? 101 : 0 });
      if (still) return;
      gsap.to(".mk-shutter.top", { yPercent: -101, duration: 0.6, ease: "power3.inOut", delay: 0.05 });
      gsap.to(".mk-shutter.bottom", { yPercent: 101, duration: 0.6, ease: "power3.inOut", delay: 0.05 });

      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]");
      gsap.set(items, { autoAlpha: 0, y: 28 });
      ScrollTrigger.batch(items, {
        start: "top 90%",
        once: true,
        onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, overwrite: true }),
      });
    }, root);

    // Layout shifts once the web fonts arrive; re-measure the triggers.
    let alive = true;
    document.fonts?.ready.then(() => alive && ScrollTrigger.refresh());
    return () => {
      alive = false;
      ctx.revert();
    };
  }, [pathname, hash]);

  const cta = signedIn ? { to: "/dashboard", label: "Open your studio" } : { to: "/login", label: "Sign in" };
  const overPhoto = !scrolled && !menu;

  return (
    <div ref={root} data-theme={theme} className="mk relative min-h-screen">
      <div className="mk-shutter top" aria-hidden />
      <div className="mk-shutter bottom" aria-hidden />

      {/* Top app bar */}
      <header className={clsx("md-top-bar fixed inset-x-0 top-0 z-[70] pt-[env(safe-area-inset-top)]", !overPhoto && "is-scrolled")}>
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-2 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-full pr-3" aria-label={`${PRODUCT_NAME} home`}>
            <SiteMark theme={overPhoto ? "dark" : theme} size={36} />
            <span className="font-display text-[19px] font-semibold tracking-tight">{PRODUCT_NAME}</span>
          </Link>
          <nav aria-label="Site" className="mx-auto hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className="md-nav-link md-state">{l.label}</NavLink>
            ))}
          </nav>
          <Link to={cta.to} className={clsx("md-btn md-state ml-auto md:ml-0", overPhoto ? "md-btn-on-photo" : "md-btn-filled")}>
            {cta.label}
          </Link>
          <button onClick={() => setMenu((m) => !m)} className="md-icon-btn md-state md:!hidden" style={overPhoto ? { color: "#fff" } : undefined} aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu}>
            {menu ? <IconX size={22} /> : <IconMenu2 size={22} />}
          </button>
        </div>
        {menu && (
          <nav aria-label="Site" className="mx-auto max-w-[1240px] px-3 pb-3 md:hidden">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className="md-state flex h-14 items-center justify-between rounded-full px-5 text-[16px] font-medium [&.active]:bg-[var(--md-secondary-container)] [&.active]:text-[var(--md-on-secondary-container)]">
                {l.label} <IconArrowRight size={18} className="opacity-60" />
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main>{children}</main>

      <footer className="border-t border-[var(--md-outline-variant)] bg-[var(--md-surface-lowest)]">
        <div className="mx-auto max-w-[1240px] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-16 sm:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1.1fr]">
            <div>
              <div className="flex items-center gap-3">
                <SiteMark theme={theme} size={40} />
                <span className="font-display text-[24px] font-semibold tracking-tight">{PRODUCT_NAME}</span>
              </div>
              <p className="md-muted mt-4 max-w-[300px] text-[15px]">{TAGLINE} The CRM for photography studios.</p>
            </div>
            <div>
              <p className="mk-mono md-muted">Explore</p>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                <li><Link to="/" className="mk-link">Home</Link></li>
                {NAV_LINKS.map((l) => <li key={l.to}><Link to={l.to} className="mk-link">{l.label}</Link></li>)}
              </ul>
            </div>
            <div>
              <p className="mk-mono md-muted">Your studio</p>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                <li><Link to={cta.to} className="mk-link">{cta.label}</Link></li>
                <li><Link to="/about#faq" className="mk-link">Questions</Link></li>
              </ul>
            </div>
            <div>
              <p className="mk-mono md-muted">Display</p>
              <label className="md-card-low mt-4 flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
                <span className="flex items-center gap-3 text-[15px]">
                  <IconMoon size={20} className="md-muted" />
                  Dark mode
                </span>
                <button type="button" role="switch" aria-checked={theme === "dark"} onClick={toggleTheme} className="md-switch" aria-label="Dark mode">
                  <span><IconCheck size={14} stroke={3} /></span>
                </button>
              </label>
            </div>
          </div>
          <div className="md-muted mt-14 flex flex-col gap-2 border-t border-[var(--md-outline-variant)] pt-6 text-[13px] sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {PRODUCT_NAME}. Photos from <a className="mk-link" href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a> and <a className="mk-link" href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a>.</p>
            <p className="mk-mono">85mm · f/1.4 · ISO 100</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** The logo as the app shows it: a glowing white mark on dark, a black disc on light. */
function SiteMark({ theme, size }: { theme: SiteTheme; size: number }) {
  return theme === "dark" ? (
    <span className="flex shrink-0 items-center justify-center text-white" style={{ width: size, height: size }}>
      <BokehMark size={Math.round(size * 0.66)} motion="glow" />
    </span>
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-[#12121a] text-white" style={{ width: size, height: size }}>
      <BokehMark size={Math.round(size * 0.58)} motion="glow" />
    </span>
  );
}

// ─── Shared page pieces ──────────────────────────────────────────────────────

/** Small uppercase label above a heading. */
export function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <p className={clsx("mk-mono inline-flex items-center gap-2", dark ? "text-[#e9b872]" : "md-primary-text")}>
      <span className={clsx("h-1.5 w-1.5 rounded-full", dark ? "bg-[#e9b872]" : "bg-[var(--md-primary)]")} />
      {children}
    </p>
  );
}

/** Dark page header used by the inner pages. */
export function PageHero({ eyebrow, title, accent, body, children }: { eyebrow: string; title: string; accent: string; body: string; children?: ReactNode }) {
  return (
    <section className="mk-grain relative overflow-hidden bg-[#0b0a10] pb-16 pt-[150px] text-white sm:pb-24 sm:pt-[190px]" style={{ ["--dof" as string]: 0.85 }}>
      <div className="absolute inset-0 bg-[radial-gradient(60rem_34rem_at_85%_-10%,rgb(99_91_245/0.3),transparent_60%),radial-gradient(48rem_30rem_at_0%_110%,rgb(233_184_114/0.16),transparent_60%)]" />
      {children}
      <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
        <div data-reveal><Eyebrow dark>{eyebrow}</Eyebrow></div>
        <h1 data-reveal className="mt-5 max-w-[900px] text-[44px] font-semibold leading-[1.02] sm:text-[72px]">
          {title} <span className="mk-serif font-normal text-[#e9b872]">{accent}</span>
        </h1>
        <p data-reveal className="mt-6 max-w-[620px] text-[17px] leading-relaxed text-white/70 sm:text-[19px]">{body}</p>
      </div>
    </section>
  );
}

/** Closing call to action shared by every page: a lens, and a shutter to press. */
export function ClosingCta({ title = "Ready when", accent = "the light is.", body = "Sign in and pick up where your studio left off." }: { title?: string; accent?: string; body?: string }) {
  const signedIn = !!useMe().data;
  const to = signedIn ? "/dashboard" : "/login";
  return (
    <section className="px-3 py-16 sm:px-6 sm:py-24">
      <div data-reveal className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] bg-black text-white">
        <img src={PHOTOS.lens.src(1600)} srcSet={srcSet(PHOTOS.lens)} sizes="(min-width: 1240px) 1240px, 100vw" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_20%,rgb(0_0_0/0.7)_70%)]" />
        <div className="relative flex min-h-[520px] flex-col items-center justify-center px-6 py-16 text-center">
          <span className="cam-hud flex items-center gap-2"><span className="cam-rec" /> Ready</span>
          <h2 className="mx-auto mt-5 max-w-[760px] text-[40px] font-semibold leading-[1.05] sm:text-[64px]">
            {title} <span className="mk-serif font-normal text-[#e9b872]">{accent}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-[460px] text-[17px] text-white/70">{body}</p>
          <Link to={to} className="cam-shutter mt-10" aria-label={signedIn ? "Open your studio" : `Sign in to ${PRODUCT_NAME}`}><span /></Link>
          <p className="cam-hud mt-4">{signedIn ? "Open your studio" : "Press to sign in"}</p>
        </div>
      </div>
    </section>
  );
}
