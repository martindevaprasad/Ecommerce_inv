/**
 * Chrome pieces shared by the desktop, tablet and phone layouts.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  IconAperture,
  IconBell,
  IconBellOff,
  IconBuildingStore,
  IconCheck,
  IconChevronDown,
  IconMapPin,
  IconMoon,
  IconPlus,
  IconSelector,
  IconSun,
} from "@tabler/icons-react";
import { ROLE_LABEL, type Role } from "@shared/permissions";
import { api } from "@/lib/api";
import { usePageCrumb, usePageMetaStore } from "@/lib/hooks";
import { useMe, useOrg, useSwitchOrg } from "@/lib/session";
import { useWorkspace } from "@/lib/store";
import { ago } from "@/lib/format";
import { Menu, MenuItem, MenuLabel, MenuSeparator, Tooltip, TONE_DOT, type Tone } from "@/components/ui";
import { NAV } from "./nav";

interface Notification {
  id: string;
  tone: Tone;
  title: string;
  body: string;
  href: string;
  at: string;
}

export const useNotifications = () =>
  useQuery({ queryKey: ["notifications"], queryFn: () => api.get<{ data: Notification[] }>("/notifications").then((r) => r.data), refetchInterval: 60_000, retry: false });

/** Badge counts per nav destination. */
export function useNavCounts(): Record<string, number> {
  const notes = useNotifications();
  return {
    "/tasks": notes.data?.filter((n) => n.id.startsWith("t-")).length ?? 0,
    "/leads": notes.data?.filter((n) => n.id.startsWith("l-")).length ?? 0,
  };
}

export function useLogout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return async () => {
    await api.post("/auth/logout");
    qc.clear();
    navigate("/login");
  };
}

// ─── Route-derived page meta ────────────────────────────────────────────────

export const SECTION_LABEL: Record<string, string> = Object.fromEntries(NAV.flatMap((g) => g.items).map((i) => [i.to.slice(1), i.label]));

export function useCrumbs() {
  const { pathname } = useLocation();
  const detail = usePageCrumb((s) => s.label);
  const [section, sub] = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; to?: string }[] = [{ label: SECTION_LABEL[section] ?? "Home", to: sub ? `/${section}` : undefined }];
  if (sub) crumbs.push({ label: sub === "new" ? "New" : detail ?? "…" });
  return crumbs;
}

/** Title + back target for the current page: page-declared meta wins, the
 *  route fills in the rest (detail pages go back to their list). */
export function useRouteMeta() {
  const { pathname } = useLocation();
  const detail = usePageCrumb((s) => s.label);
  const meta = usePageMetaStore((s) => s.meta);
  const [section = "", sub] = pathname.split("/").filter(Boolean);
  const sectionLabel = SECTION_LABEL[section] ?? "Home";
  const title = meta.title ?? (sub ? (sub === "new" ? `New ${sectionLabel.replace(/s$/, "").toLowerCase()}` : detail ?? "") : sectionLabel);
  const back = meta.back !== undefined ? meta.back : sub ? `/${section}` : null;
  return { section, sub, title, back, backLabel: sub ? sectionLabel : "Back", meta };
}

/** Back: pop history when we came from inside the app (keeps scroll
 *  position), otherwise go to the parent route. */
export function useGoBack() {
  const navigate = useNavigate();
  const location = useLocation();
  return (fallback: string) => (location.key !== "default" ? navigate(-1) : navigate(fallback));
}

// ─── Org switcher ───────────────────────────────────────────────────────────

export function OrgSwitcher({ collapsed }: { collapsed: boolean }) {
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
      title="Workspaces"
      trigger={(open) =>
        collapsed ? (
          <button aria-label={`Workspace: ${organization.name}`}>{logo}</button>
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

// ─── Top-bar controls ───────────────────────────────────────────────────────

export const iconBtn = "glass tap-target flex h-10 w-10 items-center justify-center rounded-full text-ink-600 shadow-card transition hover:text-ink-900 active:scale-95";

export function BranchPicker() {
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
      title="Branch scope"
      trigger={(open) => (
        <button aria-label="Branch scope" className={clsx("glass tap-target flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium shadow-card transition max-md:px-3", open ? "text-ink-900" : "text-ink-700 hover:text-ink-900")}>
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

export function Notifications() {
  const q = useNotifications();
  const navigate = useNavigate();
  const items = q.data ?? [];
  return (
    <Menu
      align="right"
      className="w-[370px] p-0"
      title="Inbox"
      trigger={() => (
        <Tooltip label="Notifications">
          <button className={clsx(iconBtn, "relative")} aria-label={items.length ? `Notifications, ${items.length} new` : "Notifications"}>
            <IconBell size={18} />
            {!!items.length && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink-900 px-1 text-[9.5px] font-bold text-ink-50 ring-2 ring-canvas">{items.length > 9 ? "9+" : items.length}</span>}
          </button>
        </Tooltip>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between px-4 pb-2 pt-4 max-md:hidden">
            <p className="font-display text-[16px] font-medium text-ink-900">Inbox</p>
            <span className="pill h-6 px-2.5 text-[11px]">{items.length} new</span>
          </div>
          {!items.length ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-[13px] text-ink-500">
              <IconBellOff size={22} className="text-ink-300" />
              You're all caught up.
            </div>
          ) : (
            <ul className="max-h-[420px] space-y-0.5 overflow-y-auto px-1.5 pb-1.5 scrollbar-thin max-md:max-h-none max-md:px-0">
              {items.map((n) => (
                <li key={n.id}>
                  <button onClick={() => (close(), navigate(n.href))} className="flex w-full gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-ink-100/70 active:bg-ink-100 max-md:py-3">
                    <span className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", TONE_DOT[n.tone] ?? "bg-ink-400")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-semibold text-ink-900 max-md:text-[15px]">{n.title}</span>
                        <span className="shrink-0 text-[11px] text-ink-400">{ago(n.at)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[12.5px] text-ink-500 max-md:text-[13.5px]">{n.body}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-ink-100 p-2">
            <button onClick={() => (close(), navigate("/tasks"))} className="flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-medium text-ink-600 hover:bg-ink-100 active:bg-ink-100 max-md:min-h-[48px] max-md:text-[15px]">
              <IconCheck size={14} /> Open task inbox
            </button>
          </div>
        </div>
      )}
    </Menu>
  );
}

export function ThemeToggle() {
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

export function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}
