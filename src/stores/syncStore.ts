import { create } from 'zustand';

interface SyncState {
  pendingCount: number;
  failedCount: number;
  lastSyncAt: string | null;
  setPendingCount: (count: number) => void;
  setFailedCount: (count: number) => void;
  setLastSyncAt: (date: string | null) => void;
  reset: () => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  pendingCount: 0,
  failedCount: 0,
  lastSyncAt: null,

  setPendingCount: (pendingCount) => set({ pendingCount }),
  setFailedCount: (failedCount) => set({ failedCount }),
  setLastSyncAt: (lastSyncAt) => set({ lastSyncAt }),

  reset: () =>
    set({
      pendingCount: 0,
      failedCount: 0,
      lastSyncAt: null,
    }),
}));
