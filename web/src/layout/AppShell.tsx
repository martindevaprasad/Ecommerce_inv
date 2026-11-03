import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  IconAperture,
  IconBell,
  IconBellOff,
  IconBuildingStore,
  IconCalendarPlus,
  IconCheck,
  IconChevronDown,
  IconDeviceDesktop,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLogout,
  IconMapPin,
  IconMenu2,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSelector,
  IconSun,
  IconTargetArrow,
  IconUserPlus,
} from "@tabler/icons-react";
import { ROLE_LABEL, type Role } from "@shared/permissions";
import { api } from "@/lib/api";
import { usePageCrumb } from "@/lib/hooks";
import { useCan, useMe, useOrg, useSwitchOrg } from "@/lib/session";
import { useWorkspace } from "@/lib/store";
import { ago } from "@/lib/format";
import { Avatar, Breadcrumbs, Menu, MenuItem, MenuLabel, MenuSeparator, Tooltip, TONE_DOT, type Tone } from "@/components/ui";
import { NAV } from "./nav";
import { CommandPalette } from "./CommandPalette";

interface Notification {
  id: string;
  tone: Tone;
  title: string;
  body: string;
  href: string;
  at: string;
}

const useNotifications = () =>
  useQuery({ queryKey: ["notifications"], queryFn: () => api.get<{ data: Notification[] }>("/notifications").then((r) => r.data), refetchInterval: 60_000, retry: false });

export function AppShell() {
  const { sidebarCollapsed, toggleSidebar } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMobileOpen(false), [location.pathname]);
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

  return (
    <div className="flex min-h-screen gap-3 lg:p-3">
      {/* Floating glass sidebar */}
      {/* z-40 so the sidebar's menus (account, workspace) open above page content */}
      <aside className={clsx("sticky top-3 z-40 hidden h-[calc(100vh-24px)] shrink-0 transition-[width] duration-200 lg:block", sidebarCollapsed ? "w-[76px]" : "w-[256px]")}>
        <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} onSearch={() => setPaletteOpen(true)} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-zinc-950/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-3 left-3 w-[272px] animate-slide-in-left">
            <Sidebar collapsed={false} onSearch={() => (setMobileOpen(false), setPaletteOpen(true))} solid />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobileOpen(true)} onSearch={() => setPaletteOpen(true)} />
        <main className="mx-auto w-full max-w-[1560px] flex-1 animate-fade-in px-4 pb-10 pt-4 sm:px-6 lg:px-6" key={location.pathname.split("/")[1]}>
          <Outlet />
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────

