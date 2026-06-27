# Audit 06 — `src/app/` (routing & screens)

## Routes (verified)

```
src/app/
├── _layout.tsx                  # Root layout: fonts, SQLiteProvider, hydration, sync
├── onboarding/index.tsx         # Create or join a ledger
├── (tabs)/
│   ├── _layout.tsx              # Custom tab bar + FAB + AddExpenseSheet host
│   ├── index.tsx                # HOME — ledger dashboard (balance + log list)
│   └── settle.tsx               # SETTLE — settle screen with 5s undo
├── settings/
│   ├── index.tsx                # Settings list + danger zone
│   └── categories.tsx            # Category manager (add/delete + icon picker)
└── sync-history.tsx             # Pending-sync records list + Sync Now button
```

**Drift from AGENTS.md**: AGENTS.md lists `app/(tabs)/add.tsx` as the "Add Expense"
screen. **This file does not exist.** Add-expense is a bottom sheet
(`src/components/AddExpenseSheet.tsx`) controlled by `useUIStore.addSheetOpen` and
hosted in `(tabs)/_layout.tsx`. The doc should be updated.

## `_layout.tsx` (149 lines, root)

Responsibilities:
1. `SplashScreen.preventAutoHideAsync()` — keep splash visible.
2. `useFonts` loads `ArchivoNarrow_400Regular/700Bold` and `HankenGrotesk_400Regular/700Bold`,
   mapped to family names `Archivo-Narrow`, `Archivo-Narrow-Bold`, `Hanken-Grotesk`,
   `Hanken-Grotesk-Bold`.
3. Hides splash once fonts are loaded or errored.
4. Wraps everything in `GestureHandlerRootView` + `SQLiteProvider`
   (database `half_or_full.db`, `onInit` runs `initializeDatabase`).
5. Renders `<AppContent>` which:
   - Reads `useSQLiteContext`.
   - On mount, loads ledger key from SecureStore, fetches ledger + logs + categories
     from SQLite, hydrates `ledgerStore` + `categoryStore`, sets `isOnboarded`.
   - Routes to `/(tabs)` if onboarded, `/onboarding` if not.
   - If onboarded, fires `syncAll(db, ledgerKey)` in the background and opens a
     real-time subscription via `SupabaseSyncService.subscribe`. The subscription's
     `onUpdate` reloads logs + categories into the stores. Cleans up the subscription
     on unmount.
   - Renders the `<Stack>` with `headerShown: false` and 4 screens: `onboarding`,
     `(tabs)`, `sync-history`, `settings`.
   - Renders `<KeyShareSheet />` overlay when `keyShareOpen` is true.

**Notable**: The `useEffect` deps for hydration include `[db, setCurrentLedger,
setIsOnboarded, setLogs]` — Zustand actions are stable references so this is fine,
but it's worth confirming the linter doesn't complain about missing `useCategoryStore`
in the deps (it's called via `getState()` inside the effect, so it's not in deps —
correct, but easy to miss).

## `(tabs)/_layout.tsx` (245 lines)

