# Audit 02 — `src/db/` layer

Files: `schema.ts`, `queries.ts`, `queries.test.ts`, `seed.ts`. Missing: `migrations.ts`
(referenced by AGENTS.md but does not exist).

## `src/db/schema.ts`

Defines 4 tables as an array of `CREATE TABLE IF NOT EXISTS` statements, run by
`initializeDatabase()`. All tables follow the data-model rules from AGENTS.md:

- **`ledgers`** — `id`, `ledger_key`, `name`, `short_code`, `role` (CHECK owner/member),
  `created_at`, `deleted_at`. Note: no `sync_status` column on `ledgers` (consistent with
  AGENTS.md rule "ledger_key column on all tables except ledgers itself").
- **`categories`** — full set incl. `is_default` (INTEGER 0/1), `sort_order`, `sync_status`.
- **`logs`** — full set incl. `amount REAL`, `category_id`, `paid_by`, `split_type`
  (half/full), `status` (unsettled/settled), `settlement_id`, `sync_status`.
- **`settlements`** — `settled_by`, `settled_at`, `sync_status`.

All CHECK constraints and `DEFAULT (datetime('now'))` are correct. Schema is internally
consistent.

## `src/db/queries.ts` (407 lines)

Well-typed, single-responsibility query functions. Groups:

- **Init**: `initializeDatabase(db)` — runs each schema statement via `runSync`.
- **Ledgers**: `insertLedger`, `getLedger`.
- **Logs**: `insertLog` (returns hydrated row), `getUnsettledLogs`, `softDeleteLog`.
- **Categories**: `insertCategory`, `getCategories`, `softDeleteCategory` (refuses to
  delete `is_default = 1`).
- **Settlements**: `settleAllLogs` (transactional — inserts settlement + marks all
  unsettled logs as settled), `undoSettlement` (transactional — reverts logs + soft-deletes
  settlement).
- **Sync helpers**: `getPendingSyncRecords(db, ledgerKey)` returns
  `{ logs, categories, settlements }`; `updateSyncStatus(db, table, ids, status)` for
  batch status flips; `upsertLogs`, `upsertCategories`, `upsertSettlements` for pull-side
  merges (use `INSERT ... ON CONFLICT(id) DO UPDATE`).

**Notable**: Uses `Crypto.randomUUID()` from `expo-crypto` for IDs — matches the
"UUIDs everywhere" rule. Uses `db.withTransactionSync` for multi-statement ops. Good.

**Gap**: There is no `getSettlements(db, ledgerKey)` query for listing past settlements.
The sync-history screen reuses `getPendingSyncRecords` to show pending items only. If a
"settlement history" view is ever needed, this will need adding.

## `src/db/queries.test.ts` (535 lines)

Contains a **hand-rolled `MockSQLiteDatabase` class** that parses SQL strings with
`String.includes` and stores rows in memory as `Record<string, any[]>`. It handles:
- INSERT into ledgers/categories/logs/settlements (with two-arity paths for the
  `is_default` shortcut and the full-column upsert).
- UPDATE logs/categories/settlements for soft-delete, settle, undo-settle, sync_status.
- SELECT FROM logs/categories/settlements with filters on `status`, `deleted_at`,
  `sync_status`, and `ORDER BY sort_order`.

**Pros**: Self-contained, no external SQLite mock dependency, fast, deterministic.
**Cons**: Brittle — every new SQL query requires updating the mock's `includes` chain.
The mock is duplicated knowledge of the schema, which can drift from `queries.ts`.
A future refactor should consider using `sql.js` or an in-memory SQLite for tests, but
the current approach works for now.

All 8 test cases pass:
1. initializeDatabase doesn't crash.
2. Insert + fetch ledger.
3. Insert + get + soft-delete logs.
4. Insert + list categories + soft-delete.
5. Settle + undo.
6. Pending sync records fetch.
7. `updateSyncStatus` across all 3 tables.
8. Upsert logs/categories/settlements on conflict.

## `src/db/seed.ts`

Seeds 4 default categories when a new ledger is created:
- Eat Out (`restaurant`)
- Groceries (`shopping_cart`)
- Utilities (`bolt`)
- Other (`more_horiz`)

Uses `Crypto.randomUUID()` for IDs and inserts with `is_default = 1`. Note: the
`Other` category is treated as undeletable elsewhere in the app (see
`settings/categories.tsx` line 124: `if (name.toLowerCase() === 'other')`).

## Cross-reference: SQLite schema vs PostgreSQL schema (`supabase_schema.sql`)

Schemas mirror each other cleanly. Differences are only Postgres-appropriate type
mappings:
- `TEXT PRIMARY KEY` → `UUID PRIMARY KEY`
- `REAL` → `DOUBLE PRECISION`
- `INTEGER` (for `is_default`) → `BOOLEAN`
- `datetime('now')` → `now()`
- All `created_at`/`settled_at`/`deleted_at` → `TIMESTAMPTZ`.

**No drift detected** between the two schemas.

## Recommendations

- Add a `migrations.ts` (even if it's just a version-table stub) or remove the
  reference from AGENTS.md.
- Consider adding a `getSettlements` query for future settlement history UI.
- Document the `MockSQLiteDatabase` pattern in the testing rules so future contributors
  know to extend it (or replace it) when adding queries.
