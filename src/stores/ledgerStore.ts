import { create } from 'zustand';
import type { Log, Ledger, Role, Settlement, LedgerState as DbLedgerState } from '../types';
import { calculateBalance } from '../utils/balance';
import { getDatabase } from '../db/database';
import {
  DbError,
  insertLog,
  softDeleteLog,
  settleAllLogs,
  undoSettlement,
  getLedgerState,
  updateSettleRequest,
} from '../db/queries';
import { useSyncStore } from './syncStore';

function toDbError(error: unknown): DbError {
  if (error instanceof DbError) {
    return error;
  }

  const message = error instanceof Error ? error.message : 'An unexpected error occurred';
  return new DbError('database', message, error);
}

interface LedgerStoreState {
  currentLedger: Ledger | null;
  logs: Log[];
  netBalance: number;
  ledgerState: DbLedgerState | null;
  isOnboarded: boolean;
  error: DbError | null;
  setCurrentLedger: (ledger: Ledger | null) => void;
  setLogs: (logs: Log[]) => void;
  setLedgerState: (ledgerState: DbLedgerState | null) => void;
  addLog: (log: Omit<Log, 'created_at' | 'sync_status'>) => Promise<Log>;
  removeLog: (logId: string) => Promise<void>;
  settleAll: (settledBy: Role) => Promise<Settlement>;
  undoSettle: (settlementId: string) => Promise<void>;
  requestSettle: (requestedBy: Role) => Promise<void>;
  cancelSettleRequest: (ledgerKey: string) => Promise<void>;
  setIsOnboarded: (isOnboarded: boolean) => void;
  clearError: () => void;
  reset: () => void;
}

export const useLedgerStore = create<LedgerStoreState>((set, get) => ({
  currentLedger: null,
  logs: [],
  netBalance: 0,
  ledgerState: null,
  isOnboarded: false,
  error: null,

  setCurrentLedger: (ledger) => set({ currentLedger: ledger }),

  setLedgerState: (ledgerState) => set({ ledgerState }),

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
      const log = get().logs.find((l) => l.id === logId);
      const myRole = get().currentLedger?.role;
      if (log?.paid_by !== myRole) {
        throw new DbError('validation', 'You can only delete expenses you paid for');
      }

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

      let nextLedgerState = get().ledgerState;
      if (nextLedgerState?.settle_requested_by) {
        updateSettleRequest(db, ledgerKey, null);
        nextLedgerState = getLedgerState(db, ledgerKey);
        const syncStore = useSyncStore.getState();
        syncStore.setPendingCount(syncStore.pendingCount + 1);
      }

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
          ledgerState: nextLedgerState,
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

  requestSettle: async (requestedBy) => {
    try {
      get().clearError();
      const db = getDatabase();
      const ledgerKey = get().currentLedger?.ledger_key;
      if (!ledgerKey) {
        throw new DbError('not_found', 'No active ledger');
      }

      updateSettleRequest(db, ledgerKey, requestedBy);
      const ledgerState = getLedgerState(db, ledgerKey);
      set({ ledgerState });

      const syncStore = useSyncStore.getState();
      syncStore.setPendingCount(syncStore.pendingCount + 1);
    } catch (error) {
      const dbError = toDbError(error);
      set({ error: dbError });
      throw dbError;
    }
  },

  cancelSettleRequest: async (ledgerKey) => {
    try {
      get().clearError();
      const db = getDatabase();
      updateSettleRequest(db, ledgerKey, null);
      const ledgerState = getLedgerState(db, ledgerKey);
      set({ ledgerState });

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
      ledgerState: null,
      isOnboarded: false,
      error: null,
    }),
}));
