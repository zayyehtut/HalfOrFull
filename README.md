# Half or Full

A 2-person, offline-first shared expense ledger built with Expo and React Native. Two partners share one ledger key, log expenses as "half" or "full" splits, and settle up when the balance drifts.

## Tech Stack

- **Framework**: Expo Router (React Native, TypeScript strict mode)
- **State**: Zustand
- **Local DB**: `expo-sqlite`
- **Sync/Backend**: Supabase (Realtime + Postgres) via `src/utils/sync.ts`
- **Styling**: module-level `StyleSheet.create()` with a Neobrutalist Industrial design system
- **Animation**: `react-native-reanimated` + worklets

## Project Docs

- [`PROJECT.md`](./PROJECT.md) — high-level architecture and milestone status
- [`AGENTS.md`](./AGENTS.md) — coding rules, file organization, and design system for contributors

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

The app reads these in `src/utils/supabase.ts`. The ledger key itself is stored with `expo-secure-store`, never in `.env`.

### 3. Apply the Supabase schema

Open the SQL Editor in your Supabase project and run the contents of [`supabase_schema.sql`](./supabase_schema.sql). This creates the mirrored Postgres tables and Row Level Security policies that the app relies on for multi-device sync.

## Available Scripts

```bash
npm start        # Start the Expo development server
npm run android  # Start for Android
npm run ios      # Start for iOS
npm run web      # Start for web
npm run lint     # Run ESLint
npm test         # Run Jest tests
npx tsc --noEmit # Run TypeScript type checking
```

## Running Tests

```bash
npm test
```

The test suite covers balance math, database queries, and Zustand store state transitions.

## Notes

- The app is designed as a **light-only** UI; `userInterfaceStyle` is locked to `light`.
- All primary keys are UUIDs. Rows are soft-deleted (`deleted_at`) rather than removed.
- Sync is implemented through a `SupabaseSyncService`; a `LocalOnlySyncService` remains as a fallback.
