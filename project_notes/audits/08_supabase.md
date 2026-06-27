# Audit 08 — Supabase backend & sync

## Files

- `supabase_schema.sql` (184 lines, root)
- `src/utils/supabase.ts` (21 lines, client factory)
- `src/utils/sync.ts` (417 lines, sync service) — see `audits/04_src_utils.md` for
  detailed breakdown.
- `.env` (3 vars, untracked, not gitignored)

## Schema (`supabase_schema.sql`)

Mirrors the SQLite schema in `src/db/schema.ts` exactly, with Postgres-appropriate
type mappings:

| SQLite | Postgres |
|---|---|
| `TEXT PRIMARY KEY` | `UUID PRIMARY KEY` |
| `REAL` | `DOUBLE PRECISION` |
| `INTEGER` (0/1 for `is_default`) | `BOOLEAN` |
| `datetime('now')` | `now()` |
| `TEXT` timestamps | `TIMESTAMPTZ` |

4 tables: `ledgers`, `categories`, `logs`, `settlements`. All CHECK constraints
preserved (`role`, `split_type`, `status`, `sync_status`).

**No schema drift between SQLite and Postgres** — they match field-for-field.

## Row Level Security

RLS enabled on all 4 tables. 4 policies per table (SELECT, INSERT, UPDATE, DELETE),
each scoped by:

```sql
ledger_key = current_setting('request.headers', true)::json->>'x-ledger-key'
```

This reads the `x-ledger-key` HTTP header that `src/utils/supabase.ts` sets on every
client request. Policies are granted to both `anon` and `authenticated` roles —
the app uses the Supabase anon key with no user accounts, so all access flows through
`anon`.

**Security model**: a client can only read/write rows whose `ledger_key` matches the
header they sent. Two users paired on the same ledger send the same key and thus see
each other's rows. A user without the key cannot read or write anything.

**Note**: The header is set client-side and trusted server-side. A malicious user
could send any `ledger_key` they know. This is acceptable for a 2-person shared
expense app where the key is the only secret — but it does mean ledger keys should be
treated as secrets (which the app does: SecureStore, not AsyncStorage).

## Realtime

The schema adds all 4 tables to the `supabase_realtime` publication via a `DO $$`
block that checks whether the publication exists first. This means the schema is
idempotent — safe to re-run.

`SupabaseSyncService.subscribe` listens to INSERT/UPDATE on `categories`,
`settlements`, and `logs` (not `ledgers` — ledger changes are rare and not synced in
real-time). Each listener filters by `ledger_key=eq.${ledgerKey}`.

**Gap**: DELETE events are not handled (only INSERT/UPDATE). This is consistent with
the soft-delete data model — deletions are UPDATEs that set `deleted_at`. A remote
hard-delete (e.g. via SQL) would not propagate. Documented in `audits/04_src_utils.md`.

## Client factory (`src/utils/supabase.ts`)

```ts
export function getSupabaseClient(ledgerKey: string): SupabaseClient {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
    global: { headers: { 'x-ledger-key': ledgerKey } },
  });
}
```

**Observations**:
- No client caching — every call creates a new client. `_layout.tsx` calls
  `getSupabaseClient` for `subscribe`, and `syncAll` calls it again for push/pull.
  Two separate clients for the same ledger. Works, but a singleton would be cleaner.
- The `placeholder` fallbacks will silently produce a broken client if env vars are
  missing. Recommend throwing in production.
- `persistSession: false` — correct, no Supabase auth is used.

## `.env`

```
EXPO_PUBLIC_SUPABASE_URL=<real url>
EXPO_PUBLIC_SUPABASE_ANON_KEY=<real publishable key>
EXPO_PUBLIC_SUPABASE_KEY=<duplicate of anon key>
```

- `EXPO_PUBLIC_SUPABASE_KEY` is unused — `supabase.ts` only reads `URL` and `ANON_KEY`.
- The anon/publishable key is safe to expose in a mobile app (protected by RLS), but
  the file still shouldn't be committed — see `CLEANUP_PLAN.md` item #2.

## Sync flow summary

`syncAll(db, ledgerKey)` in `src/utils/sync.ts`:

1. `getPendingSyncRecords(db, ledgerKey)` — local pending rows.
2. `SupabaseSyncService.push(ledgerKey, pending)` — upserts to Supabase in dependency
   order (categories → settlements → logs), retries 3x with exponential backoff,
   marks local rows as `synced` or `failed`.
3. `SupabaseSyncService.pull(ledgerKey)` — fetches all rows for the ledger from each
   table, maps `is_default` to boolean, marks as `synced`, upserts into local SQLite.
4. Counts pending/failed across all 3 tables → updates `syncStore`.
5. Reloads `useLedgerStore.setLogs` and `useCategoryStore.setCategories` from SQLite.

Real-time subscription (`SupabaseSyncService.subscribe`) is opened separately in
`_layout.tsx` and triggers local upserts + store refreshes on remote INSERT/UPDATE.

## What's working

- All `SupabaseSyncService` tests pass (push happy path, push retry, push failure,
  pull happy path, pull error, subscribe events, unsubscribe).
- The RLS model is sound for the use case.
- The schema is internally consistent with SQLite.

## What's missing / risky

- No client singleton — minor.
- DELETE realtime events not handled — minor (soft-delete covers it).
- `.env` not gitignored — security/process issue, see cleanup plan.
- `EXPO_PUBLIC_SUPABASE_KEY` env var is dead.
- No way to recover from a permanently `failed` sync record other than resetting the
  ledger. There's no "retry failed" UI button. (The sync-history screen shows pending
  only, not failed — see `audits/06_src_app.md`.)