function Sidebar({ collapsed, onToggle, onSearch, solid }: { collapsed: boolean; onToggle?: () => void; onSearch: () => void; solid?: boolean }) {
  const can = useCan();
  const notes = useNotifications();
  const counts: Record<string, number> = {
    "/tasks": notes.data?.filter((n) => n.id.startsWith("t-")).length ?? 0,
    "/leads": notes.data?.filter((n) => n.id.startsWith("l-")).length ?? 0,
  };

  return (
    <div className={clsx("flex h-full flex-col rounded-[26px] shadow-card", solid ? "border border-ink-200 bg-surface" : "glass")}>
      <div className={clsx("flex h-[68px] items-center", collapsed ? "justify-center px-2" : "px-4")}>
        <OrgSwitcher collapsed={collapsed} />
      </div>

      <div className={clsx("px-3 pb-1", collapsed && "px-2")}>
        <button
          onClick={onSearch}
          className={clsx("flex h-10 w-full items-center gap-2 rounded-full border border-ink-200/80 bg-surface/70 text-[13px] text-ink-400 transition hover:border-ink-300 hover:text-ink-600", collapsed ? "justify-center" : "px-3.5")}
          title="Search (Ctrl K)"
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

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 [scrollbar-width:none]">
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
                      title={collapsed ? label : undefined}
                      className={({ isActive }) =>
                        clsx(
                          "group relative flex h-10 items-center gap-3 rounded-full px-3 text-[13.5px] transition-all",
                          collapsed && "justify-center px-0",
                          isActive
                            ? "bg-surface font-medium text-ink-900 shadow-[0_2px_8px_-2px_rgb(20_18_50/0.12)] dark:bg-white/[0.08]"
                            : "text-ink-500 hover:bg-surface/60 hover:text-ink-900 dark:hover:bg-white/[0.04]",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon size={18} stroke={isActive ? 2 : 1.7} className={isActive ? "text-ink-900" : "text-ink-400 group-hover:text-ink-700"} />
                          {!collapsed && <span className="flex-1">{label}</span>}
                          {!!counts[to] &&
                            (collapsed ? (
                              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-ink-900" />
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

      <div className="space-y-2 p-3">
        {onToggle && (
          <button onClick={onToggle} className={clsx("flex h-9 w-full items-center gap-3 rounded-full px-3 text-[13px] text-ink-400 transition hover:bg-surface/60 hover:text-ink-700", collapsed && "justify-center px-0")} title="Toggle sidebar (Ctrl \)">
            {collapsed ? <IconLayoutSidebarLeftExpand size={18} /> : <IconLayoutSidebarLeftCollapse size={18} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
        <UserCard collapsed={collapsed} />
      </div>
    </div>
  );
}

function OrgSwitcher({ collapsed }: { collapsed: boolean }) {
  const { data: me } = useMe();
  const { organization } = useOrg();
  const switchOrg = useSwitchOrg();
  const navigate = useNavigate();
  const logo = (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-900 text-ink-50 shadow-[0_6px_14px_-6px_rgb(var(--ink-900)/0.6)]">
      <IconAperture size={21} stroke={1.9} />
    </span>
  );
  return (
    <Menu
      className="w-[272px]"
      trigger={(open) =>
        collapsed ? (
          <button>{logo}</button>
        ) : (
          <button className={clsx("flex w-[224px] items-center gap-3 rounded-full p-1 pr-2.5 text-left transition", open ? "bg-surface/80" : "hover:bg-surface/60")}>
            {logo}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-[15px] font-semibold tracking-tight text-ink-900">{organization.name}</span>
              <span className="block truncate text-[11.5px] text-ink-400">{organization.plan.charAt(0) + organization.plan.slice(1).toLowerCase()} workspace</span>
            </span>
            <IconSelector size={15} className="text-ink-400" />
          </button>
        )
      }
    >
      {(close) => (
        <>
          <MenuLabel>Workspaces</MenuLabel>
          {me?.memberships.map((m) => (
            <MenuItem
              key={m.id}
              active={m.organization.id === organization.id}
              icon={<span className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: m.organization.brandColor }}>{m.organization.name[0]}</span>}
              onClick={() => {
                close();
                if (m.organization.id !== organization.id) {
                  switchOrg(m.organization.id);
                  navigate("/dashboard");
                }
              }}
            >
              <span className="block font-medium">{m.organization.name}</span>
              <span className="block text-[11.5px] text-ink-500">{ROLE_LABEL[m.role as Role] ?? m.role}</span>
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem icon={<IconPlus size={16} />} onClick={() => (close(), navigate("/onboarding"))}>
            Create workspace
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

function UserCard({ collapsed }: { collapsed: boolean }) {
  const { data: me } = useMe();
  const { membership } = useOrg();
  const { theme, setTheme } = useWorkspace();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const logout = async () => {
    await api.post("/auth/logout");
    qc.clear();
    navigate("/login");
  };
  const name = me?.user.name ?? "?";
  return (
    <Menu
      className="bottom-full mb-2 w-[244px]"
      trigger={(open) =>
        collapsed ? (
          <button className="mx-auto block"><Avatar name={name} size="md" /></button>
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

// ─── Top bar ─────────────────────────────────────────────────────────────────

const SECTION_LABEL: Record<string, string> = Object.fromEntries(NAV.flatMap((g) => g.items).map((i) => [i.to.slice(1), i.label]));

function useCrumbs() {
  const { pathname } = useLocation();
  const detail = usePageCrumb((s) => s.label);
  const [section, sub] = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; to?: string }[] = [{ label: SECTION_LABEL[section] ?? "Home", to: sub ? `/${section}` : undefined }];
  if (sub) crumbs.push({ label: sub === "new" ? "New" : detail ?? "…" });
  return crumbs;
}

const iconBtn = "glass flex h-10 w-10 items-center justify-center rounded-full text-ink-600 shadow-card transition hover:text-ink-900";

function BranchPicker() {
  const { branches } = useOrg();
  const { branchId, setBranch } = useWorkspace();
  const current = branches.find((b) => b.id === branchId);
  useEffect(() => {
    if (branchId && !current) setBranch(null);
  }, [branchId, current, setBranch]);
  if (branches.length < 2) return null;
  return (
    <Menu
      align="right"
      trigger={(open) => (
        <button className={clsx("glass flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium shadow-card transition", open ? "text-ink-900" : "text-ink-700 hover:text-ink-900")}>
          <IconMapPin size={15} className="text-ink-400" />
          <span className="hidden md:inline">{current?.name ?? "All branches"}</span>
          <span className="md:hidden">{current?.code ?? "All"}</span>
          <IconChevronDown size={14} className="text-ink-400" />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>Branch scope</MenuLabel>
          <MenuItem active={!branchId} icon={<IconBuildingStore size={16} />} onClick={() => (setBranch(null), close())}>
            All branches
          </MenuItem>
          {branches.map((b) => (
            <MenuItem key={b.id} active={branchId === b.id} icon={<span className="text-[9.5px] font-bold">{b.code}</span>} onClick={() => (setBranch(b.id), close())}>
              {b.name}
              <span className="block text-[11.5px] text-ink-500">{b.city}</span>
            </MenuItem>
          ))}
        </>
      )}
    </Menu>
  );
}

function Notifications() {
  const q = useNotifications();
  const navigate = useNavigate();
  const items = q.data ?? [];
  return (
    <Menu
      align="right"
      className="w-[370px] p-0"
      trigger={() => (
        <Tooltip label="Notifications">
          <button className={clsx(iconBtn, "relative")} aria-label="Notifications">
            <IconBell size={18} />
            {!!items.length && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink-900 px-1 text-[9.5px] font-bold text-ink-50 ring-2 ring-canvas">{items.length > 9 ? "9+" : items.length}</span>}
          </button>
        </Tooltip>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between px-4 pb-2 pt-4">
            <p className="font-display text-[16px] font-medium text-ink-900">Inbox</p>
            <span className="pill h-6 px-2.5 text-[11px]">{items.length} new</span>
          </div>
          {!items.length ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-[13px] text-ink-500">
              <IconBellOff size={22} className="text-ink-300" />
              You're all caught up.
            </div>
          ) : (
            <ul className="max-h-[420px] space-y-0.5 overflow-y-auto px-1.5 pb-1.5 scrollbar-thin">
              {items.map((n) => (
                <li key={n.id}>
                  <button onClick={() => (close(), navigate(n.href))} className="flex w-full gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-ink-100/70">
                    <span className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", TONE_DOT[n.tone] ?? "bg-ink-400")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-semibold text-ink-900">{n.title}</span>
                        <span className="shrink-0 text-[11px] text-ink-400">{ago(n.at)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[12.5px] text-ink-500">{n.body}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-ink-100 p-2">
            <button onClick={() => (close(), navigate("/tasks"))} className="flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-medium text-ink-600 hover:bg-ink-100">
              <IconCheck size={14} /> Open task inbox
            </button>
          </div>
        </div>
      )}
    </Menu>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useWorkspace();
  const dark = theme === "dark" || (theme === "system" && document.documentElement.classList.contains("dark"));
  return (
    <Tooltip label={dark ? "Light mode" : "Dark mode"}>
      <button onClick={() => setTheme(dark ? "light" : "dark")} className={clsx(iconBtn, "hidden sm:flex")} aria-label="Toggle theme">
        {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
      </button>
    </Tooltip>
  );
}

function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const can = useCan();
  const navigate = useNavigate();
  const crumbs = useCrumbs();
  // Transparent at the top of the page; becomes a frosted floating bar once
  // content scrolls underneath, so nothing ever shows through it.
  const scrolled = useScrolled();

  return (
    <header
      className={clsx(
        "sticky top-0 z-30 mx-0 flex h-[64px] items-center gap-3 border px-4 transition-[background-color,box-shadow,border-color] duration-200 sm:px-5 lg:top-3 lg:mx-6 lg:rounded-full",
        scrolled ? "glass-blur border-white/60 shadow-raised dark:border-white/[0.08]" : "border-transparent",
      )}
    >
      <button onClick={onMenu} className={clsx(iconBtn, "lg:hidden")} aria-label="Open menu">
        <IconMenu2 size={19} />
      </button>
      <div className="hidden min-w-0 sm:block">
        <Breadcrumbs items={crumbs} />
      </div>
      <button onClick={onSearch} className="glass flex h-10 flex-1 items-center gap-2 rounded-full px-4 text-[13px] text-ink-400 sm:hidden">
        <IconSearch size={15} /> Search
      </button>

      <div className="ml-auto flex items-center gap-2">
        <BranchPicker />
        <ThemeToggle />
        <Notifications />
        {(can("leads.create") || can("bookings.create") || can("customers.create")) && (
          <Menu
            align="right"
            trigger={() => (
              <button className="flex h-10 items-center gap-1.5 rounded-full bg-ink-900 pl-3 pr-4 text-[13px] font-medium text-ink-50 shadow-[0_8px_18px_-8px_rgb(var(--ink-900)/0.6)] transition hover:bg-ink-800">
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
