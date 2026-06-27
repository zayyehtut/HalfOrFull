import { useSyncStore } from '../stores/syncStore';
import { useLedgerStore } from '../stores/ledgerStore';
import { getDatabase } from '../db/database';
import { syncAll } from './sync';

let unsubscribe: (() => void) | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let isSyncing = false;

function scheduleSync(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }

  debounceTimer = setTimeout(async () => {
    const ledger = useLedgerStore.getState().currentLedger;
    if (!ledger?.ledger_key) return;
    if (isSyncing) return;

    try {
      isSyncing = true;
      const db = getDatabase();
      await syncAll(db, ledger.ledger_key);
    } catch (error) {
      console.error('SyncCoordinator auto-sync failed:', error);
    } finally {
      isSyncing = false;
      debounceTimer = null;
      // If more pending work arrived while syncing, schedule another run.
      if (useSyncStore.getState().pendingCount > 0) {
        scheduleSync();
      }
    }
  }, 300);
}

export function startSyncCoordinator(): void {
  stopSyncCoordinator();

  unsubscribe = useSyncStore.subscribe((state, prevState) => {
    if (state.pendingCount > 0 && prevState.pendingCount === 0) {
      scheduleSync();
    }
  });

  // Handle the case where pendingCount is already positive when the
  // coordinator starts (e.g. after a failed initial sync).
  if (useSyncStore.getState().pendingCount > 0) {
    scheduleSync();
  }
}

export function stopSyncCoordinator(): void {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}
