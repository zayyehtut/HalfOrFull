/**
 * Database query functions for Half or Full.
 *
 * All SQLite access is funnelled through these typed functions.
 * Components never call SQLite directly — they go through Zustand stores,
 * which in turn call these functions.
 */

import type { SQLiteDatabase } from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import type { Log, Category, Settlement, Role, Ledger, LedgerState } from '../types';
import { SCHEMA_SQL } from './schema';

// ---------------------------------------------------------------------------
// Typed errors
// ---------------------------------------------------------------------------

/**
 * Recoverable database error shape.
 *
 * Low-level SQLite failures are wrapped by {@link safeDbCall} so that
 * components and stores always receive a typed error instead of a raw
 * exception.
 */
export class DbError extends Error {
  type: 'database' | 'validation' | 'not_found';
  cause?: unknown;

  constructor(
    type: 'database' | 'validation' | 'not_found',
    message: string,
    cause?: unknown,
  ) {
    super(message);
    this.name = 'DbError';
    this.type = type;
    this.cause = cause;
  }
}

/**
 * Wrap a thrown error as a typed {@link DbError}.
 *
 * If the error is already a `DbError` it is returned unchanged. Otherwise a new
 * `DbError` of type `'database'` is created. Used both internally by
 * {@link safeDbCall} and externally by Zustand stores so there is a single
 * owner of the "convert error to DbError" concept.
 */
export function toDbError(error: unknown): DbError {
  if (error instanceof DbError) {
    return error;
  }
  const message = error instanceof Error ? error.message : 'An unexpected error occurred';
  return new DbError('database', message, error);
}

/**
 * Wrap a synchronous database operation so any thrown error is rethrown as a
 * typed {@link DbError}.
 */
function safeDbCall<T>(fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    throw toDbError(error);
  }
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------

/**
 * Run all CREATE TABLE statements to ensure the schema exists.
 *
 * Safe to call on every app launch — uses IF NOT EXISTS.
 */
export function initializeDatabase(db: SQLiteDatabase): void {
  safeDbCall(() => {
    for (const sql of SCHEMA_SQL) {
      db.runSync(sql);
    }
  });
}

// ---------------------------------------------------------------------------
// Ledgers
// ---------------------------------------------------------------------------

/**
 * Insert a new ledger.
 */
export function insertLedger(db: SQLiteDatabase, ledger: Ledger): void {
  safeDbCall(() => {
    db.runSync(
      `INSERT INTO ledgers (id, ledger_key, name, short_code, role, created_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        ledger.id,
        ledger.ledger_key,
        ledger.name,
        ledger.short_code,
        ledger.role,
        ledger.created_at,
        ledger.deleted_at || null,
      ]
    );
  });
}

/**
 * Fetch a ledger by its key.
 */
export function getLedger(db: SQLiteDatabase, ledgerKey: string): Ledger | null {
  return safeDbCall(() =>
    db.getFirstSync<Ledger>(
      `SELECT * FROM ledgers WHERE ledger_key = ? AND deleted_at IS NULL`,
      [ledgerKey]
    )
  );
}

// ---------------------------------------------------------------------------
// Logs
// ---------------------------------------------------------------------------

/**
 * Insert a new expense log.
 *
 * @returns The fully-hydrated Log row (including server-defaulted fields).
 */
export function insertLog(
  db: SQLiteDatabase,
  log: Omit<Log, 'created_at' | 'sync_status'>,
): Log {
  return safeDbCall(() => {
    const createdAt = new Date().toISOString();
    db.runSync(
      `INSERT INTO logs (id, ledger_key, amount, category_id, description, paid_by, split_type, status, settlement_id, created_at, deleted_at, sync_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        log.id,
        log.ledger_key,
        log.amount,
        log.category_id,
        log.description || null,
        log.paid_by,
        log.split_type,
        log.status || 'unsettled',
        log.settlement_id || null,
        createdAt,
        log.deleted_at || null,
      ]
    );

    return {
      ...log,
      created_at: createdAt,
      sync_status: 'pending',
    };
  });
}

/**
 * Fetch all unsettled, non-deleted logs for a ledger.
 */
