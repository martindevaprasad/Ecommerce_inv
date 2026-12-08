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
  icon: Icon;
  perm: Permission;
}

export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "", items: [{ to: "/dashboard", label: "Dashboard", icon: IconLayoutDashboard, perm: "dashboard.view" }] },
  {
    group: "Sales",
    items: [
      { to: "/leads", label: "Leads", icon: IconTargetArrow, perm: "leads.read" },
      { to: "/quotations", label: "Quotations", icon: IconFileText, perm: "quotations.read" },
      { to: "/customers", label: "Customers", icon: IconUsers, perm: "customers.read" },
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
