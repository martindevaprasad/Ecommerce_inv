import { create } from "zustand";
import { persist } from "zustand/middleware";
import { applyTheme, type ThemePref } from "./theme";

interface WorkspaceState {
  orgId: string | null;
  /** null = all branches the member can access */
  branchId: string | null;
  sidebarCollapsed: boolean;
  /** Tablet navigation rail: expanded to a full sidebar (landscape only). */
  railExpanded: boolean;
  theme: ThemePref;
  setOrg: (id: string | null) => void;
  setBranch: (id: string | null) => void;
  toggleSidebar: () => void;
  toggleRail: () => void;
  setTheme: (t: ThemePref) => void;
}

export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set) => ({
      orgId: null,
      branchId: null,
      sidebarCollapsed: false,
      railExpanded: false,
      theme: "system",
      setOrg: (orgId) => set({ orgId, branchId: null }),
      setBranch: (branchId) => set({ branchId }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      toggleRail: () => set((s) => ({ railExpanded: !s.railExpanded })),
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
    }),
    { name: "shutterdesk.workspace", onRehydrateStorage: () => (s) => s && applyTheme(s.theme) },
  ),
);

// Follow the OS when the preference is "system".
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (useWorkspace.getState().theme === "system") applyTheme("system");
});

// ─── Toasts ──────────────────────────────────────────────────────────────────

export interface Toast {
  id: number;
  tone: "success" | "error" | "info";
  title: string;
  description?: string;
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
}

let toastId = 0;
export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push: (t) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), t.tone === "error" ? 6000 : 3500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

export const toast = {
  success: (title: string, description?: string) => useToasts.getState().push({ tone: "success", title, description }),
  error: (title: string, description?: string) => useToasts.getState().push({ tone: "error", title, description }),
  info: (title: string, description?: string) => useToasts.getState().push({ tone: "info", title, description }),
};
