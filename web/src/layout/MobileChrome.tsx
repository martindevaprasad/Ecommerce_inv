/**
 * Phone chrome (<768px): compact top bar, bottom tab bar, "More" sheet and
 * the floating create button.
 */
import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import clsx from "clsx";
import {
  IconCalendarPlus,
  IconChevronLeft,
  IconDeviceDesktop,
  IconDots,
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
import { ActionSheet, Avatar, BottomSheet, ListGroup, ListIcon, ListItem, type SheetAction } from "@/components/ui";
import { NAV, navIcon, type NavItem } from "./nav";
import { InterfaceStylePicker } from "./InterfaceStyle";
import { BranchPicker, iconBtn, Notifications, OrgSwitcher, useGoBack, useLogout, useNavCounts, useRouteMeta, useScrolled } from "./chrome";

/** Tab bar order of preference; the first four the member can see win. */
const TAB_PREFERENCE = ["/dashboard", "/leads", "/bookings", "/calendar", "/tasks", "/customers", "/galleries", "/finance"];

function useTabs() {
  const can = useCan();
  const all = NAV.flatMap((g) => g.items).filter((i) => can(i.perm));
  const tabs = TAB_PREFERENCE.map((to) => all.find((i) => i.to === to)).filter((i): i is NavItem => !!i).slice(0, 4);
  const more = all.filter((i) => !tabs.includes(i));
  return { tabs, more };
}

// ─── Top bar ────────────────────────────────────────────────────────────────

export function MobileTopBar({ onSearch }: { onSearch: () => void }) {
  const { title, back, backLabel } = useRouteMeta();
  const goBack = useGoBack();
  // Root pages show their own large title in the page header; the compact
  // title fades in once that has scrolled away (iOS large-title pattern).
  const scrolled = useScrolled(44);
  const showTitle = !!back || scrolled;

  return (
    <header
      className={clsx(
        "chrome sticky top-0 z-header border-b px-safe pt-safe classic:transition-[background-color,border-color] classic:duration-200 teams:border-ink-200 teams:bg-chrome",
        scrolled ? "classic:glass-blur classic:!rounded-none classic:!border-x-0 classic:!border-t-0 classic:border-b-ink-200/60 classic:dark:border-b-white/[0.06]" : "classic:border-transparent",
      )}
    >
      <div className="relative flex classic:h-14 items-center classic:gap-2 classic:px-3 teams:h-12 teams:gap-1 teams:px-2">
        {back ? (
          <button onClick={() => goBack(back)} className="tap-target -ml-1 flex h-10 max-w-[34%] shrink-0 items-center gap-0.5 pl-1 pr-2 classic:rounded-full classic:text-[16px] classic:text-brand-600 classic:active:opacity-60 teams:rounded-md teams:text-[15px] teams:font-semibold teams:text-brand-700 teams:active:bg-ink-200" aria-label={`Back to ${backLabel}`}>
            <IconChevronLeft size={26} stroke={2} className="shrink-0 teams:h-[22px] teams:w-[22px]" />
            <span className="truncate">{backLabel}</span>
          </button>
        ) : (
          <OrgSwitcher collapsed />
        )}
        <div
          aria-hidden={!showTitle}
          className={clsx(
            "pointer-events-none truncate text-center font-sans text-[16px] font-semibold tracking-normal text-ink-900 transition-opacity duration-200",
            // With a back button the title takes the space between it and the icons, so the two
            // can never overlap; root pages centre it on the screen.
            back ? "min-w-0 flex-1" : "absolute left-1/2 max-w-[44%] -translate-x-1/2",
            showTitle ? "opacity-100" : "opacity-0",
          )}
        >
          {title}
        </div>
        <div className={clsx("flex shrink-0 items-center classic:gap-2 teams:gap-0.5", !back && "ml-auto")}>
          {!back && <BranchPicker />}
          <button onClick={onSearch} className={iconBtn} aria-label="Search">
            <IconSearch size={18} />
          </button>
          <Notifications />
        </div>
      </div>
    </header>
  );
}

// ─── Bottom tab bar ─────────────────────────────────────────────────────────

export function BottomTabBar() {
  const { tabs, more } = useTabs();
  const counts = useNavCounts();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = more.some((i) => pathname.startsWith(i.to));
  const moreCount = more.reduce((n, i) => n + (counts[i.to] ?? 0), 0);

  // Lets toasts, the FAB and sticky bars sit above the tab bar.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--tabbar-h", "calc(58px + env(safe-area-inset-bottom))");
    return () => void root.style.removeProperty("--tabbar-h");
  }, []);
  useEffect(() => setMoreOpen(false), [pathname]);

  const cell = (active: boolean) =>
    clsx("chrome group relative flex h-full w-full flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors teams:active:opacity-70", active ? "font-semibold classic:text-brand-700 teams:text-brand-700" : "classic:text-ink-500 teams:text-ink-600");
  // Material active indicator: tinted pill behind a solid icon. The ripple lives on the pill.
  const pill = (active: boolean) => clsx("relative flex h-7 w-14 items-center justify-center rounded-full transition-colors", active ? "classic:text-brand-700 teams:text-brand-600 teams:dark:text-brand-700" : "classic:group-active:bg-ink-900/[0.06]");
  const indicator = (active: boolean) => active && <span aria-hidden className="absolute inset-0 nav-indicator animate-indicator-in teams:hidden" />;
  const badge = (n: number) =>
    !!n && <span className="absolute left-1/2 top-1 ml-2 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-bold text-white ring-2 ring-surface">{n > 9 ? "9+" : n}</span>;

  return (
    <>
      <nav aria-label="Primary" className="classic:glass-blur fixed inset-x-0 bottom-0 z-nav classic:!rounded-none classic:!border-x-0 classic:!border-b-0 classic:border-t-ink-200/70 pb-safe px-safe classic:dark:border-t-white/[0.06] teams:border-t teams:border-ink-200 teams:bg-surface">
        <ul className="grid h-[58px]" style={{ gridTemplateColumns: `repeat(${tabs.length + (more.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {tabs.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} className={({ isActive }) => cell(isActive)}>
                {({ isActive }) => {
                  const { Icon, stroke } = navIcon(item, isActive);
                  return (
                  <>
                    <span data-ripple className={pill(isActive)}>
                      {indicator(isActive)}
                      <Icon size={22} stroke={stroke} className={clsx("nav-icon relative", isActive && "is-active")} />
                    </span>
                    <span className="max-w-full truncate px-0.5">{item.label}</span>
                    {badge(counts[item.to] ?? 0)}
                  </>
                  );
                }}
              </NavLink>
            </li>
          ))}
          {!!more.length && (
            <li>
              <button onClick={() => setMoreOpen(true)} className={cell(moreActive || moreOpen)} aria-haspopup="dialog" aria-expanded={moreOpen} aria-current={moreActive ? "page" : undefined}>
                <span data-ripple className={pill(moreActive)}>
                  {indicator(moreActive)}
                  <IconDots size={22} stroke={moreActive ? 2.1 : 1.7} className="relative" />
                </span>
                More
                {badge(moreCount)}
              </button>
            </li>
          )}
        </ul>
      </nav>
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} items={more} counts={counts} />
    </>
  );
}

// ─── More sheet ─────────────────────────────────────────────────────────────

function MoreSheet({ open, onClose, items, counts }: { open: boolean; onClose: () => void; items: NavItem[]; counts: Record<string, number> }) {
  const { data: me } = useMe();
  const { organization, membership } = useOrg();
  const { theme, setTheme } = useWorkspace();
  const { pathname } = useLocation();
  const logout = useLogout();
  const name = me?.user.name ?? "?";

  return (
    <BottomSheet open={open} onClose={onClose} ariaLabel="More" expandable bodyClassName="space-y-5 px-4 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-1">
      <div className="flex items-center gap-3 px-1">
        <Avatar name={name} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold text-ink-900">{name}</p>
          <p className="truncate text-[13px] text-ink-500">
            {ROLE_LABEL[membership.role as Role]} · {organization.name}
          </p>
        </div>
      </div>

      {!!items.length && (
        <ListGroup>
          {items.map(({ to, label, icon: Icon }) => {
            const active = pathname.startsWith(to);
            return (
              <ListItem
                key={to}
                to={to}
                ariaCurrent={active}
                active={active}
                leading={<ListIcon className={active ? "bg-brand-50 text-brand-600" : undefined}><Icon /></ListIcon>}
                title={label}
                trailing={counts[to] ? <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[12px] font-semibold text-white">{counts[to]}</span> : undefined}
              />
            );
          })}
        </ListGroup>
      )}

      <ListGroup header="Appearance">
        <div className="p-2">
          <div className="grid grid-cols-3 classic:gap-1 classic:rounded-full classic:bg-ink-100 classic:p-1 teams:gap-1.5" role="radiogroup" aria-label="Theme">
            {([["light", IconSun, "Light"], ["dark", IconMoon, "Dark"], ["system", IconDeviceDesktop, "Auto"]] as const).map(([v, Icon, l]) => (
              <button key={v} role="radio" aria-checked={theme === v} onClick={() => setTheme(v)} className={clsx("flex h-10 items-center justify-center gap-1.5 classic:rounded-full text-[14px] classic:font-medium classic:transition teams:rounded-md teams:border teams:transition-colors", theme === v ? "classic:bg-surface classic:text-ink-900 classic:shadow-sm teams:border-brand-300 teams:bg-brand-50 teams:font-semibold teams:text-brand-700" : "classic:text-ink-500 teams:border-ink-200 teams:text-ink-600")}>
                <Icon size={16} />
                {l}
              </button>
            ))}
          </div>
        </div>
      </ListGroup>

      <ListGroup header="Interface style">
        <div className="p-2">
          <InterfaceStylePicker compact />
        </div>
      </ListGroup>

      <ListGroup>
        <ListItem onClick={() => (onClose(), logout())} leading={<IconLogout size={20} />} title="Sign out" danger />
      </ListGroup>
      <p className="truncate text-center text-[12px] text-ink-400">{me?.user.email}</p>
    </BottomSheet>
  );
}

// ─── Floating action button ─────────────────────────────────────────────────

/** Default primary action per section (pages can override via usePageMeta). */
const SECTION_CREATE: Record<string, { label: string; to: string; perm: "leads.create" | "customers.create" | "bookings.create" }> = {
  leads: { label: "New enquiry", to: "/leads?new=1", perm: "leads.create" },
  customers: { label: "New customer", to: "/customers?new=1", perm: "customers.create" },
  bookings: { label: "New booking", to: "/bookings/new", perm: "bookings.create" },
};

export function MobileFab() {
  const can = useCan();
  const navigate = useNavigate();
  const { section, sub, meta } = useRouteMeta();
  const [sheet, setSheet] = useState(false);

  const createActions = ([
    can("leads.create") && { label: "Enquiry", icon: <IconTargetArrow size={20} />, onClick: () => navigate("/leads?new=1") },
    can("bookings.create") && { label: "Booking", icon: <IconCalendarPlus size={20} />, onClick: () => navigate("/bookings/new") },
    can("customers.create") && { label: "Customer", icon: <IconUserPlus size={20} />, onClick: () => navigate("/customers?new=1") },
  ] as (SheetAction | false)[]).filter((a): a is SheetAction => !!a);

  let action: { label: string; onClick: () => void } | null = null;
  if (meta.fab !== undefined) action = meta.fab;
  else if (!sub && SECTION_CREATE[section] && can(SECTION_CREATE[section].perm)) action = { label: SECTION_CREATE[section].label, onClick: () => navigate(SECTION_CREATE[section].to) };
  else if (!sub && (section === "dashboard" || section === "calendar") && createActions.length) action = { label: "Create", onClick: () => setSheet(true) };

  return (
    <>
      {action && (
        <button
          data-ripple
          onClick={action.onClick}
          aria-label={action.label}
          className="chrome fixed bottom-[calc(var(--tabbar-h,0px)+16px)] right-[max(16px,env(safe-area-inset-right))] z-fab flex h-14 w-14 animate-slide-up items-center justify-center classic:rounded-[20px] classic:bg-ink-900 classic:text-ink-50 classic:shadow-[0_12px_28px_-10px_rgb(var(--ink-900)/0.7)] transition classic:active:scale-95 teams:rounded-full teams:bg-brand-600 teams:text-white teams:shadow-pop teams:active:bg-brand-700"
        >
          <IconPlus size={26} stroke={2.2} />
        </button>
      )}
      <ActionSheet open={sheet} onClose={() => setSheet(false)} title="Create new" actions={createActions} />
    </>
  );
}
