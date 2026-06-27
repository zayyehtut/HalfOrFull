# Half or Full

A 2-person, offline-first shared expense ledger built with Expo React Native. Each ledger is identified by a key shared between two partners; the app tracks who paid how much and whether expenses are split "half" or "full".

## Architecture

- **Language/Framework**: TypeScript strict mode, Expo Router.
- **State Management**: Zustand (`useLedgerStore`, `useCategoryStore`, `useSyncStore`, `useUIStore`).
- **Local DB**: SQLite via `expo-sqlite`, accessed through typed helpers in `src/db/queries.ts`.
- **Sync Layer**: `SupabaseSyncService` in `src/utils/sync.ts` pushes/pulls changes and listens to realtime events via Supabase, using the ledger key as an RLS header.
- **Target Screen**: `src/app/(tabs)/index.tsx` (Ledger Dashboard).
- **Design System**: Neobrutalist Industrial — 3px black borders, hard 6px shadows, no border-radius on cards/buttons, uppercase labels, module-level `StyleSheet.create()`.

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|---|---|---|---|
| 1 | Exploration & Planning | Analyze the ledger dashboard, identify icon names, list structures, and check baseline tests/types. | None | DONE |
| 2 | UI Polish | Implement icon mapping, single-box list styling, and swipe-to-delete on dashboard rows. | M1 | DONE |
| 3 | Verification & Auditing | Run TypeScript checks, Jest tests, and forensic integrity audit. | M2 | DONE |

## Interface Contracts

### Icon Mapping

- Input: Database-stored icon identifier string containing underscores (e.g. `more_horiz`, `shopping_cart`).
- Output: Valid `MaterialIcons` hyphenated name (e.g. `more-horiz`, `shopping-cart`).

### List Layout

- Group container: Single `NeoCard` wrapper with a 3px border, 6px offset shadow, and inner child rows separated by horizontal dividers.
- Row layout: Horizontal flex containing category icon/info, amount, and (on swipe) a delete action.
- Delete interaction: Rows in the ledger dashboard use `react-native-gesture-handler`'s `Swipeable`. Swiping left reveals a red "DELETE" action; tapping it triggers a confirmation alert and soft-deletes the log.
