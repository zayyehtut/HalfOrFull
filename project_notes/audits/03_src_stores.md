# Audit 03 — `src/stores/` (Zustand)

Files: `ledgerStore.ts`, `categoryStore.ts`, `syncStore.ts`, `uiStore.ts`.

**Important**: AGENTS.md mandates **3 stores only** — `useLedgerStore`, `useSyncStore`,
`useCategoryStore`. There are actually **4** — `uiStore.ts` exists and is used by
`_layout.tsx`, `(tabs)/_layout.tsx`, `NeoIdBadge.tsx`, `settings/index.tsx`,
`AddExpenseSheet.tsx`, `KeyShareSheet.tsx`. The doc is wrong; the 4-store split is
correct and idiomatic.

## `ledgerStore.ts` (97 lines)

State: `currentLedger`, `logs`, `netBalance` (cached), `isOnboarded`.

Actions: `setCurrentLedger`, `setLogs` (recomputes balance), `addLog`,
`removeLog` (soft-delete in-place), `settleAll`, `undoSettle`, `setIsOnboarded`, `reset`.

**Pattern**: every mutation derives `myRole` from `currentLedger.role` (default
`'owner'`) and recomputes `netBalance` via `calculateBalance(nextLogs, myRole)`.
Keeps balance reactive to any log change. Good.

**Note**: `netBalance` is cached in state rather than derived on read. Valid Zustand
pattern, but means `netBalance` can drift if logs are mutated without going through
store actions. In practice the code consistently uses the actions, so this is fine.

## `categoryStore.ts` (35 lines)

State: `categories`. Actions: `setCategories`, `addCategory`, `removeCategory`
(soft-delete in-place), `reset`. Simple and correct.

## `syncStore.ts` (33 lines)

State: `pendingCount`, `failedCount`, `connectionStatus`
(`'connected' | 'disconnected' | 'unknown'`), `lastSyncAt`.

**Observation**: `connectionStatus` is set to `'unknown'` and **never updated anywhere**
in the codebase (the sync service does not call `setConnectionStatus`). This is a
placeholder for future online/offline detection. Worth either implementing or removing
+ documenting as a known TODO.

## `uiStore.ts` (15 lines)

State: `addSheetOpen`, `keyShareOpen`. Actions: `setAddSheetOpen`, `setKeyShareOpen`.

Controls the two bottom sheets. The sheets are rendered conditionally at the layout
level:
- `src/app/_layout.tsx:119` renders `<KeyShareSheet />` when `keyShareOpen`.
- `src/app/(tabs)/_layout.tsx:171` renders `<AddExpenseSheet />` when `addSheetOpen`.

**Note**: `uiStore` has no `reset()` action, unlike the other three. UI state is
ephemeral and shouldn't survive a ledger reset, but for consistency it might be worth
adding one. Low priority.

## Cross-store consistency

- `_layout.tsx` hydrates `ledgerStore` + `categoryStore` from SQLite on app start, and
  calls `syncAll()` which updates `syncStore`.
- `settings/index.tsx` calls `reset()` on all three persistent stores on ledger wipe.
- The `uiStore` is intentionally not reset (UI state dies with the component tree).
- All mutations go through store actions → SQLite write (in the screens, not the store)
  → state update. The store itself doesn't write to SQLite — that's the screen's job.
  This is a slight deviation from AGENTS.md's "Component → Store Action → SQLite Write
  → State Update" pipeline — in practice it's "Component → SQLite Write + Store Action
  in parallel". Functional but slightly more error-prone.

## Recommendations

- Update AGENTS.md to reflect 4 stores, not 3.
- Decide what to do with `syncStore.connectionStatus` (implement or remove).
- Optional: add `reset()` to `uiStore` for consistency.
