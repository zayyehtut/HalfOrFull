import { create } from 'zustand';
import type { Log, Ledger, Role } from '../types';
import { calculateBalance } from '../utils/balance';

interface LedgerState {
  currentLedger: Ledger | null;
  logs: Log[];
  netBalance: number;
  isOnboarded: boolean;
  setCurrentLedger: (ledger: Ledger | null) => void;
  setLogs: (logs: Log[]) => void;
  addLog: (log: Log) => void;
  removeLog: (logId: string) => void;
  settleAll: (settledBy: Role, settlementId: string) => void;
  undoSettle: (settlementId: string) => void;
  setIsOnboarded: (isOnboarded: boolean) => void;
  reset: () => void;
}

export const useLedgerStore = create<LedgerState>((set) => ({
  currentLedger: null,
  logs: [],
  netBalance: 0,
  isOnboarded: false,

  setCurrentLedger: (ledger) => set({ currentLedger: ledger }),

  setLogs: (logs) =>
    set((state) => {
      const myRole = state.currentLedger?.role || 'owner';
      return {
        logs,
        netBalance: calculateBalance(logs, myRole),
      };
    }),

  addLog: (log) =>
    set((state) => {
      const nextLogs = [...state.logs, log];
      const myRole = state.currentLedger?.role || 'owner';
      return {
        logs: nextLogs,
        netBalance: calculateBalance(nextLogs, myRole),
      };
    }),

  removeLog: (logId) =>
    set((state) => {
      const now = new Date().toISOString();
      const nextLogs = state.logs.map((log) =>
        log.id === logId ? { ...log, deleted_at: now, sync_status: 'pending' as const } : log
      );
      const myRole = state.currentLedger?.role || 'owner';
      return {
        logs: nextLogs,
        netBalance: calculateBalance(nextLogs, myRole),
      };
    }),

  settleAll: (settledBy, settlementId) =>
    set((state) => {
      const nextLogs = state.logs.map((log) =>
        log.status === 'unsettled' && log.deleted_at == null
          ? { ...log, status: 'settled' as const, settlement_id: settlementId, sync_status: 'pending' as const }
          : log
      );
      const myRole = state.currentLedger?.role || 'owner';
      return {
        logs: nextLogs,
        netBalance: calculateBalance(nextLogs, myRole),
      };
    }),

  undoSettle: (settlementId) =>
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
    }),

  setIsOnboarded: (isOnboarded) => set({ isOnboarded }),

  reset: () =>
    set({
      currentLedger: null,
      logs: [],
      netBalance: 0,
      isOnboarded: false,
    }),
}));
