/**
 * Database schema definitions for Half or Full.
 *
 * Each entry in SCHEMA_SQL is a CREATE TABLE IF NOT EXISTS statement.
 * Run all statements sequentially via `initializeDatabase()` in queries.ts.
 */

export const SCHEMA_SQL: string[] = [
  // -----------------------------------------------------------------------
  // Ledgers
  // -----------------------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS ledgers (
    id         TEXT PRIMARY KEY,
    ledger_key TEXT NOT NULL,
    name       TEXT NOT NULL,
    short_code TEXT NOT NULL,
    role       TEXT NOT NULL CHECK (role IN ('owner', 'member')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT
  );`,

  // -----------------------------------------------------------------------
  // Categories
  // -----------------------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS categories (
    id          TEXT PRIMARY KEY,
    ledger_key  TEXT NOT NULL,
    name        TEXT NOT NULL,
    icon        TEXT NOT NULL DEFAULT 'more_horiz',
    is_default  INTEGER NOT NULL DEFAULT 0,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at  TEXT,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
  );`,

  // -----------------------------------------------------------------------
  // Logs
  // -----------------------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS logs (
    id            TEXT PRIMARY KEY,
    ledger_key    TEXT NOT NULL,
    amount        REAL NOT NULL,
    category_id   TEXT NOT NULL,
    description   TEXT,
    paid_by       TEXT NOT NULL CHECK (paid_by IN ('owner', 'member')),
    split_type    TEXT NOT NULL CHECK (split_type IN ('half', 'full')),
    status        TEXT NOT NULL DEFAULT 'unsettled' CHECK (status IN ('unsettled', 'settled')),
    settlement_id TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at    TEXT,
    sync_status   TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
  );`,

  // -----------------------------------------------------------------------
  // Settlements
  // -----------------------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS settlements (
    id          TEXT PRIMARY KEY,
    ledger_key  TEXT NOT NULL,
    settled_by  TEXT NOT NULL CHECK (settled_by IN ('owner', 'member')),
    settled_at  TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at  TEXT,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
  );`,

  // -----------------------------------------------------------------------
  // Ledger State
  // -----------------------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS ledger_state (
    id                  TEXT PRIMARY KEY,
    ledger_key          TEXT NOT NULL UNIQUE,
    settle_requested_by TEXT CHECK (settle_requested_by IN ('owner', 'member')),
    created_at          TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at          TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at          TEXT,
    sync_status         TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed'))
  );`,
];
