import {
  IconCalendarMonth,
  IconCalendarEvent,
  IconChecklist,
  IconFileText,
  IconTableImport,
  IconLayoutDashboard,
  IconPackage,
  IconPhoto,
  IconReceipt2,
  IconSettings,
  IconTargetArrow,
  IconUsers,
  IconUsersGroup,
  type Icon,
} from "@tabler/icons-react";
import type { Permission } from "@shared/permissions";

export interface NavItem {
  to: string;
  label: string;
  /** One short word for the tablet navigation rail, where labels sit under the icon. */
  short?: string;
  icon: Icon;
  perm: Permission;
}

/** Label for the narrow navigation rail: the short form, else the first word. */
export const railLabel = (i: { label: string; short?: string }) => i.short ?? i.label.split(" ")[0];

export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "", items: [{ to: "/dashboard", label: "Dashboard", short: "Home", icon: IconLayoutDashboard, perm: "dashboard.view" }] },
  {
    group: "Sales",
    items: [
      { to: "/leads", label: "Leads", icon: IconTargetArrow, perm: "leads.read" },
      { to: "/quotations", label: "Quotations", short: "Quotes", icon: IconFileText, perm: "quotations.read" },
      { to: "/customers", label: "Customers", short: "Clients", icon: IconUsers, perm: "customers.read" },
    ],
  },
  {
    group: "Operations",
    items: [
      { to: "/bookings", label: "Bookings", icon: IconCalendarEvent, perm: "bookings.read" },
      { to: "/calendar", label: "Calendar", icon: IconCalendarMonth, perm: "bookings.read" },
      { to: "/galleries", label: "Galleries", icon: IconPhoto, perm: "media.read" },
      { to: "/tasks", label: "Tasks", icon: IconChecklist, perm: "tasks.read" },
    ],
  },
  {
    group: "Business",
    items: [
      { to: "/finance", label: "Finance", icon: IconReceipt2, perm: "finance.read" },
      { to: "/catalog", label: "Packages", icon: IconPackage, perm: "catalog.read" },
    ],
  },
  {
    group: "Workspace",
    items: [
      { to: "/team", label: "Team & branches", icon: IconUsersGroup, perm: "branches.read" },
      { to: "/import", label: "Import data", icon: IconTableImport, perm: "data.import" },
      { to: "/settings", label: "Settings", icon: IconSettings, perm: "organization.settings.manage" },
    ],
  },
];
