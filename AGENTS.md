# Half or Full — Agent Rules

## Project Context

Half or Full is a 2-person, offline-first shared expense ledger mobile app built with Expo (React Native). Read `PROJECT.md` and this file before writing any code.

## Language & Framework Rules

- **TypeScript strict mode** is mandatory for all `.ts` and `.tsx` files. No `any` types.
- **Expo Router** for navigation. All screens go in `src/app/` using file-based routing.
- **Styling**: module-level `StyleSheet.create()`. NativeWind is not used.
- **Animation**: `react-native-reanimated` + worklets are the standard for press transforms and motion. Prefer `useSharedValue`, `useAnimatedStyle`, and `withTiming` over legacy `Animated`.
- **Zustand** for state management. Four stores: `useLedgerStore`, `useSyncStore`, `useCategoryStore`, `useUIStore`. Located in `src/stores/`.
- **expo-sqlite** for the local database. All database operations go through the `src/db/` module, never called directly from components.
- **expo-secure-store** for storing the ledger key. Never store the key in SQLite or AsyncStorage.
- **`userInterfaceStyle` is locked to `light`**. No dark palette exists; locking prevents native chrome from going dark while the app UI stays light.

## File Organization

```
src/
├── app/                    # Expo Router screens (file-based routing)
│   ├── _layout.tsx
│   ├── onboarding/
│   │   └── index.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx     # Hosts tab bar + AddExpenseSheet bottom sheet
│   │   ├── index.tsx       # Ledger Dashboard
│   │   └── settle.tsx      # Settle Ledger
│   ├── sync-history.tsx
│   └── settings/
│       ├── index.tsx
│       └── categories.tsx
├── components/             # Reusable UI components
│   ├── neo/                # Neobrutalist primitives (NeoCard, NeoButton, NeoPill, etc.)
│   ├── AddExpenseSheet.tsx # Bottom sheet toggled by uiStore.addSheetOpen
│   ├── ErrorBoundary.tsx   # Top-level React ErrorBoundary fallback
│   └── NeoErrorBanner.tsx  # Inline neobrutalist error banner
├── db/                     # Database layer
│   ├── schema.ts           # Table creation SQL
│   ├── migrations.ts       # Schema versioning stub (future-proofing)
│   ├── queries.ts          # All SQL queries as typed functions
│   ├── queries.test.ts     # Query tests
│   └── seed.ts             # Default category seed data
├── stores/                 # Zustand stores
│   ├── ledgerStore.ts
│   ├── syncStore.ts
│   ├── categoryStore.ts
│   └── uiStore.ts
├── types/                  # Shared TypeScript types
│   └── index.ts            # Log, Category, Ledger, Settlement interfaces
├── utils/                  # Utility functions
│   ├── balance.ts          # Balance calculation logic
│   ├── keyGenerator.ts     # Ledger key & short code generation
│   ├── resolveIcon.ts      # MaterialIcons name mapping
│   ├── supabase.ts         # Supabase client factory
│   └── sync.ts             # Sync service interface + SupabaseSyncService
└── constants/              # App-wide constants
    ├── colors.ts           # Color tokens
    └── icons.ts            # Icon name mappings
```

## Design System Rules (Neobrutalist Industrial)

### NON-NEGOTIABLE Visual Rules

1. **Borders**: All interactive elements (buttons, cards, inputs) must have a 3px `#1c1b1b` border.
2. **Shadows**: Cards and buttons use hard offset shadows: `6px 6px 0px 0px rgba(0,0,0,1)`. Build shadows with absolute-positioned `View`s or `StyleSheet` transforms.
3. **Press state**: On press, elements translate `(2px, 2px)` and the shadow visually reduces. Implement with Reanimated worklets where possible.
4. **No border-radius** on cards and buttons. Exception: status pills use `rounded-full`.
5. **Uppercase** all button labels, headers, tab labels, and navigation text.
6. **Colors**: Use the M3-extended palette from `constants/colors.ts`. Primary action: `#facc15`. Backgrounds: `#fcf9f8`.
7. **Fonts**: Headlines = `Archivo Narrow` (bold). Body/Labels = `Hanken Grotesk`.

