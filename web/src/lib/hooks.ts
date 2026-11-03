import { useEffect, useState } from "react";
import { create } from "zustand";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { toast, useWorkspace } from "./store";

export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Detail pages publish their record name so the top-bar breadcrumb can show it. */
export const usePageCrumb = create<{ label: string | null; set: (l: string | null) => void }>((set) => ({ label: null, set: (label) => set({ label }) }));
export function useBreadcrumb(label: string | undefined) {
  const set = usePageCrumb((s) => s.set);
  useEffect(() => {
    set(label ?? null);
    return () => set(null);
  }, [label, set]);
}

/** The branch currently selected in the top bar (null = all). */
export const useBranch = () => useWorkspace((s) => s.branchId);

/** Mutation with toast feedback + query invalidation baked in. */
export function useAction<TVars, TRes>(
  fn: (vars: TVars) => Promise<TRes>,
  opts: { success?: string | ((r: TRes) => string); invalidate?: QueryKey[]; onSuccess?: (r: TRes, v: TVars) => void } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r, v) => {
      opts.invalidate?.forEach((k) => qc.invalidateQueries({ queryKey: k }));
      if (opts.success) toast.success(typeof opts.success === "function" ? opts.success(r) : opts.success);
      opts.onSuccess?.(r, v);
    },
    onError: (e: Error) => toast.error("Couldn't complete that", e.message),
  });
}

/** Read/write a single URL search param (keeps filters shareable). */
export function useParam(key: string, fallback = ""): [string, (v: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? fallback;
  const set = (v: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v === null || v === "" || v === fallback) n.delete(key);
        else n.set(key, v);
        return n;
      },
      { replace: true },
    );
  return [value, set];
}
