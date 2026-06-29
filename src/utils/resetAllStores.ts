import { useLedgerStore } from '../stores/ledgerStore';
import { useCategoryStore } from '../stores/categoryStore';
import { useSyncStore } from '../stores/syncStore';
import { useUIStore } from '../stores/uiStore';

/**
 * Reset every Zustand store to its initial state.
 *
 * Concentrates the "reset everything" concept in one place so callers
 * (ErrorBoundary, future logout flows) don't need to know which stores exist.
 * Adding a new store only requires editing this module.
 */
export function resetAllStores(): void {
  useLedgerStore.getState().reset();
  useCategoryStore.getState().reset();
  useSyncStore.getState().reset();
  useUIStore.getState().setAddSheetOpen(false);
  useUIStore.getState().setKeyShareOpen(false);
}