### Component Naming

- All neobrutalist primitive components live in `components/neo/` and are prefixed with `Neo`: `NeoButton`, `NeoCard`, `NeoInput`, `NeoPill`, `NeoToggle`.
- Screen-specific components live alongside their screen or in `components/`.

## Data Model Rules

1. **UUIDs everywhere.** All primary keys are `TEXT` columns using `crypto.randomUUID()`. Never use auto-increment.
2. **Append-only logs.** Expense logs are NEVER updated. To correct a mistake, soft-delete and re-create.
3. **Soft delete.** Set `deleted_at` timestamp. Never hard-delete rows. Always filter `WHERE deleted_at IS NULL` in queries.
4. **sync_status column** on all synced tables: `'pending'` | `'synced'` | `'failed'`. Default: `'pending'`.
5. **ledger_key column** on all tables except `ledgers` itself. This enables (a) RLS isolation today and (b) future multi-ledger support if/when needed. Keep it.
6. **is_default for protected categories.** Use the `is_default` flag to mark protected categories. Never check category names for protection logic.

## State Management Rules

1. Zustand stores hydrate from SQLite on app start.
2. Target pipeline: Component → Store Action → SQLite Write → State Update.
3. Never read directly from SQLite in components. Always go through the store.
4. Stores expose computed values (e.g., `netBalance`, `unsettledLogs`, `pendingSyncCount`).

## Sync Rules

1. Phase 2 (Supabase) is **DONE**. `SupabaseSyncService` in `src/utils/sync.ts` handles push, pull, and realtime subscriptions. `LocalOnlySyncService` remains as a fallback.
2. The UI does not call `syncAll` directly in the ideal architecture. A future `SyncCoordinator` will subscribe to Zustand store changes and auto-trigger `syncAll` when `pendingCount > 0`.
3. Handle remote `DELETE` realtime events by soft-deleting the local row matching `payload.old.id`.

## Error Handling Rules

1. **Typed database errors.** All database errors are surfaced as a typed `DbError` with `{ type: 'database' | 'validation' | 'not_found'; message: string; cause?: unknown }`. Low-level SQLite calls in `src/db/queries.ts` are wrapped by `safeDbCall(fn)`, which catches exceptions and rethrows them as `DbError`.
2. **Top-level `ErrorBoundary`.** A React class `ErrorBoundary` wraps the app in `src/app/_layout.tsx`. If a render crash occurs, it shows a neobrutalist fallback card with the headline "SOMETHING WENT WRONG", explanatory body text, and a "RELOAD" `NeoButton`. Because `expo-updates` is not part of the project, the reload action resets the Zustand stores and navigates back to `/onboarding` so the user can recover.
3. **Store-level error state.** `ledgerStore` and `categoryStore` expose an `error: DbError | null` field plus a `clearError()` action. Async store actions clear stale errors at the start, catch any thrown error (wrapping raw exceptions as `DbError` when needed), set `error` state, and rethrow the typed error so callers can also react.
4. **Unified inline error UI.** Screens no longer use `Alert.alert('ERROR', ...)` for expected DB/action failures. Instead, they render the reusable `NeoErrorBanner` component (`src/components/NeoErrorBanner.tsx`) inline and dismiss it via `clearError()` / local state.
5. **Validation/help alerts may still use `Alert.alert`.** Field-level validation prompts (e.g. "REQUIRED", "INVALID AMOUNT") and informational help sheets are not error states and may keep using `Alert.alert` when inline placement is not practical.

## Testing Rules

1. Use **Jest** + **React Native Testing Library** for component and integration tests.
2. Test files live next to the file they test: `balance.test.ts` next to `balance.ts`.
3. Every database query function in `db/queries.ts` must have a corresponding test.
4. Every Zustand store action must have a test verifying the state transition.

## Git Commit Rules

1. Use conventional commits: `feat:`, `fix:`, `test:`, `chore:`, `docs:`.
2. One logical change per commit.
3. Branch naming: `feat/milestone-N-description` (e.g., `feat/milestone-2-onboarding`).
