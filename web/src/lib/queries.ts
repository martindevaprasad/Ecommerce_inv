import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import type { Member, Package, Service } from "./types";

// Reference data used across many screens — cached longer than lists.

export const useMembers = () =>
  useQuery({ queryKey: ["members"], queryFn: () => api.get<{ data: Member[] }>("/members").then((r) => r.data), staleTime: 5 * 60_000 });

export const usePackages = () =>
  useQuery({ queryKey: ["packages"], queryFn: () => api.get<{ data: Package[] }>("/packages").then((r) => r.data), staleTime: 5 * 60_000 });

export const useServices = () =>
  useQuery({ queryKey: ["services"], queryFn: () => api.get<{ data: Service[] }>("/services").then((r) => r.data), staleTime: 5 * 60_000 });
