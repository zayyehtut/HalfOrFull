/**
 * Sync service abstraction for Half or Full.
 *
 * Phase 1: `LocalOnlySyncService` — all methods are no-ops.
 * Phase 2: `SupabaseSyncService` — implements real push/pull via Supabase.
 *
 * The rest of the app depends only on the `SyncService` interface, so
 * swapping implementations requires zero changes to UI or store code.
 */

import type { SQLiteDatabase } from 'expo-sqlite';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Log, Category, Settlement, LedgerState } from '../types';
import {
  updateSyncStatus,
  upsertLogs,
  upsertCategories,
  upsertSettlements,
  upsertLedgerState,
  softDeleteLog,
  softDeleteCategory,
  softDeleteSettlement,
  softDeleteLedgerState,
  getPendingSyncRecords,
  getUnsettledLogs,
  getCategories,
  getLedgerState,
  deduplicateCategories,
} from '../db/queries';
import { getSupabaseClient } from './supabase';
import { useSyncStore } from '../stores/syncStore';
import { useLedgerStore } from '../stores/ledgerStore';
import { useCategoryStore } from '../stores/categoryStore';


// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

/** Result returned after a push or pull operation. */
export interface SyncResult {
  success: boolean;
  syncedCount: number;
  errors: string[];
}

/**
 * Contract for any sync service implementation.
 *
 * Every method returns a `Promise` to allow for async network calls
 * in Phase 2 while remaining compatible with the local no-op in Phase 1.
 */
export interface SyncService {
  /**
   * Push all pending local changes to the remote server.
   *
   * @param ledgerKey - Scope the push to a single ledger.
   * @param records   - The pending records to push.
   */
  push(
    ledgerKey: string,
    records: {
      logs: Log[];
      categories: Category[];
      settlements: Settlement[];
      ledgerState: LedgerState[];
    },
  ): Promise<SyncResult>;

  /**
   * Pull the latest remote changes into the local database.
   *
   * @param ledgerKey - Scope the pull to a single ledger.
   */
  pull(ledgerKey: string): Promise<SyncResult>;

  /**
   * Subscribe to real-time remote changes and update the local database.
   *
   * @param ledgerKey - Scope the subscription to a single ledger.
   * @param onUpdate  - Callback triggered after new remote data is merged locally.
   * @returns Unsubscribe function.
   */
  subscribe(ledgerKey: string, onUpdate: () => void): () => void;
}

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

/**
 * Helper to retry an operation with exponential backoff.
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 100,
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error) {
      attempt++;
      if (attempt >= retries) {
        throw error;
      }
      const backoffDelay = delay * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, backoffDelay));
    }
  }
}

// ---------------------------------------------------------------------------
// Phase 1 — Local-only stub
// ---------------------------------------------------------------------------

/**
 * No-op sync service used during Phase 1 (offline-only).
 *
 * Every method resolves immediately with a successful, zero-count result.
 */
export class LocalOnlySyncService implements SyncService {
  async push(
    _ledgerKey: string,
    _records: {
      logs: Log[];
      categories: Category[];
      settlements: Settlement[];
      ledgerState: LedgerState[];
    },
  ): Promise<SyncResult> {
    // No-op: nothing to push in offline mode.
    return { success: true, syncedCount: 0, errors: [] };
  }

  async pull(_ledgerKey: string): Promise<SyncResult> {
    // No-op: nothing to pull in offline mode.
    return { success: true, syncedCount: 0, errors: [] };
  }