export function getUnsettledLogs(
  db: SQLiteDatabase,
  ledgerKey: string,
): Log[] {
  return safeDbCall(() =>
    db.getAllSync<Log>(
      `SELECT * FROM logs WHERE ledger_key = ? AND status = 'unsettled' AND deleted_at IS NULL`,
      [ledgerKey]
    )
  );
}

/**
 * Fetch all non-deleted logs for a ledger (settled + unsettled), newest first.
 *
 * Used by the History screen to show the complete transaction log.
 */
export function getAllLogs(
  db: SQLiteDatabase,
  ledgerKey: string,
): Log[] {
  return safeDbCall(() =>
    db.getAllSync<Log>(
      `SELECT * FROM logs WHERE ledger_key = ? AND deleted_at IS NULL ORDER BY created_at DESC`,
      [ledgerKey]
    )
  );
}

/**
 * Soft-delete a log by setting its `deleted_at` timestamp.
 */
export function softDeleteLog(
  db: SQLiteDatabase,
  logId: string,
): string {
  return safeDbCall(() => {
    const deletedAt = new Date().toISOString();
    db.runSync(
      `UPDATE logs SET deleted_at = ?, sync_status = 'pending' WHERE id = ?`,
      [deletedAt, logId]
    );
    return deletedAt;
  });
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

/**
 * Insert a new custom category.
 *
 * @returns The fully-hydrated Category row.
 */
export function insertCategory(
  db: SQLiteDatabase,
  category: Pick<Category, 'ledger_key' | 'name' | 'icon'>,
): Category {
  return safeDbCall(() => {
    const id = Crypto.randomUUID();
    const createdAt = new Date().toISOString();
    db.runSync(
      `INSERT INTO categories (id, ledger_key, name, icon, is_default, sort_order, created_at, deleted_at, sync_status)
       VALUES (?, ?, ?, ?, 0, 0, ?, NULL, 'pending')`,
      [id, category.ledger_key, category.name, category.icon, createdAt]
    );

    return {
      id,
      ledger_key: category.ledger_key,
      name: category.name,
      icon: category.icon,
      is_default: false,
      sort_order: 0,
      created_at: createdAt,
      deleted_at: null,
      sync_status: 'pending',
    };
  });
}

/**
 * Fetch all non-deleted categories for a ledger, ordered by sort_order.
 */
export function getCategories(
  db: SQLiteDatabase,
  ledgerKey: string,
): Category[] {
  return safeDbCall(() =>
    db.getAllSync<Category>(
      `SELECT * FROM categories WHERE ledger_key = ? AND deleted_at IS NULL ORDER BY sort_order`,
      [ledgerKey]
    )
  );
}

/**
 * Fetch a single category by id, **including soft-deleted rows**.
 *
 * Used by the dashboard to resolve a log's category label even after that
 * category has been soft-deleted, so existing bills keep their original label
 * instead of snapping to "Other".
 */
export function getCategoryById(
  db: SQLiteDatabase,
  categoryId: string,
): Category | null {
  return safeDbCall(() =>
    db.getFirstSync<Category>(
      `SELECT * FROM categories WHERE id = ?`,
      [categoryId],
    ),
  );
}

/**
 * Fetch all categories for a ledger, including soft-deleted rows.
 *
 * Used to build a lookup map for dashboard log display.
 */
export function getAllCategoriesIncludingDeleted(
  db: SQLiteDatabase,
  ledgerKey: string,
): Category[] {
  return safeDbCall(() =>
    db.getAllSync<Category>(
      `SELECT * FROM categories WHERE ledger_key = ?`,
      [ledgerKey],
    ),
  );
}

/**
 * Collapse duplicate active categories for a ledger.
 *
 * For each category name that has more than one active (non-deleted) row, keep
 * one survivor (preferring `is_default`, else the earliest `created_at`) and
 * soft-delete the rest. Losers are marked `sync_status = 'pending'` so the
 * cleanup propagates to Supabase on the next sync.
 *
 * This is idempotent: re-running it on an already-deduplicated ledger is a
 * no-op. No logs are reassigned — existing bills keep their original category
 * label via {@link getCategoryById}.
 */
export function deduplicateCategories(
  db: SQLiteDatabase,
  ledgerKey: string,
): void {
  safeDbCall(() => {
    db.withTransactionSync(() => {
      const dupes = db.getAllSync<{ name: string }>(
        `SELECT name FROM categories
         WHERE ledger_key = ? AND deleted_at IS NULL
         GROUP BY name HAVING COUNT(*) > 1`,
        [ledgerKey],
      );

      const deletedAt = new Date().toISOString();

      for (const { name } of dupes) {
        const rows = db.getAllSync<{ id: string }>(
          `SELECT id FROM categories
           WHERE ledger_key = ? AND deleted_at IS NULL AND name = ?
           ORDER BY is_default DESC, created_at ASC`,
          [ledgerKey, name],
        );
        if (rows.length <= 1) continue;

        const loserIds = rows.slice(1).map((r) => r.id);
        for (const id of loserIds) {
          db.runSync(
            `UPDATE categories SET deleted_at = ?, sync_status = 'pending' WHERE id = ?`,
            [deletedAt, id],
          );
        }
      }
    });
  });
}

/**
 * Soft-delete a category by setting its `deleted_at` timestamp.
 */
export function softDeleteCategory(
  db: SQLiteDatabase,
  categoryId: string,
): string {
  return safeDbCall(() => {
    const deletedAt = new Date().toISOString();
    db.runSync(
      `UPDATE categories SET deleted_at = ?, sync_status = 'pending' WHERE id = ? AND is_default = 0`,
      [deletedAt, categoryId]
    );
    return deletedAt;
  });
}

// ---------------------------------------------------------------------------
// Settlements
// ---------------------------------------------------------------------------

/**
 * Soft-delete a settlement by setting its `deleted_at` timestamp.
 */
export function softDeleteSettlement(
  db: SQLiteDatabase,
  settlementId: string,
): void {
  safeDbCall(() => {
    db.runSync(
      `UPDATE settlements SET deleted_at = ?, sync_status = 'pending' WHERE id = ?`,
      [new Date().toISOString(), settlementId]
    );
  });
}

/**
 * Fetch all non-deleted settlements for a ledger, newest first.
 *
 * Used by the History screen to summarise past settlements.
 */
export function getSettlements(
  db: SQLiteDatabase,
  ledgerKey: string,
): Settlement[] {
  return safeDbCall(() =>
    db.getAllSync<Settlement>(
      `SELECT * FROM settlements WHERE ledger_key = ? AND deleted_at IS NULL ORDER BY settled_at DESC`,
      [ledgerKey]
    )
  );
}

/**
 * Settle all unsettled logs for a ledger.
 *
 * Creates a Settlement record and updates every unsettled log's
 * `status` → 'settled' and `settlement_id` → the new settlement ID.
 *
 * @returns The newly created Settlement.
 */
export function settleAllLogs(
  db: SQLiteDatabase,
  ledgerKey: string,
  settledBy: Role,
): Settlement {
  return safeDbCall(() => {
    const settlementId = Crypto.randomUUID();
    const settledAt = new Date().toISOString();

    db.withTransactionSync(() => {
      db.runSync(
        `INSERT INTO settlements (id, ledger_key, settled_by, settled_at, deleted_at, sync_status)
         VALUES (?, ?, ?, ?, NULL, 'pending')`,
        [settlementId, ledgerKey, settledBy, settledAt]
      );

      db.runSync(
        `UPDATE logs SET status = 'settled', settlement_id = ?, sync_status = 'pending'
         WHERE ledger_key = ? AND status = 'unsettled' AND deleted_at IS NULL`,
        [settlementId, ledgerKey]
      );
    });

    return {
      id: settlementId,
      ledger_key: ledgerKey,
      settled_by: settledBy,
      settled_at: settledAt,
      deleted_at: null,
      sync_status: 'pending',
    };
  });
}

/**
 * Undo a settlement: soft-delete the Settlement record and revert
 * all associated logs back to 'unsettled'.
 */
export function undoSettlement(
  db: SQLiteDatabase,
  settlementId: string,
): void {
  safeDbCall(() => {
    db.withTransactionSync(() => {
      db.runSync(
        `UPDATE logs SET status = 'unsettled', settlement_id = NULL, sync_status = 'pending'
         WHERE settlement_id = ?`,
        [settlementId]
      );

      db.runSync(
        `UPDATE settlements SET deleted_at = ?, sync_status = 'pending'
         WHERE id = ?`,
        [new Date().toISOString(), settlementId]
      );
    });
  });
}

// ---------------------------------------------------------------------------
// Ledger State
// ---------------------------------------------------------------------------

/**
 * Fetch the mutable ledger state for a given ledger key.
 */
export function getLedgerState(
  db: SQLiteDatabase,
  ledgerKey: string,
): LedgerState | null {
  return safeDbCall(() =>
    db.getFirstSync<LedgerState>(
      `SELECT * FROM ledger_state WHERE ledger_key = ? AND deleted_at IS NULL`,
      [ledgerKey],
    )
  );
}

/**
 * Upsert a list of ledger state rows.
 */
export function upsertLedgerState(
  db: SQLiteDatabase,
  ledgerStates: LedgerState[],
): void {
  if (ledgerStates.length === 0) return;
  safeDbCall(() => {
    db.withTransactionSync(() => {
      const query = `
        INSERT INTO ledger_state (
          id, ledger_key, settle_requested_by, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          ledger_key = excluded.ledger_key,
          settle_requested_by = excluded.settle_requested_by,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = excluded.sync_status
      `;
      for (const state of ledgerStates) {
        db.runSync(query, [
          state.id,
          state.ledger_key,
          state.settle_requested_by ?? null,
          state.created_at,
          state.updated_at,
          state.deleted_at ?? null,
          state.sync_status,
        ]);
      }
    });
  });
}

/**
 * Set or clear the settle request flag for a ledger.
 *
 * Creates a ledger_state row if one does not already exist and marks it
 * as pending so the change is pushed on the next sync.
 */
export function updateSettleRequest(
  db: SQLiteDatabase,
  ledgerKey: string,
  requestedBy: Role | null,
): void {
  safeDbCall(() => {
    const updatedAt = new Date().toISOString();
    const existing = db.getFirstSync<{ id: string }>(
      `SELECT id FROM ledger_state WHERE ledger_key = ?`,
      [ledgerKey]
    );

    if (existing) {
      db.runSync(
        `UPDATE ledger_state
         SET settle_requested_by = ?, updated_at = ?, sync_status = 'pending', deleted_at = NULL
         WHERE id = ?`,
        [requestedBy, updatedAt, existing.id]
      );
    } else {
      const id = Crypto.randomUUID();
      const createdAt = updatedAt;
      db.runSync(
        `INSERT INTO ledger_state (
          id, ledger_key, settle_requested_by, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, NULL, 'pending')`,
        [id, ledgerKey, requestedBy, createdAt, updatedAt]
      );
    }
  });
}

/**
 * Soft-delete a ledger_state row by setting its `deleted_at` timestamp.
 */
export function softDeleteLedgerState(
  db: SQLiteDatabase,
  ledgerStateId: string,
): void {
  safeDbCall(() => {
    db.runSync(
      `UPDATE ledger_state SET deleted_at = ?, sync_status = 'pending' WHERE id = ?`,
      [new Date().toISOString(), ledgerStateId]
    );
  });
}

// ---------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------

/**
 * Retrieve all records with sync_status IN ('pending', 'failed') for a given ledger.
 *
 * Used by the SyncService to know what needs to be pushed upstream. Failed
 * records are included so that retry attempts (e.g. the "RETRY FAILED" button)
 * re-push them automatically.
 */
export function getPendingSyncRecords(
  db: SQLiteDatabase,
  ledgerKey: string,
): { logs: Log[]; categories: Category[]; settlements: Settlement[]; ledgerState: LedgerState[] } {
  return safeDbCall(() => {
    const logs = db.getAllSync<Log>(
      `SELECT * FROM logs WHERE ledger_key = ? AND sync_status IN ('pending', 'failed')`,
      [ledgerKey]
    );
    const categories = db.getAllSync<Category>(
      `SELECT * FROM categories WHERE ledger_key = ? AND sync_status IN ('pending', 'failed')`,
      [ledgerKey]
    );
    const settlements = db.getAllSync<Settlement>(
      `SELECT * FROM settlements WHERE ledger_key = ? AND sync_status IN ('pending', 'failed')`,
      [ledgerKey]
    );
    const ledgerState = db.getAllSync<LedgerState>(
      `SELECT * FROM ledger_state WHERE ledger_key = ? AND sync_status IN ('pending', 'failed')`,
      [ledgerKey]
    );

    return { logs, categories, settlements, ledgerState };
  });
}

/**
 * Update the sync_status of multiple records in a specific table.
 */
export function updateSyncStatus(
  db: SQLiteDatabase,
  table: 'logs' | 'categories' | 'settlements' | 'ledger_state',
  ids: string[],
  status: 'synced' | 'failed',
): void {
  if (ids.length === 0) return;
  safeDbCall(() => {
    db.withTransactionSync(() => {
      const query = `UPDATE ${table} SET sync_status = ? WHERE id = ?`;
      for (const id of ids) {
        db.runSync(query, [status, id]);
      }
    });
  });
}

/**
 * Upsert a list of logs.
 */
export function upsertLogs(db: SQLiteDatabase, logs: Log[]): void {
  if (logs.length === 0) return;
  safeDbCall(() => {
    db.withTransactionSync(() => {
      const query = `
        INSERT INTO logs (
          id, ledger_key, amount, category_id, description, paid_by, split_type, status, settlement_id, created_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          ledger_key = excluded.ledger_key,
          amount = excluded.amount,
          category_id = excluded.category_id,
          description = excluded.description,
          paid_by = excluded.paid_by,
          split_type = excluded.split_type,
          status = excluded.status,
          settlement_id = excluded.settlement_id,
          created_at = excluded.created_at,
          deleted_at = excluded.deleted_at,
          sync_status = excluded.sync_status
      `;
      for (const log of logs) {
        db.runSync(query, [
          log.id,
          log.ledger_key,
          log.amount,
          log.category_id,
          log.description ?? null,
          log.paid_by,
          log.split_type,
          log.status,
          log.settlement_id ?? null,
          log.created_at,
          log.deleted_at ?? null,
          log.sync_status,
        ]);
      }
    });
  });
}

/**
 * Upsert a list of categories.
 */
export function upsertCategories(db: SQLiteDatabase, categories: Category[]): void {
  if (categories.length === 0) return;
  safeDbCall(() => {
    db.withTransactionSync(() => {
      const query = `
        INSERT INTO categories (
          id, ledger_key, name, icon, is_default, sort_order, created_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          ledger_key = excluded.ledger_key,
          name = excluded.name,
          icon = excluded.icon,
          is_default = excluded.is_default,
          sort_order = excluded.sort_order,
          created_at = excluded.created_at,
          deleted_at = excluded.deleted_at,
          sync_status = excluded.sync_status
      `;
      for (const category of categories) {
        db.runSync(query, [
          category.id,
          category.ledger_key,
          category.name,
          category.icon,
          category.is_default ? 1 : 0,
          category.sort_order,
          category.created_at,
          category.deleted_at ?? null,
          category.sync_status,
        ]);
      }
    });
  });
}

/**
 * Upsert a list of settlements.
 */
export function upsertSettlements(db: SQLiteDatabase, settlements: Settlement[]): void {
  if (settlements.length === 0) return;
  safeDbCall(() => {
    db.withTransactionSync(() => {
      const query = `
        INSERT INTO settlements (
          id, ledger_key, settled_by, settled_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          ledger_key = excluded.ledger_key,
          settled_by = excluded.settled_by,
          settled_at = excluded.settled_at,
          deleted_at = excluded.deleted_at,
          sync_status = excluded.sync_status
      `;
      for (const settlement of settlements) {
        db.runSync(query, [
          settlement.id,
          settlement.ledger_key,
          settlement.settled_by,
          settlement.settled_at,
          settlement.deleted_at ?? null,
          settlement.sync_status,
        ]);
      }
    });
  });
}
