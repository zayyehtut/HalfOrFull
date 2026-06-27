import { create } from 'zustand';

interface SyncState {
  pendingCount: number;
  failedCount: number;
  connectionStatus: 'connected' | 'disconnected' | 'unknown';
  lastSyncAt: string | null;
  setPendingCount: (count: number) => void;
  setFailedCount: (count: number) => void;
  setConnectionStatus: (status: 'connected' | 'disconnected' | 'unknown') => void;
  setLastSyncAt: (date: string | null) => void;
  reset: () => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  pendingCount: 0,
  failedCount: 0,
  connectionStatus: 'unknown',
  lastSyncAt: null,

  setPendingCount: (pendingCount) => set({ pendingCount }),
  setFailedCount: (failedCount) => set({ failedCount }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setLastSyncAt: (lastSyncAt) => set({ lastSyncAt }),

  reset: () =>
    set({
      pendingCount: 0,
      failedCount: 0,
      connectionStatus: 'unknown',
      lastSyncAt: null,
    }),
}));
