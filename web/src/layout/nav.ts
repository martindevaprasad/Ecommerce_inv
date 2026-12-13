import {
  IconCalendarMonth,
  IconCalendarMonthFilled,
  IconChecklist,
  IconFileText,
  IconFileTextFilled,
  IconLayoutDashboard,
  IconLayoutDashboardFilled,
  IconPhoto,
  IconPhotoFilled,
  IconReceipt,
  IconReceiptFilled,
  IconSettings,
  IconSettingsFilled,
  IconTargetArrow,
  IconUsers,
  IconUsersGroup,
} from "@tabler/icons-react";
import type { ComponentType } from "react";
import type { Permission } from "@shared/permissions";
import { IconCamera, IconCameraBag, IconCameraBagFilled, IconCameraFilled, IconMemoryCard, IconMemoryCardFilled } from "@/components/studio-icons";

/** Any icon that takes Tabler-style props: Tabler icons and the studio set. */
export type Icon = ComponentType<{ size?: number | string; stroke?: number | string; className?: string }>;

export interface NavItem {
  to: string;
  label: string;
  /** One short word for the tablet navigation rail, where labels sit under the icon. */
  short?: string;
  icon: Icon;
  /** Solid version shown while the item is selected (Material style). Items
   *  without one keep the outline icon, drawn with a heavier stroke. */
  activeIcon?: Icon;
  perm: Permission;
}

/** Label for the narrow navigation rail: the short form, else the first word. */
export const railLabel = (i: { label: string; short?: string }) => i.short ?? i.label.split(" ")[0];

/** Icon for a nav item in its current state, plus the stroke to draw it with. */
export const navIcon = (i: { icon: Icon; activeIcon?: Icon }, active: boolean) => ({
  Icon: active && i.activeIcon ? i.activeIcon : i.icon,
  stroke: active ? 2.1 : 1.7,
});

export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "", items: [{ to: "/dashboard", label: "Dashboard", short: "Home", icon: IconLayoutDashboard, activeIcon: IconLayoutDashboardFilled, perm: "dashboard.view" }] },
  {
    group: "Sales",
    items: [
      { to: "/leads", label: "Leads", icon: IconTargetArrow, perm: "leads.read" },
      { to: "/quotations", label: "Quotations", short: "Quotes", icon: IconFileText, activeIcon: IconFileTextFilled, perm: "quotations.read" },
      { to: "/customers", label: "Customers", short: "Clients", icon: IconUsers, perm: "customers.read" },
    ],
  },
  {
    group: "Operations",
    items: [
      { to: "/bookings", label: "Bookings", icon: IconCamera, activeIcon: IconCameraFilled, perm: "bookings.read" },
      { to: "/calendar", label: "Calendar", icon: IconCalendarMonth, activeIcon: IconCalendarMonthFilled, perm: "bookings.read" },
      { to: "/galleries", label: "Galleries", icon: IconPhoto, activeIcon: IconPhotoFilled, perm: "media.read" },
      { to: "/tasks", label: "Tasks", icon: IconChecklist, perm: "tasks.read" },
    ],
  },
  {
    group: "Business",
    items: [
      { to: "/finance", label: "Finance", icon: IconReceipt, activeIcon: IconReceiptFilled, perm: "finance.read" },
      { to: "/catalog", label: "Packages", icon: IconCameraBag, activeIcon: IconCameraBagFilled, perm: "catalog.read" },
    ],
  },
  {
    group: "Workspace",
    items: [
      { to: "/team", label: "Team & branches", icon: IconUsersGroup, perm: "branches.read" },
      { to: "/import", label: "Import data", icon: IconMemoryCard, activeIcon: IconMemoryCardFilled, perm: "data.import" },
      { to: "/settings", label: "Settings", icon: IconSettings, activeIcon: IconSettingsFilled, perm: "organization.settings.manage" },
    ],
  },
];
