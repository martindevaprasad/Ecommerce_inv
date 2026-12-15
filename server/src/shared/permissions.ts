// Central permission model: roles are presets of `resource.action` strings.
// Never branch on role names elsewhere — check permissions with `can()`.

export const PERMISSIONS = [
  "dashboard.view",
  "customers.read",
  "customers.create",
  "customers.update",
  "customers.delete",
  "leads.read",
  "leads.create",
  "leads.update",
  "leads.assign",
  "leads.convert",
  "leads.delete",
  "quotations.read",
  "quotations.manage",
  "bookings.read",
  "bookings.create",
  "bookings.update",
  "bookings.cancel",
  "bookings.delete",
  "catalog.read",
  "catalog.manage",
  "finance.read",
  "finance.manage",
  "payments.record",
  "payments.refund",
  "media.read",
  "media.upload",
  "media.publish",
  "tasks.read",
  "tasks.manage",
  "meetings.manage",
  "branches.read",
  "branches.manage",
  "users.read",
  "users.invite",
  "users.manage",
  "reports.view",
  "organization.settings.manage",
  "data.import",
  "billing.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = [
  "OWNER",
  "ADMIN",
  "BRANCH_MANAGER",
  "SALES_MANAGER",
  "SALES_EXECUTIVE",
  "PHOTOGRAPHER",
  "EDITOR",
  "ACCOUNTANT",
  "COORDINATOR",
  "FREELANCER",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  BRANCH_MANAGER: "Branch manager",
  SALES_MANAGER: "Sales manager",
  SALES_EXECUTIVE: "Sales executive",
  PHOTOGRAPHER: "Photographer",
  EDITOR: "Photo editor",
  ACCOUNTANT: "Accountant",
  COORDINATOR: "Studio coordinator",
  FREELANCER: "Freelancer",
};

const all = [...PERMISSIONS];
const except = (...p: Permission[]) => all.filter((x) => !p.includes(x));

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  OWNER: all,
  ADMIN: except("billing.manage"),
  BRANCH_MANAGER: except("billing.manage", "organization.settings.manage", "branches.manage", "users.manage", "payments.refund", "catalog.manage"),
  SALES_MANAGER: [
    "dashboard.view", "customers.read", "customers.create", "customers.update",
    "leads.read", "leads.create", "leads.update", "leads.assign", "leads.convert", "leads.delete",
    "quotations.read", "quotations.manage", "meetings.manage",
    "bookings.read", "bookings.create", "bookings.update", "catalog.read",
    "finance.read", "tasks.read", "tasks.manage", "branches.read", "users.read", "reports.view", "data.import",
  ],
  SALES_EXECUTIVE: [
    "dashboard.view", "customers.read", "customers.create", "customers.update",
    "leads.read", "leads.create", "leads.update", "leads.convert",
    "quotations.read", "quotations.manage", "meetings.manage",
    "bookings.read", "bookings.create", "catalog.read", "tasks.read", "tasks.manage", "branches.read",
  ],
  PHOTOGRAPHER: ["dashboard.view", "bookings.read", "media.read", "media.upload", "tasks.read", "tasks.manage", "branches.read"],
  EDITOR: ["dashboard.view", "bookings.read", "media.read", "media.upload", "media.publish", "tasks.read", "tasks.manage", "branches.read"],
  ACCOUNTANT: [
    "dashboard.view", "customers.read", "bookings.read", "catalog.read", "finance.read", "finance.manage",
    "quotations.read", "payments.record", "payments.refund", "tasks.read", "branches.read", "reports.view",
  ],
  COORDINATOR: [
    "dashboard.view", "customers.read", "bookings.read", "bookings.update", "catalog.read", "meetings.manage",
    "media.read", "tasks.read", "tasks.manage", "branches.read", "users.read",
  ],
  FREELANCER: ["bookings.read", "media.read", "media.upload", "tasks.read", "tasks.manage"],
};

// Roles that only see bookings (and their tasks/galleries) they are assigned to.
export const ASSIGNMENT_SCOPED_ROLES: Role[] = ["PHOTOGRAPHER", "EDITOR", "FREELANCER"];

export function permissionsFor(role: string): Permission[] {
  return ROLE_PERMISSIONS[role as Role] ?? [];
}

export function can(role: string, permission: Permission): boolean {
  return permissionsFor(role).includes(permission);
}
