import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Transient and preference UI state only. Persisted business data lives in the JSON data file and is read
 * through TanStack Query; it is never duplicated here.
 */
export type TaskStatusFilter = "open" | "completed" | "all";

interface UiState {
  sidebarCollapsed: boolean;
  quickAddOpen: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  openQuickAdd: () => void;
  closeQuickAdd: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      quickAddOpen: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      openQuickAdd: () => set({ quickAddOpen: true }),
      closeQuickAdd: () => set({ quickAddOpen: false }),
    }),
    {
      name: "nexdo-ui",
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
      }),
    },
  ),
);