  subscribe(_ledgerKey: string, _onUpdate: () => void): () => void {
    // No-op subscription.
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// Phase 2 — Supabase Implementation
// ---------------------------------------------------------------------------

/**
 * Real sync service implementing push/pull and real-time subscription via Supabase.
 */
export class SupabaseSyncService implements SyncService {
  constructor(
    private db: SQLiteDatabase,
    private supabase: SupabaseClient,
  ) {}

  async push(
    ledgerKey: string,
    records: {
      logs: Log[];
      categories: Category[];
      settlements: Settlement[];
      ledgerState: LedgerState[];
    },
  ): Promise<SyncResult> {
    let success = true;
    let syncedCount = 0;
    const errors: string[] = [];

    // Push sequence to avoid foreign key errors: Categories -> Settlements -> Logs -> Ledger State
    const tablesToPush = [
      { key: 'categories' as const, name: 'categories' as const },
      { key: 'settlements' as const, name: 'settlements' as const },
      { key: 'logs' as const, name: 'logs' as const },
      { key: 'ledgerState' as const, name: 'ledger_state' as const },
    ];

    for (const { key, name } of tablesToPush) {
      const list = records[key];
      if (!list || list.length === 0) {
        continue;
      }

      const ids = list.map((r) => r.id);

      try {
        await retryWithBackoff(async () => {
          // Prepare payload with sync_status = 'synced'
          const payload = list.map((item) => ({
            ...item,
            sync_status: 'synced',
          }));

          const { error } = await this.supabase
            .from(name)
            .upsert(payload);

          if (error) {
            throw new Error(error.message);
          }
        });

        // Successful push: update local records to 'synced'
        updateSyncStatus(this.db, name, ids, 'synced');
        syncedCount += list.length;
      } catch (err: any) {
        // Persistent failure after retries: update local records to 'failed'
        updateSyncStatus(this.db, name, ids, 'failed');
        errors.push(`Failed to push ${name}: ${err?.message || String(err)}`);
        success = false;
      }
    }

    return { success, syncedCount, errors };
  }

  async pull(ledgerKey: string): Promise<SyncResult> {
    let success = true;
    let syncedCount = 0;
    const errors: string[] = [];

    try {
      // 1. Pull categories
      const { data: categoriesData, error: categoriesError } = await this.supabase
        .from('categories')
        .select('*')
        .eq('ledger_key', ledgerKey);

      if (categoriesError) {
        throw new Error(`Categories pull failed: ${categoriesError.message}`);
      }

      // 2. Pull settlements
      const { data: settlementsData, error: settlementsError } = await this.supabase
        .from('settlements')
        .select('*')
        .eq('ledger_key', ledgerKey);

      if (settlementsError) {
        throw new Error(`Settlements pull failed: ${settlementsError.message}`);
      }

      // 3. Pull logs
      const { data: logsData, error: logsError } = await this.supabase
        .from('logs')
        .select('*')
        .eq('ledger_key', ledgerKey);

      if (logsError) {
        throw new Error(`Logs pull failed: ${logsError.message}`);
      }

      // 4. Pull ledger state
      const { data: ledgerStateData, error: ledgerStateError } = await this.supabase
        .from('ledger_state')
        .select('*')
        .eq('ledger_key', ledgerKey);

      if (ledgerStateError) {
        throw new Error(`Ledger state pull failed: ${ledgerStateError.message}`);
      }

      // Map pulled records to ensure they are marked 'synced' locally and handle booleans
      const mappedCategories = (categoriesData || []).map((c: any) => ({
        ...c,
        is_default: Boolean(c.is_default),
        sync_status: 'synced' as const,
      }));

      const mappedSettlements = (settlementsData || []).map((s: any) => ({
        ...s,
        sync_status: 'synced' as const,
      }));

      const mappedLogs = (logsData || []).map((l: any) => ({
        ...l,
        sync_status: 'synced' as const,
      }));

      const mappedLedgerState = (ledgerStateData || []).map((ls: any) => ({
        ...ls,
        sync_status: 'synced' as const,
      }));

      // Merge into local SQLite database in correct order (Categories -> Settlements -> Logs -> Ledger State)
      upsertCategories(this.db, mappedCategories);
      upsertSettlements(this.db, mappedSettlements);
      upsertLogs(this.db, mappedLogs);
      upsertLedgerState(this.db, mappedLedgerState);

      syncedCount = mappedCategories.length + mappedSettlements.length + mappedLogs.length + mappedLedgerState.length;
    } catch (err: any) {
      success = false;
      errors.push(err?.message || String(err));
    }

    return { success, syncedCount, errors };
  }

  subscribe(ledgerKey: string, onUpdate: () => void): () => void {
    const channelName = `realtime:ledger:${ledgerKey}`;
    const channel = this.supabase.channel(channelName);

    channel
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'categories',
          filter: `ledger_key=eq.${ledgerKey}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const record = payload.new as Category;
            const mapped = {
              ...record,
              is_default: Boolean(record.is_default),
              sync_status: 'synced' as const,
            };
            upsertCategories(this.db, [mapped]);
            onUpdate();
          } else if (payload.eventType === 'DELETE') {
            const record = payload.old as Category;
            softDeleteCategory(this.db, record.id);
            const categories = getCategories(this.db, ledgerKey);
            useCategoryStore.getState().setCategories(categories);
            onUpdate();
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'settlements',
          filter: `ledger_key=eq.${ledgerKey}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const record = payload.new as Settlement;
            const mapped = {
              ...record,
              sync_status: 'synced' as const,
            };
            upsertSettlements(this.db, [mapped]);
            onUpdate();
          } else if (payload.eventType === 'DELETE') {
            const record = payload.old as Settlement;
            softDeleteSettlement(this.db, record.id);
            onUpdate();
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'logs',
          filter: `ledger_key=eq.${ledgerKey}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const record = payload.new as Log;
            const mapped = {
              ...record,
              sync_status: 'synced' as const,
            };
            upsertLogs(this.db, [mapped]);
            onUpdate();
          } else if (payload.eventType === 'DELETE') {
            const record = payload.old as Log;
            softDeleteLog(this.db, record.id);
            const logs = getUnsettledLogs(this.db, ledgerKey);
            useLedgerStore.getState().setLogs(logs);
            onUpdate();
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'ledger_state',
          filter: `ledger_key=eq.${ledgerKey}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const record = payload.new as LedgerState;
            const mapped = {
              ...record,
              sync_status: 'synced' as const,
            };
            upsertLedgerState(this.db, [mapped]);
            const ledgerState = getLedgerState(this.db, ledgerKey);
            useLedgerStore.getState().setLedgerState(ledgerState);
            onUpdate();
          } else if (payload.eventType === 'DELETE') {
            const record = payload.old as LedgerState;
            softDeleteLedgerState(this.db, record.id);
            const ledgerState = getLedgerState(this.db, ledgerKey);
            useLedgerStore.getState().setLedgerState(ledgerState);
            onUpdate();
          }
        },
      )
      .subscribe();