Custom tab bar (not Expo's default). Two tabs: HOME and SETTLE, with a circular FAB
in the middle that toggles the AddExpenseSheet.

- `CustomTabBar` — flex row with two `Pressable` tab items + a spacer for the FAB.
  Active tab has a yellow underline indicator. Haptics on press.
- `FloatingFAB` — absolute-positioned circular button, border 3px, hard shadow. On
  press, toggles `addSheetOpen`. Animated press translation (2px, 2px).
- Renders `<Tabs>` with `screenOptions: { headerShown: false }` and two screens.
- Renders `<AddExpenseSheet />` when `addSheetOpen`, and the `<FloatingFAB>` always.

## `(tabs)/index.tsx` — HOME (333 lines)

Ledger dashboard. Structure:
- `NeoHeader` with title "HOME" and a settings icon-button.
- **Pinned balance hero**: rotated badge ("YOU ARE OWED" / "YOU OWE" / "ALL SETTLED")
  + huge `$X.XX` number.
- `ScrollView` with `RefreshControl` calling `handleRefresh` (runs `syncAll` + reloads
  logs).
- `NeoCard` titled "UNSETTLED LOGS (N ITEMS)" containing the log list.
- Each log row: icon container + middle (category, paid-by/split, description) + amount
  container. Wrapped in `Swipeable` from `react-native-gesture-handler` — swiping right
  reveals a red delete action that calls `handleDeleteLog` (alert + `softDeleteLog` +
  `removeLog` + background sync).
- Empty state: `NeoEmptyState` with "NO UNSETTLED EXPENSES".

**Drift from PROJECT.md milestone 2**: PROJECT.md says the delete button should be a
boxy neobrutalist square button `[ X ]` on the far right of each row. **The actual
implementation is a swipe-to-delete action** (a red bar that appears when you swipe the
row right). There is no visible delete button in the resting row state. This is a
deliberate UX choice but it does not match the documented milestone 2 deliverable.

## `(tabs)/settle.tsx` — SETTLE (381 lines)

Structure:
- `NeoHeader` with back action + settings icon.
- **Top zone**: sync pill (tap → sync-history route) + "NET BALANCE" label + huge
  `$X.XX` number.
- **Mid zone**: `NeoCard` that switches between:
  - **Zero balance**: "LEDGER CLEARED" message.
  - **Non-zero balance**: "PARTNER OWES YOU" / "YOU OWE PARTNER" + description +
    "CONFIRM SETTLEMENT" `NeoButton` (opens a `NeoDialog` for confirmation).
- On confirm: `settleAllLogs` in SQLite + `settleAll` in store + background sync +
  show undo pill.
- **Undo pill** (5-second countdown): absolute-positioned at the bottom, with an
  `Animated.View` progress bar shrinking from 100% → 0%. Tap to undo:
  `undoSettlement` in SQLite + `undoSettle` in store + background sync.

The undo countdown uses `setInterval` (1s) for the number display + `Animated.timing`
(5000ms) for the progress bar. Both cleaned up on unmount.

## `onboarding/index.tsx` (304 lines)

Two paths:
1. **Create new ledger**: user enters an identifier name, taps "CREATE NEW LEDGER".
   Generates UUID via `Crypto.randomUUID()`, derives short code, inserts into
   `ledgers` table, seeds default categories, saves key to SecureStore, updates
   `ledgerStore`, navigates to `/(tabs)`.
2. **Join partner's ledger**: user enters identifier name + partner's UUID, taps
   "JOIN LEDGER". Validates UUID format. Same flow as create but with `role: 'member'`
   and the partner's key.

Also has a "How do Ledger Keys work?" help link that shows an alert.

**Lint note**: Two unescaped apostrophes in the help text ("your partner's" appears
twice). See `audits/07_lint_test_typecheck.md`.

## `settings/index.tsx` (209 lines)

List of option cards:
- "SHARE LEDGER KEY" → opens `keyShareOpen`.
- "SYNC STATUS & HISTORY" → routes to `/sync-history`.
- "MANAGE CATEGORIES" → routes to `/settings/categories`.
- "ICON PREFERENCES" → **disabled** (placeholder).
- "EXPORT DATA" → **disabled** (placeholder).

Danger zone: red `NeoCard` with "RESET LEDGER" button → `NeoDialog` confirm → wipes all
4 SQLite tables, deletes SecureStore key, resets all 3 persistent stores, routes to
`/onboarding`.

## `settings/categories.tsx` (370 lines)

Category manager. Top: scrollable list of `NeoCard`s, each with icon + name + delete
button (hidden for "Other"). Bottom: fixed-bottom panel with name input + horizontal
icon picker + "ADD CATEGORY" button. Validates duplicate names. Keyboard-aware
(shifts the bottom panel up via `LayoutAnimation` on keyboard show/hide).

## `sync-history.tsx` (182 lines)

FlatList of pending sync records (logs + categories + settlements merged). Each row
shows type, subtitle, "PENDING" pill, and a cloud-upload / delete-sweep icon. Empty
state: "ALL CHANGES SYNCED". Bottom: "SYNC NOW" button that calls `syncAll` and
alerts on success/failure.

## Recommendations

- Update AGENTS.md file-organisation tree to remove the non-existent `add.tsx` and
  reflect the bottom-sheet pattern.
- Decide whether the milestone 2 "[ X ] boxy delete button" deliverable is still
  wanted — if so, the home dashboard needs a redesign; if not, update PROJECT.md.
- The two disabled settings options ("Icon Preferences", "Export Data") should either
  be implemented or removed from the UI to avoid dead affordances.
