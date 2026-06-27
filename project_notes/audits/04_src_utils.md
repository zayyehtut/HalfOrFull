# Audit 04 — `src/utils/`

Files: `balance.ts`, `balance.test.ts`, `sync.ts`, `sync.test.ts`, `supabase.ts`,
`keyGenerator.ts`, `resolveIcon.ts`, `storage.ts`, `storage.web.ts`.

## `balance.ts` (38 lines) + `balance.test.ts` (63 lines)

Pure function `calculateBalance(logs, myRole)`:
- Filters to unsettled, non-deleted logs.
- For each log: effective = `amount/2` if `half`, `amount` if `full`.
- Adds if `paid_by === myRole`, subtracts otherwise.
- Positive = partner owes you; negative = you owe partner.

Tests cover owner/member balance, settled-log filtering, soft-delete filtering. All pass.

Clean, well-tested, no side effects. No issues.

## `sync.ts` (417 lines) + `sync.test.ts` (329 lines)

Exports:
- `SyncService` interface — `push(ledgerKey, records)`, `pull(ledgerKey)`,
  `subscribe(ledgerKey, onUpdate)`.
- `SyncResult` — `{ success, syncedCount, errors }`.
- `LocalOnlySyncService` — Phase 1 no-op stub (still present, used as fallback).
- `SupabaseSyncService` — Phase 2 real implementation.
- `syncAll(db, ledgerKey)` — orchestration helper that does push → pull → store refresh.

**`SupabaseSyncService.push`**:
- Pushes in dependency order: categories → settlements → logs (avoids FK errors).
- Uses `retryWithBackoff` (3 attempts, exponential 100ms backoff).
- On success: `updateSyncStatus(db, table, ids, 'synced')`.
- On persistent failure: `updateSyncStatus(db, table, ids, 'failed')`.
- Marks payload records with `sync_status: 'synced'` before upserting.

**`SupabaseSyncService.pull`**:
- Pulls categories, settlements, logs in that order.
- Maps `is_default` to boolean (Postgres returns boolean, SQLite stores 0/1).
- Marks pulled records with `sync_status: 'synced'`.
- Calls `upsertCategories/Settlements/Logs` to merge into SQLite.

**`SupabaseSyncService.subscribe`**:
- Opens a Supabase channel `realtime:ledger:${ledgerKey}`.
- Listens to `postgres_changes` on all 3 tables with `ledger_key=eq.${ledgerKey}` filter.
- On INSERT/UPDATE: upserts locally + calls `onUpdate`.
- DELETE events are not handled — only INSERT/UPDATE. This is a known limitation.
  (Soft-delete is the data model, so DELETE events should rarely fire — but a remote
  hard-delete would not propagate. Worth documenting.)

**`syncAll` orchestration**:
1. `getPendingSyncRecords` → `push`.
2. `pull`.
3. Query counts from SQLite for `pending` and `failed` across all 3 tables → update
   `syncStore`.
4. Reload `useLedgerStore.setLogs` and `useCategoryStore.setCategories` from SQLite.
5. Wraps steps 3-4 in try/catch — if db is closed (Fast Refresh / app backgrounding),
   it logs a warning and skips the local refresh. Push/pull already completed.

Tests:
- `LocalOnlySyncService` — all 3 methods return success immediately.
- `SupabaseSyncService.push` — happy path, retry-on-failure (3 attempts), recover-on-retry.
- `SupabaseSyncService.pull` — happy path, error propagation.
- `SupabaseSyncService.subscribe` — channel name, 3 `.on()` calls, callback fires for
  INSERT/UPDATE on each table, unsubscribe calls `removeChannel`.
- `syncAll` — calls `getPendingSyncRecords`, `getUnsettledLogs`, `getCategories`.

All 12 sync tests pass.

## `supabase.ts` (21 lines)

`getSupabaseClient(ledgerKey)`:
- Reads `process.env.EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  (with `placeholder` fallbacks — these will fail at runtime if env vars missing).
- `persistSession: false` — no Supabase auth, custom RLS via header.
- Sends `x-ledger-key: ledgerKey` as a global header. This is what the RLS policies
  in `supabase_schema.sql` read via `current_setting('request.headers', true)::json->>'x-ledger-key'`.

**Note**: The client is created fresh on every call. There's no client caching — each
`syncAll` and each `subscribe` creates a new client. For a 2-person app this is fine,
but it means `subscribe` and `syncAll` use different client instances (and thus different
websocket connections if both are running). The _layout.tsx code creates a separate
client for subscription. Acceptable, but a singleton would be cleaner.

## `keyGenerator.ts` (46 lines)

- `generateLedgerKey()` — returns `Crypto.randomUUID()` (v4 UUID).
- `generateShortCode(ledgerKey)` — deterministic 6-char code derived from the UUID's
  hex bytes, mapped into a 32-char alphabet that excludes ambiguous chars (no 0/O/1/l).
  Not cryptographically secure — purely for human convenience when pairing devices.

Clean, no issues.

## `resolveIcon.ts` (23 lines)

`resolveIcon(icon)`:
- Returns `'more-horiz'` if input is falsy.
- Looks up `CategoryIcons[icon]` (the underscore→hyphen map in `constants/icons.ts`).
- Falls back to replacing `_` with `-` if no mapping exists.
- Validates against `MaterialIcons.glyphMap` — if neither candidate is a valid icon
  name, returns `'more-horiz'`.

This is the fix for the "not a valid icon name" warnings mentioned in PROJECT.md
milestone 2. Works correctly.

## `storage.ts` (22 lines, native) + `storage.web.ts` (27 lines, web)

Platform split via Expo's `.ts`/`.web.ts` resolution:
- Native: `expo-secure-store` with key `'ledger_key'`.
- Web: `window.localStorage` with key `'ledger_key'` (guards against `window` undefined).

Three functions: `getLedgerKey`, `setLedgerKey`, `deleteLedgerKey`.

Clean, correct, no issues.

## Recommendations

- Document that DELETE realtime events are not handled (or add handling for them).
- Consider a Supabase client singleton if performance becomes an issue.
- The `placeholder` fallbacks in `supabase.ts` will silently break sync if env vars are
  missing — consider throwing an explicit error in production.