    return () => {
      this.supabase.removeChannel(channel);
    };
  }
}

/**
 * Perform a full push and pull sync.
 *
 * 1. Gets pending changes using getPendingSyncRecords and pushes them.
 * 2. Pulls remote changes.
 * 3. Updates useSyncStore counts and lastSyncAt.
 * 4. Reloads local state into useLedgerStore and useCategoryStore.
 *
 * @returns The combined sync result.
 */
export async function syncAll(db: SQLiteDatabase, ledgerKey: string): Promise<SyncResult> {
  const supabase = getSupabaseClient(ledgerKey);
  const syncService = new SupabaseSyncService(db, supabase);

  // 1. Get pending local changes and push them
  const pendingRecords = getPendingSyncRecords(db, ledgerKey);
  const pushRes = await syncService.push(ledgerKey, pendingRecords);

  // 2. Pull remote changes
  const pullRes = await syncService.pull(ledgerKey);

  // 3. Update useSyncStore counts by querying local SQLite.
  // Guard against the db being closed (e.g. during Fast Refresh or app
  // backgrounding) — if the connection is gone, return what we have.
  try {
    const tables: ('logs' | 'categories' | 'settlements' | 'ledger_state')[] = ['logs', 'categories', 'settlements', 'ledger_state'];
    let pendingCount = 0;
    let failedCount = 0;

    for (const table of tables) {
      const p = db.getFirstSync<{ count: number }>(
        `SELECT COUNT(*) as count FROM ${table} WHERE ledger_key = ? AND sync_status = 'pending'`,
        [ledgerKey]
      );
      const f = db.getFirstSync<{ count: number }>(
        `SELECT COUNT(*) as count FROM ${table} WHERE ledger_key = ? AND sync_status = 'failed'`,
        [ledgerKey]
      );
      pendingCount += p?.count ?? 0;
      failedCount += f?.count ?? 0;
    }

    const syncStore = useSyncStore.getState();
    syncStore.setPendingCount(pendingCount);
    syncStore.setFailedCount(failedCount);
    const lastSyncAt = new Date().toISOString();
    syncStore.setLastSyncAt(lastSyncAt);

    // 4. Reload local state into stores
    const unsettledLogs = getUnsettledLogs(db, ledgerKey);
    useLedgerStore.getState().setLogs(unsettledLogs);

    // Collapse any duplicate categories that arrived via pull (self-healing
    // for ledgers seeded before deterministic IDs were introduced).
    deduplicateCategories(db, ledgerKey);
    const categories = getCategories(db, ledgerKey);
    useCategoryStore.getState().setCategories(categories);

    const ledgerState = getLedgerState(db, ledgerKey);
    useLedgerStore.getState().setLedgerState(ledgerState);
  } catch (dbErr) {
    // Db was closed mid-sync (Fast Refresh / app backgrounded). The push/pull
    // already completed; just skip the local store refresh.
    console.warn('syncAll: skipped local store refresh — db unavailable:', dbErr);
  }

  return {
    success: pushRes.success && pullRes.success,
    syncedCount: pushRes.syncedCount + pullRes.syncedCount,
    errors: [...pushRes.errors, ...pullRes.errors],
  };
}

