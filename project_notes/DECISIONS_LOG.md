# Decisions Log — Grilling Session 2026-06-27

23 decisions from the `/grilling` session. Next agent: read this before cleanup.

## Foundational forks (5)

**D1. Drop NativeWind, keep StyleSheet.** Not installed, not in babel/metro, zero `className` usage. Update PROJECT.md + AGENTS.md to remove the mandate. `expo-tailwind-setup` skill becomes dead weight.

**D2. Migrate press-animation to Reanimated + worklets.** Replace legacy `Animated` with `useSharedValue` + `useAnimatedStyle` + `withTiming`. Sites: NeoButton, NeoCard, NeoIconButton, NeoToggle, FAB in `(tabs)/_layout.tsx`, undo pill in `settle.tsx`. Keep reanimated + worklets in package.json. Document as the animation standard in AGENTS.md. Should resolve the 24 `react-hooks/refs` lint errors. Replaces the earlier "useAnimatedValue hook" idea — that would have wrapped legacy Animated, which we're moving away from.

**D3. Keep swipe-to-delete, update docs.** User-confirmed. No `[ X ]` boxy button on home dashboard rows. Update PROJECT.md milestone 2 deliverable to describe swipe UX.

**D4. Migrate .agents/AGENTS.md to root AGENTS.md, fix it, delete .agents/.** Copy to root, fix stale claims (4 stores not 3, drop NativeWind, remove ghost files from tree, mark Phase 2 DONE, add Reanimated + new rules from D18/D20/D21/D22/D23). Delete `.agents/` folder. Gitignore `.agents/`.

**D5. Sequencing: cleanup first, then Reanimated, then architecture refactor.**
- Pass 1 (cleanup): all the small fixes below + Husky setup.
- Pass 2 (Reanimated): migrate 6 sites.
- Pass 3 (architecture, deferred): store-owns-write refactor, SyncCoordinator, ErrorBoundary, sql.js tests, etc.

## Cleanup decisions (9)

**D6. Single baseline commit.** After gitignoring `.env` + `.agents/`: `git add -A && git commit -m "feat: initial HalfOrFull app — Phase 1 + Phase 2 sync"`.

**D7. Create `db/migrations.ts` as a stub.** `user_version` PRAGMA + empty migration list. Future-proofing for post-launch schema changes.

**D8. Remove `syncStore.connectionStatus`.** Dead state. Set to `'unknown'` forever, never updated. Re-add via `useNetInfo` hook when online/offline detection is actually needed.

**D9. Remove both disabled settings cards.** "Icon Preferences" and "Export Data" — dead affordances. Re-add when built.

**D10. Delete NeoListItem + NeoAlert.** Zero imports in `src/`. Remove files + barrel exports.

**D11. Memoize Supabase client per ledgerKey.** Module-level `Map<string, SupabaseClient>`. Subscribe and syncAll share one client per ledger.

**D12. Handle DELETE realtime events.** In `SupabaseSyncService.subscribe`, soft-delete local row by `payload.old.id` when `eventType === 'DELETE'`. Belt-and-suspenders for non-soft-delete admin SQL.

**D13. Show failed records in sync-history + Retry button.** Red "FAILED" pill vs yellow "PENDING". Add "RETRY FAILED" button next to "SYNC NOW". Extend `getPendingSyncRecords` to fetch `sync_status IN ('pending', 'failed')`.

**D14. Remove 80px tab offset from KeyShareSheet.** Sheet renders at root layout (no tab bar). Use only `insets.bottom`.

## Architectural decisions (3)

**D15. Refactor: store actions own the SQLite write.** Screens call `addLog(newLog)` — store does `insertLog(db, ...)` then `set(state => ...)`. Matches AGENTS.md's mandated pipeline. Store actions become async, errors must be handled (see D20). Bigger refactor, deferred to Pass 3.

**D16. Module-level db singleton via setDatabase/getDatabase.** New `src/db/database.ts`. `_layout.tsx` calls `setDatabase(db)` after SQLiteProvider hydrates. Store actions call `getDatabase()` internally. Cleanest API.

**D17. Lock `userInterfaceStyle` to `'light'`.** No dark palette exists. Locking prevents native chrome from going dark while app UI stays light.

## Proactive ideas surfaced beyond old AGENTS.md (6)

**D18. SyncCoordinator: auto-sync based on store state.** A module that subscribes to Zustand store changes via `subscribe()` and auto-triggers `syncAll` when `pendingCount > 0`. Eliminates the 8 scattered `syncAll` calls across screens. Impossible to forget to sync. Debounced naturally. Lives in `_layout.tsx`'s useEffect. Goes beyond AGENTS.md's "UI doesn't touch sync" — actually solves it.

**D19. Replace MockSQLiteDatabase with sql.js + write store-action tests.** Two-part: (1) `sql.js` (SQLite compiled to WASM) runs real SQL in Node — eliminates 280 lines of brittle SQL string parsing. (2) Store-action tests use a real in-memory DB, asserting both state transitions AND SQLite side-effects. Honors AGENTS.md's testing rules properly.

**D20. ErrorBoundary + typed DbError + unified error UI.** (1) Top-level React ErrorBoundary in `_layout.tsx` catches render crashes, shows fallback "SOMETHING WENT WRONG" + RELOAD. (2) `safeDbCall(fn)` wrapper in queries.ts rethrows as typed `DbError`. (3) Replace scattered `Alert.alert('ERROR', ...)` (8+ sites) with unified error UI. Document in new AGENTS.md "Error Handling Rules" section. Old AGENTS.md completely missed this.

**D21. Use `is_default` consistently for category protection.** Replace `name.toLowerCase() === 'other'` checks in `categories.tsx` and `AddExpenseSheet.tsx` with `is_default` flag checks. Eliminates the smell where a custom category named "Other" would be wrongly protected. New AGENTS.md rule: "Use is_default to mark protected categories. Never check category names for protection logic."

**D22. Keep `ledger_key` column, justify the rule in docs.** Speculative generality but cheap (TEXT field, indexed) and the RLS model depends on it. Update AGENTS.md to justify: "enables (a) RLS isolation today and (b) future multi-ledger support if/when needed."

**D23. Set up Husky + lint-staged pre-commit hooks.** Via the `setup-pre-commit` skill (already available). Pre-commit runs eslint --fix + tsc --noEmit + jest on affected files. Makes AGENTS.md commit rules real — a commit that breaks typecheck or lint literally cannot be made. Pre-push could enforce conventional commit format via commitlint.

## Summary

| Phase | Decisions | Scope |
|---|---|---|
| Pass 1 (cleanup) | D1, D3, D4, D6, D7, D8, D9, D10, D14, D17, D21, D23 | Small surgical fixes + doc rewrites + Husky |
| Pass 2 (Reanimated) | D2 | Migrate 6 animation sites |
| Pass 3 (architecture) | D11, D12, D13, D15, D16, D18, D19, D20 | Larger refactors, deferred |

After all three passes: lint passes clean, tests cover stores, sync is automatic, errors are recoverable, docs match code.
