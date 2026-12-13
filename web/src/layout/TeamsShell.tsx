import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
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
  IconSun,
  IconTargetArrow,
  IconUserPlus,
} from "@tabler/icons-react";
import { ROLE_LABEL, type Role } from "@shared/permissions";
import { useCan, useMe, useOrg } from "@/lib/session";
import { useWorkspace } from "@/lib/store";
import { useDevice } from "@/lib/device";
import { Avatar, Breadcrumbs, Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui";
import { NAV, navIcon, railLabel } from "./nav";
import { CommandPalette } from "./CommandPalette";
import { BranchPicker, iconBtn, Notifications, OrgSwitcher, ThemeToggle, useCrumbs, useGoBack, useLogout, useNavCounts, useRouteMeta } from "./chrome";
import { usePageTransition, useScrollRestoration } from "./shellHooks";
import { InterfaceStylePicker } from "./InterfaceStyle";
import { BottomTabBar, MobileFab, MobileTopBar } from "./MobileChrome";

/**
 * Teams-style app shell (interface style "teams"): full-width title bar with
 * search, a compact app rail, and a flat content area. Phones share the
 * same top bar / tab bar as the classic shell.
 */
export function TeamsShell() {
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

  const openSearch = () => setPaletteOpen(true);

  return (
    <div className="flex min-h-screen flex-col">
      {/* z-40 so the title bar's menus open above the rail and the page */}
      {!isMobile && <TitleBar onSearch={openSearch} />}

      <div className="flex min-w-0 flex-1">
        {isDesktop && (
          <aside className={clsx("sticky top-12 z-30 h-[calc(100vh-48px)] shrink-0 transition-[width] duration-150", sidebarCollapsed ? "w-[68px]" : "w-[240px]")}>
            <Sidebar collapsed={sidebarCollapsed} rail={sidebarCollapsed} onToggle={toggleSidebar} />
          </aside>
        )}
        {isTablet && (
          <aside className={clsx("sticky top-12 z-30 h-[calc(100dvh-48px)] shrink-0 transition-[width] duration-150", railWide ? "w-[240px]" : "w-[68px]")}>
            <Sidebar collapsed={!railWide} rail={!railWide} onToggle={onRailToggle} />
          </aside>
        )}

        {drawerOpen && (
          <div className="fixed inset-0 z-50">
            <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={() => setDrawerOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-[272px] animate-slide-in-left shadow-dialog">
              <Sidebar collapsed={false} onToggle={() => setDrawerOpen(false)} />
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {isMobile ? <MobileTopBar onSearch={openSearch} /> : <PageBar />}
          <main
            ref={mainRef}
            key={location.pathname.split("/")[1]}
            className={clsx(
              "mx-auto w-full max-w-[1600px] flex-1 animate-fade-in",
              // Phone: 16px gutters (or the notch inset in landscape) and room
              // for the tab bar + FAB.
              isMobile ? "px-[max(16px,env(safe-area-inset-left))] pb-[calc(var(--tabbar-h,0px)+96px)] pt-3" : "px-5 pb-10 pt-5 xl:px-6",
            )}
          >
            <Outlet />
          </main>
        </div>
      </div>

      {isMobile && !meta.hideTabBar && <BottomTabBar />}
      {isMobile && <MobileFab />}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

// ─── Title bar (tablet + desktop) ────────────────────────────────────────────

/** Full-width app bar: workspace on the left, search in the middle, global
 *  actions and the account menu on the right. */
function TitleBar({ onSearch }: { onSearch: () => void }) {
  const can = useCan();
  const navigate = useNavigate();
  return (
    <header className="chrome sticky top-0 z-40 flex h-12 shrink-0 items-center gap-3 border-b border-ink-200 bg-chrome pl-2 pr-3">
      <div className="flex min-w-0 flex-1 items-center">
        <OrgSwitcher collapsed={false} />
      </div>

      <button
        onClick={onSearch}
        className="flex h-8 w-full max-w-[468px] shrink items-center gap-2 rounded-md border border-ink-200 bg-surface px-3 text-[14px] text-ink-500 transition-colors hover:border-ink-300 hover:text-ink-700"
        title="Search (Ctrl K)"
        aria-label="Search"
      >
        <IconSearch size={16} />
        <span className="truncate">Search</span>
        <span className="kbd ml-auto max-lg:hidden">Ctrl K</span>
      </button>

      <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
        <BranchPicker />
        <ThemeToggle />
        <Notifications />
        {(can("leads.create") || can("bookings.create") || can("customers.create")) && (
          <Menu
            align="right"
            trigger={() => (
              <button className="tap-target ml-1 flex h-8 items-center gap-1.5 rounded-md bg-brand-600 pl-2.5 pr-3 text-[14px] font-semibold text-white transition-colors hover:bg-brand-700">
                <IconPlus size={16} stroke={2.25} />
                <span className="hidden lg:inline">New</span>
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
        <UserMenu />
      </div>
    </header>
  );
}

/** Slim bar above the page: breadcrumbs on desktop, back + title on tablets. */
function PageBar() {
  const { isDesktop } = useDevice();
  const crumbs = useCrumbs();
  const { title, back, backLabel } = useRouteMeta();
  const goBack = useGoBack();
  return (
    <div className="chrome sticky top-12 z-20 flex h-11 shrink-0 items-center gap-1.5 border-b border-ink-200 bg-canvas px-5 xl:px-6">
      {isDesktop ? (
        <Breadcrumbs items={crumbs} />
      ) : (
        <>
          {back && (
            <button onClick={() => goBack(back)} className={clsx(iconBtn, "-ml-2 shrink-0")} aria-label={`Back to ${backLabel}`}>
              <IconChevronLeft size={20} />
            </button>
          )}
          <p className="truncate text-[15px] font-semibold text-ink-900">{title}</p>
        </>
      )}
    </div>
  );
}

// ─── App rail / navigation pane ──────────────────────────────────────────────

/** `rail`: 68px column of stacked icon + label (the Teams app bar).
 *  Otherwise a 240px pane with grouped, labelled rows. */
function Sidebar({ collapsed, rail, onToggle }: { collapsed: boolean; rail?: boolean; onToggle?: () => void }) {
  const can = useCan();
  const counts = useNavCounts();

  return (
    <div className="chrome flex h-full flex-col border-r border-ink-200 bg-chrome">
      <nav aria-label="Primary" className={clsx("flex-1 overflow-y-auto [scrollbar-width:none]", rail ? "py-1" : "space-y-3 px-2 py-3")}>
        {NAV.map((g) => {
          const items = g.items.filter((i) => can(i.perm));
          if (!items.length) return null;
          return (
            <div key={g.group || "main"}>
              {g.group && !collapsed && <p className="mb-1 px-3 text-[12px] font-semibold text-ink-500">{g.group}</p>}
              <ul className={rail ? undefined : "space-y-0.5"}>
                {items.map((item) => {
                  const { to, label, short } = item;
                  return (
                  <li key={to}>
                    <NavLink
                      to={to}
                      className={({ isActive }) =>
                        clsx(
                          "group relative flex items-center transition-colors",
                          "before:absolute before:left-0 before:w-[3px] before:rounded-r-full before:transition-colors",
                          rail
                            ? "h-[56px] flex-col justify-center gap-0.5 px-0.5 text-[10px] leading-tight before:inset-y-3 max-xl:h-[60px]"
                            : "h-9 gap-3 rounded-md px-3 text-[14px] before:inset-y-2 max-xl:h-11",
                          isActive
                            ? clsx("font-semibold text-brand-700 before:bg-brand-600", !rail && "bg-surface text-ink-900 shadow-card")
                            : clsx("text-ink-600 hover:text-ink-900", !rail && "hover:bg-ink-200/60"),
                        )
                      }
                    >
                      {({ isActive }) => {
                        const { Icon, stroke } = navIcon(item, isActive);
                        return (
                        <>
                          <Icon size={rail ? 22 : 18} stroke={stroke} className={clsx("nav-icon", isActive ? "is-active text-brand-600 dark:text-brand-700" : "text-ink-500 group-hover:-translate-y-px group-hover:text-brand-600")} />
                          {rail ? <span className="w-full truncate text-center">{railLabel({ label, short })}</span> : <span className="flex-1 truncate">{label}</span>}
                          {!!counts[to] &&
                            (rail ? (
                              <span className="absolute right-3 top-2 h-2 w-2 rounded-full bg-rose-600 ring-2 ring-chrome" />
                            ) : (
                              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">{counts[to]}</span>
                            ))}
                        </>
                        );
                      }}
                    </NavLink>
                  </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {onToggle && (
        <div className={clsx("shrink-0 border-t border-ink-200", rail ? "py-1" : "p-2")}>
          <button
            onClick={onToggle}
            className={clsx(
              "tap-target flex w-full items-center text-ink-600 transition-colors hover:text-ink-900",
              rail ? "h-11 justify-center" : "h-9 gap-3 rounded-md px-3 text-[14px] hover:bg-ink-200/60",
            )}
            title={rail ? "Expand navigation" : "Collapse navigation (Ctrl \\)"}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {collapsed ? <IconLayoutSidebarLeftExpand size={20} stroke={1.6} /> : <IconLayoutSidebarLeftCollapse size={18} stroke={1.6} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { data: me } = useMe();
  const { membership } = useOrg();
  const { theme, setTheme } = useWorkspace();
  const logout = useLogout();
  const name = me?.user.name ?? "?";
  return (
    <Menu
      align="right"
      className="w-[260px]"
      title="Account"
      trigger={(open) => (
        <button className={clsx("tap-target ml-1 flex shrink-0 rounded-full transition", open ? "ring-2 ring-brand-300" : "hover:ring-2 hover:ring-ink-300")} aria-label="Account">
          <Avatar name={name} size="sm" />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-3 px-2.5 py-2">
            <Avatar name={name} size="md" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-ink-900">{name}</p>
              <p className="truncate text-xs text-ink-500">{me?.user.email}</p>
              <p className="truncate text-xs text-ink-500">{ROLE_LABEL[membership.role as Role]}</p>
            </div>
          </div>
          <MenuSeparator />
          <MenuLabel>Appearance</MenuLabel>
          <div className="mx-1 mb-1 grid grid-cols-3 gap-1">
            {([["light", IconSun, "Light"], ["dark", IconMoon, "Dark"], ["system", IconDeviceDesktop, "Auto"]] as const).map(([v, Icon, l]) => (
              <button key={v} onClick={() => setTheme(v)} className={clsx("flex h-8 items-center justify-center gap-1 rounded-md border text-[12.5px] transition-colors", theme === v ? "border-brand-300 bg-brand-50 font-semibold text-brand-700" : "border-ink-200 text-ink-600 hover:bg-ink-50")}>
                <Icon size={14} />
                {l}
              </button>
            ))}
          </div>
          <MenuLabel>Interface style</MenuLabel>
          <InterfaceStylePicker compact className="mx-1 mb-1" />
          <MenuSeparator />
          <MenuItem icon={<IconLogout size={16} />} onClick={() => (close(), logout())}>
            Sign out
          </MenuItem>
        </>
      )}
    </Menu>
  );
}
