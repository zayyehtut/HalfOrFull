import { create } from 'zustand';
import type { Log, Ledger, Role, Settlement } from '../types';
import { calculateBalance } from '../utils/balance';
import { getDatabase } from '../db/database';
import {
  DbError,
  insertLog,
  softDeleteLog,
  settleAllLogs,
  undoSettlement,
} from '../db/queries';
import { useSyncStore } from './syncStore';

function toDbError(error: unknown): DbError {
  if (error instanceof DbError) {
    return error;
  }

  const message = error instanceof Error ? error.message : 'An unexpected error occurred';
  return new DbError('database', message, error);
}

interface LedgerState {
  currentLedger: Ledger | null;
  logs: Log[];
  netBalance: number;
  isOnboarded: boolean;
  error: DbError | null;
  setCurrentLedger: (ledger: Ledger | null) => void;
  setLogs: (logs: Log[]) => void;
  addLog: (log: Omit<Log, 'created_at' | 'sync_status'>) => Promise<Log>;
  removeLog: (logId: string) => Promise<void>;
  settleAll: (settledBy: Role) => Promise<Settlement>;
  undoSettle: (settlementId: string) => Promise<void>;
  setIsOnboarded: (isOnboarded: boolean) => void;
  clearError: () => void;
  reset: () => void;
}

export const useLedgerStore = create<LedgerState>((set, get) => ({
  currentLedger: null,
  logs: [],
  netBalance: 0,
  isOnboarded: false,
  error: null,

  setCurrentLedger: (ledger) => set({ currentLedger: ledger }),

  setLogs: (logs) =>
    set((state) => {
      const myRole = state.currentLedger?.role || 'owner';
      return {
        logs,
        netBalance: calculateBalance(logs, myRole),
      };
    }),

  addLog: async (log) => {
    try {
      get().clearError();
      const db = getDatabase();
      const savedLog = insertLog(db, log);

      set((state) => {
        const nextLogs = [...state.logs, savedLog];
        const myRole = state.currentLedger?.role || 'owner';
        return {
          logs: nextLogs,
          netBalance: calculateBalance(nextLogs, myRole),
        };
      });

      const syncStore = useSyncStore.getState();
      syncStore.setPendingCount(syncStore.pendingCount + 1);

      return savedLog;
    } catch (error) {
      const dbError = toDbError(error);
      set({ error: dbError });
      throw dbError;
    }
  },

  removeLog: async (logId) => {
    try {
      get().clearError();
      const db = getDatabase();
      const deletedAt = softDeleteLog(db, logId);

      set((state) => {
        const nextLogs = state.logs.map((log) =>
          log.id === logId
            ? { ...log, deleted_at: deletedAt, sync_status: 'pending' as const }
            : log
        );
        const myRole = state.currentLedger?.role || 'owner';
        return {
          logs: nextLogs,
          netBalance: calculateBalance(nextLogs, myRole),
        };
      });

      const syncStore = useSyncStore.getState();
      syncStore.setPendingCount(syncStore.pendingCount + 1);
    } catch (error) {
      const dbError = toDbError(error);
      set({ error: dbError });
      throw dbError;
    }
  },

  settleAll: async (settledBy) => {
    try {
      get().clearError();
      const db = getDatabase();
      const ledgerKey = get().currentLedger?.ledger_key;
      if (!ledgerKey) {
        throw new DbError('not_found', 'No active ledger');
      }
      const settlement = settleAllLogs(db, ledgerKey, settledBy);

      set((state) => {
        const nextLogs = state.logs.map((log) =>
          log.status === 'unsettled' && log.deleted_at == null
            ? { ...log, status: 'settled' as const, settlement_id: settlement.id, sync_status: 'pending' as const }
            : log
        );
        const myRole = state.currentLedger?.role || 'owner';
        return {
          logs: nextLogs,
          netBalance: calculateBalance(nextLogs, myRole),
        };
      });

      const syncStore = useSyncStore.getState();
      syncStore.setPendingCount(syncStore.pendingCount + 1);

      return settlement;
    } catch (error) {
      const dbError = toDbError(error);
      set({ error: dbError });
      throw dbError;
    }
  },

  undoSettle: async (settlementId) => {
    try {
      get().clearError();
      const db = getDatabase();
      undoSettlement(db, settlementId);

      set((state) => {
        const nextLogs = state.logs.map((log) =>
          log.settlement_id === settlementId
            ? { ...log, status: 'unsettled' as const, settlement_id: null, sync_status: 'pending' as const }
            : log
        );
        const myRole = state.currentLedger?.role || 'owner';
        return {
          logs: nextLogs,
          netBalance: calculateBalance(nextLogs, myRole),
        };
      });

      const syncStore = useSyncStore.getState();
      syncStore.setPendingCount(syncStore.pendingCount + 1);
    } catch (error) {
      const dbError = toDbError(error);
      set({ error: dbError });
      throw dbError;
    }
  },

  setIsOnboarded: (isOnboarded) => set({ isOnboarded }),

  clearError: () => set({ error: null }),

  reset: () =>
    set({
      currentLedger: null,
      logs: [],
      netBalance: 0,
      isOnboarded: false,
      error: null,
    }),
}));
