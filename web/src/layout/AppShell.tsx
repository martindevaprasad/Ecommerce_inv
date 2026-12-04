import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import clsx from "clsx";
import {
  IconCalendarPlus,
  IconChevronLeft,
  IconDeviceDesktop,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLogout,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSelector,
  IconSun,
  IconTargetArrow,
  IconUserPlus,
} from "@tabler/icons-react";
import { ROLE_LABEL, type Role } from "@shared/permissions";
import { useCan, useMe, useOrg } from "@/lib/session";
import { useWorkspace } from "@/lib/store";
import { useDevice } from "@/lib/device";
import { Avatar, Breadcrumbs, Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui";
import { NAV } from "./nav";
import { CommandPalette } from "./CommandPalette";
import { BranchPicker, iconBtn, Notifications, OrgSwitcher, ThemeToggle, useCrumbs, useGoBack, useLogout, useNavCounts, useRouteMeta, useScrolled } from "./chrome";
import { BottomTabBar, MobileFab, MobileTopBar } from "./MobileChrome";

/**
 * Adaptive app shell.
 *  - desktop (≥1280): floating sidebar + top bar (unchanged)
 *  - tablet (768–1279): navigation rail (expandable) + top bar with back/title
 *  - phone (<768): compact top bar, bottom tab bar, floating create button
 *
 * The tree around <main> keeps the same shape on every device, so rotating
 * a phone into the tablet layout never remounts the page (or loses a
 * half-filled form).
 */
export function AppShell() {
  const { device, isPortrait } = useDevice();
  const { sidebarCollapsed, toggleSidebar, railExpanded, toggleRail } = useWorkspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const location = useLocation();
  const { meta } = useRouteMeta();
  const mainRef = useRef<HTMLElement>(null);

  const isDesktop = device === "desktop";
  const isTablet = device === "tablet";
  const isMobile = device === "mobile";
  // Expanded rail pushes content in landscape; in portrait it opens as an
  // overlay instead (there isn't room for 256px of sidebar).
  const railWide = isTablet && !isPortrait && railExpanded;
  const onRailToggle = isPortrait ? () => setDrawerOpen(true) : toggleRail;

  useEffect(() => setDrawerOpen(false), [location.pathname, device]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [toggleSidebar]);

  useScrollRestoration();
  usePageTransition(mainRef, isMobile || isTablet);

  return (
    <div className="flex min-h-screen gap-3 md:p-3">
      {/* z-40 so the sidebar's menus (account, workspace) open above page content */}
      {isDesktop && (
        <aside className={clsx("sticky top-3 z-40 h-[calc(100vh-24px)] shrink-0 transition-[width] duration-200", sidebarCollapsed ? "w-[76px]" : "w-[256px]")}>
          <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} onSearch={() => setPaletteOpen(true)} />
        </aside>
      )}
      {isTablet && (
        <aside className={clsx("sticky top-3 z-40 h-[calc(100dvh-24px)] shrink-0 transition-[width] duration-200", railWide ? "w-[256px]" : "w-[88px]")}>
          <Sidebar collapsed={!railWide} rail={!railWide} onToggle={onRailToggle} onSearch={() => setPaletteOpen(true)} />
        </aside>
      )}

      {drawerOpen && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 animate-fade-in bg-zinc-950/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-3 left-3 w-[272px] animate-slide-in-left">
            <Sidebar collapsed={false} onToggle={() => setDrawerOpen(false)} onSearch={() => (setDrawerOpen(false), setPaletteOpen(true))} solid />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {isMobile ? <MobileTopBar onSearch={() => setPaletteOpen(true)} /> : <Topbar onSearch={() => setPaletteOpen(true)} />}
        <main
          ref={mainRef}
          key={location.pathname.split("/")[1]}
          className={clsx(
            "mx-auto w-full max-w-[1560px] flex-1 animate-fade-in",
            // Phone: 16px gutters (or the notch inset in landscape) and room
            // for the tab bar + FAB. Tablet/desktop: the original spacing.
            isMobile ? "px-[max(16px,env(safe-area-inset-left))] pb-[calc(var(--tabbar-h,0px)+96px)] pt-1" : "px-4 pb-10 pt-4 sm:px-6 lg:px-6",
          )}
        >
          <Outlet />
        </main>
      </div>

      {isMobile && !meta.hideTabBar && <BottomTabBar />}
      {isMobile && <MobileFab />}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

/** Push → start at the top; back/forward → restore where the user was. */
function useScrollRestoration() {
  const location = useLocation();
  const navType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const lastPath = useRef(location.pathname);
  useEffect(() => {
    const save = () => positions.current.set(location.key, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [location.key]);
  useLayoutEffect(() => {
    if (lastPath.current === location.pathname) return; // only query params changed
    lastPath.current = location.pathname;
    if (navType === "POP") {
      const y = positions.current.get(location.key) ?? 0;
      // Lazily-loaded pages need a frame (or two) to reach their height.
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));
    } else window.scrollTo(0, 0);
  }, [location, navType]);
}

/** Native-style slide on touch layouts: in from the right on push, from the
 *  left on back. Animates in place — never remounts the page. */
function usePageTransition(ref: React.RefObject<HTMLElement>, enabled: boolean) {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    const el = ref.current;
    if (!enabled || !el || !el.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = navType === "POP" ? -18 : 24;
    el.animate([{ opacity: 0.4, transform: `translateX(${from}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ─── Sidebar (desktop) / navigation rail (tablet) ────────────────────────────

function Sidebar({ collapsed, rail, onToggle, onSearch, solid }: { collapsed: boolean; rail?: boolean; onToggle?: () => void; onSearch: () => void; solid?: boolean }) {
  const can = useCan();
  const counts = useNavCounts();

  return (
    <div className={clsx("chrome flex h-full flex-col rounded-[26px] shadow-card", solid ? "border border-ink-200 bg-surface" : "glass")}>
      <div className={clsx("flex h-[68px] shrink-0 items-center", collapsed ? "justify-center px-2" : "px-4")}>
        <OrgSwitcher collapsed={collapsed} />
      </div>

      <div className={clsx("px-3 pb-1", collapsed && "px-2")}>
        <button
          onClick={onSearch}
          className={clsx("tap-target flex h-10 w-full items-center gap-2 rounded-full border border-ink-200/80 bg-surface/70 text-[13px] text-ink-400 transition hover:border-ink-300 hover:text-ink-600 active:bg-surface", collapsed ? "justify-center" : "px-3.5")}
          title="Search (Ctrl K)"
          aria-label="Search"
        >
          <IconSearch size={15} />
          {!collapsed && (
            <>
              <span>Search…</span>
              <span className="kbd ml-auto">Ctrl K</span>
            </>
          )}
        </button>
      </div>

      <nav aria-label="Primary" className={clsx("flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:none]", rail ? "space-y-3 px-2" : "space-y-5")}>
        {NAV.map((g) => {
          const items = g.items.filter((i) => can(i.perm));
          if (!items.length) return null;
          return (
            <div key={g.group || "main"}>
              {g.group && !collapsed && <p className="mb-1.5 px-3 text-[12px] font-medium text-ink-400">{g.group}</p>}
              {g.group && collapsed && <div className="mx-auto mb-2 h-px w-6 bg-ink-200" />}
              <ul className="space-y-0.5">
                {items.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      title={collapsed && !rail ? label : undefined}
                      className={({ isActive }) =>
                        clsx(
                          "group relative flex items-center transition-all",
                          rail ? "h-[58px] flex-col justify-center gap-1 rounded-2xl px-1 text-[10.5px] font-medium leading-tight active:scale-95" : "h-10 gap-3 rounded-full px-3 text-[13.5px]",
                          collapsed && !rail && "justify-center px-0",
                          isActive
                            ? "bg-surface font-medium text-ink-900 shadow-[0_2px_8px_-2px_rgb(20_18_50/0.12)] dark:bg-white/[0.08]"
                            : "text-ink-500 hover:bg-surface/60 hover:text-ink-900 dark:hover:bg-white/[0.04]",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon size={rail ? 20 : 18} stroke={isActive ? 2 : 1.7} className={isActive ? "text-ink-900" : "text-ink-400 group-hover:text-ink-700"} />
                          {rail ? <span className="w-full truncate text-center">{label.split(" ")[0]}</span> : !collapsed && <span className="flex-1">{label}</span>}
                          {!!counts[to] &&
                            (collapsed ? (
                              <span className={clsx("absolute h-2 w-2 rounded-full bg-ink-900", rail ? "right-4 top-2.5" : "right-2 top-2")} />
                            ) : (
                              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-ink-900 px-1.5 text-[10.5px] font-semibold text-ink-50">{counts[to]}</span>
                            ))}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-2 p-3">
        {onToggle && (
          <button
            onClick={onToggle}
            className={clsx("tap-target flex h-9 w-full items-center gap-3 rounded-full px-3 text-[13px] text-ink-400 transition hover:bg-surface/60 hover:text-ink-700 active:bg-surface/60", collapsed && "justify-center px-0")}
            title={rail ? "Expand navigation" : "Toggle sidebar (Ctrl \\)"}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {collapsed ? <IconLayoutSidebarLeftExpand size={18} /> : <IconLayoutSidebarLeftCollapse size={18} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
        <UserCard collapsed={collapsed} />
      </div>
    </div>
  );
}

function UserCard({ collapsed }: { collapsed: boolean }) {
  const { data: me } = useMe();
  const { membership } = useOrg();
  const { theme, setTheme } = useWorkspace();
  const logout = useLogout();
  const name = me?.user.name ?? "?";
  return (
    <Menu
      className="bottom-full mb-2 w-[244px]"
      trigger={(open) =>
        collapsed ? (
          <button className="mx-auto block" aria-label="Account">
            <Avatar name={name} size="md" />
          </button>
        ) : (
          <button className={clsx("relative w-full overflow-hidden rounded-[20px] p-3 text-left text-white transition", open && "ring-2 ring-brand-300")}>
            <span className="absolute inset-0 bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-900 dark:from-zinc-800 dark:via-zinc-900 dark:to-black" />
            <span className="absolute -right-6 -top-8 h-24 w-24 rounded-full bg-brand-500/40 blur-2xl" />
            <span className="relative flex items-center gap-2.5">
              <Avatar name={name} size="md" className="!ring-white/20" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{name}</span>
                <span className="block truncate text-[11.5px] text-white/60">{ROLE_LABEL[membership.role as Role]}</span>
              </span>
              <IconSelector size={15} className="text-white/50" />
            </span>
          </button>
        )
      }
    >
      {(close) => (
        <>
          <div className="px-2.5 py-2">
            <p className="text-[13px] font-semibold text-ink-900">{name}</p>
            <p className="truncate text-xs text-ink-500">{me?.user.email}</p>
          </div>
          <MenuSeparator />
          <MenuLabel>Appearance</MenuLabel>
          <div className="mx-1 mb-1 grid grid-cols-3 gap-1 rounded-full bg-ink-100 p-1">
            {([["light", IconSun, "Light"], ["dark", IconMoon, "Dark"], ["system", IconDeviceDesktop, "Auto"]] as const).map(([v, Icon, l]) => (
              <button key={v} onClick={() => setTheme(v)} className={clsx("flex items-center justify-center gap-1 rounded-full py-1.5 text-[11.5px] font-medium transition", theme === v ? "bg-surface text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-800")}>
                <Icon size={13} />
                {l}
              </button>
            ))}
          </div>
          <MenuSeparator />
          <MenuItem icon={<IconLogout size={16} />} onClick={() => (close(), logout())}>
            Sign out
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

// ─── Top bar (tablet + desktop) ──────────────────────────────────────────────

function Topbar({ onSearch }: { onSearch: () => void }) {
  const can = useCan();
  const navigate = useNavigate();
  const { isDesktop } = useDevice();
  const crumbs = useCrumbs();
  const { title, back, backLabel } = useRouteMeta();
  const goBack = useGoBack();
  // Transparent at the top of the page; becomes a frosted floating bar once
  // content scrolls underneath, so nothing ever shows through it.
  const scrolled = useScrolled();

  return (
    <header
      className={clsx(
        "chrome sticky top-0 z-30 mx-0 flex h-[64px] items-center gap-3 border px-4 transition-[background-color,box-shadow,border-color] duration-200 sm:px-5 md:top-3 md:mx-6 md:rounded-full",
        scrolled ? "glass-blur border-white/60 shadow-raised dark:border-white/[0.08]" : "border-transparent",
      )}
    >
      {isDesktop ? (
        <div className="min-w-0">
          <Breadcrumbs items={crumbs} />
        </div>
      ) : (
        // Tablet: back button + title instead of breadcrumbs.
        <div className="flex min-w-0 items-center gap-1.5">
          {back && (
            <button onClick={() => goBack(back)} className={clsx(iconBtn, "shrink-0")} aria-label={`Back to ${backLabel}`}>
              <IconChevronLeft size={20} />
            </button>
          )}
          <p className="truncate px-1.5 font-display text-[16px] font-medium tracking-tight text-ink-900">{title}</p>
        </div>
      )}

      <div className="ml-auto flex items-center gap-2">
        <BranchPicker />
        <ThemeToggle />
        <Notifications />
        {(can("leads.create") || can("bookings.create") || can("customers.create")) && (
          <Menu
            align="right"
            trigger={() => (
              <button className="tap-target flex h-10 items-center gap-1.5 rounded-full bg-ink-900 pl-3 pr-4 text-[13px] font-medium text-ink-50 shadow-[0_8px_18px_-8px_rgb(var(--ink-900)/0.6)] transition hover:bg-ink-800 active:scale-[0.97]">
                <IconPlus size={16} stroke={2.25} />
                <span className="hidden sm:inline">Create</span>
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuLabel>Create new</MenuLabel>
                {can("leads.create") && <MenuItem icon={<IconTargetArrow size={16} />} onClick={() => (close(), navigate("/leads?new=1"))}>Enquiry</MenuItem>}
                {can("bookings.create") && <MenuItem icon={<IconCalendarPlus size={16} />} onClick={() => (close(), navigate("/bookings/new"))}>Booking</MenuItem>}
                {can("customers.create") && <MenuItem icon={<IconUserPlus size={16} />} onClick={() => (close(), navigate("/customers?new=1"))}>Customer</MenuItem>}
              </>
            )}
          </Menu>
        )}
      </div>
    </header>
  );
}

export function NotFound() {
  return (
    <div className="flex flex-col items-center py-24 text-center">
      <p className="font-display text-7xl font-semibold text-gradient">404</p>
      <p className="mt-3 text-ink-600">We couldn't find that page.</p>
      <Link to="/dashboard" className="pill mt-5 hover:text-ink-900">
        Back to dashboard →
      </Link>
    </div>
  );
}
