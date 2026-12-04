import { useEffect, useRef, useState } from "react";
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

/**
 * Shell metadata a page can declare for the mobile/tablet chrome. Anything
 * left out is derived from the route (section title, back to the list).
 */
export interface PageMeta {
  /** Compact top-bar title (defaults to the section or record name). */
  title?: string;
  /** Back target; `null` hides the back button. */
  back?: string | null;
  /** Hide the phone tab bar (e.g. a form with its own sticky action bar). */
  hideTabBar?: boolean;
  /** The phone floating action button; `null` hides the default one. */
  fab?: { label: string; onClick: () => void } | null;
}

export const usePageMetaStore = create<{ meta: PageMeta; set: (m: PageMeta) => void }>((set) => ({ meta: {}, set: (meta) => set({ meta }) }));

export function usePageMeta(meta: PageMeta) {
  const set = usePageMetaStore((s) => s.set);
  const latest = useRef(meta);
  latest.current = meta;
  const { title, back, hideTabBar, fab } = meta;
  const fabKey = fab === null ? null : fab?.label;
  useEffect(() => {
    const f = latest.current.fab;
    set({ title, back, hideTabBar, fab: f ? { label: f.label, onClick: () => latest.current.fab?.onClick() } : f });
    return () => set({});
  }, [title, back, hideTabBar, fabKey, set]);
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
