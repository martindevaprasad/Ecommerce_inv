import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Permission } from "@shared/permissions";
import { api, ApiError } from "./api";
import { useWorkspace } from "./store";
import { applyBrand } from "./theme";

export interface Me {
  user: { id: string; name: string; email: string };
  memberships: {
    id: string;
    role: string;
    title: string | null;
    permissions: Permission[];
    organization: { id: string; name: string; slug: string; brandColor: string; businessType: string; currency: string };
  }[];
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  city: string;
  state: string | null;
  address: string | null;
  phone: string | null;
  isPrimary: boolean;
}

export interface CurrentOrg {
  organization: { id: string; name: string; slug: string; businessType: string; email: string | null; phone: string | null; currency: string; timezone: string; brandColor: string; plan: string; onboarding: string; country: string };
  branches: Branch[];
  membership: { id: string; role: string; permissions: Permission[]; branchIds: string[] | null; assignmentScoped: boolean };
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<Me>("/auth/me"),
    retry: (n, e) => !(e instanceof ApiError && e.status === 401) && n < 2,
    staleTime: 5 * 60_000,
  });
}

const OrgContext = createContext<CurrentOrg | null>(null);

/** Loads the active organization and keeps the persisted orgId valid. */
export function OrgProvider({ me, children, fallback }: { me: Me; children: ReactNode; fallback: ReactNode }) {
  const { orgId, setOrg } = useWorkspace();
  const valid = me.memberships.some((m) => m.organization.id === orgId);

  useEffect(() => {
    if (!valid) setOrg(me.memberships[0]?.organization.id ?? null);
  }, [valid, me, setOrg]);

  const q = useQuery({
    queryKey: ["org", orgId],
    queryFn: () => api.get<{ data: CurrentOrg }>("/organizations/current").then((r) => r.data),
    enabled: valid,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (q.data) applyBrand(q.data.organization.brandColor);
  }, [q.data]);

  if (!q.data) return <>{fallback}</>;
  return <OrgContext.Provider value={q.data}>{children}</OrgContext.Provider>;
}

export function useOrg() {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error("useOrg outside OrgProvider");
  return ctx;
}

export function useCan() {
  const { membership } = useOrg();
  return (p: Permission) => membership.permissions.includes(p);
}

/** Clears every cached query when switching organizations so no data leaks across tenants in the UI. */
export function useSwitchOrg() {
  const qc = useQueryClient();
  const setOrg = useWorkspace((s) => s.setOrg);
  return (id: string) => {
    setOrg(id);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
  };
}
