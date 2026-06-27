# Audit 01 — Git state, configs, package.json, env, lockfile

## Git history

- `git log --oneline` shows exactly **one commit**: `d35ccca Initial commit` from
  `create-expo-app 4.0.0` on 2026-06-25.
- That commit contains only the bare Expo template (52 files, ~9260 lines, mostly
  `package-lock.json` and starter components like `animated-icon.tsx`,
  `themed-text.tsx`, `explore.tsx`).
- **The entire HalfOrFull application is uncommitted.** Everything in `src/db/`,
  `src/stores/`, `src/components/`, `src/utils/`, `src/types/`, `src/constants/`,
  the new `src/app/(tabs)/`, `src/app/onboarding/`, `src/app/settings/`,
  `src/app/sync-history.tsx`, the new `src/app/_layout.tsx`, all the config files
  (`babel.config.js`, `metro.config.js`, `jest.config.js`, `eslint.config.js`),
  `app.json` (modified), `package.json` (modified), `supabase_schema.sql`,
  `PROJECT.md`, `.env`, `.agents/`, and `skills-lock.json` are **untracked**.
- `git status` shows the deleted template files (`src/app/explore.tsx`,
  `src/components/animated-icon.tsx`, etc.) as `deleted` — they were never
  committed as deleted because they were never committed at all past the template.

**Implication**: there is no incremental history. You cannot `git diff` to see what a
past agent changed. The only baseline is the Expo template.

## package.json — verified contents

### Dependencies (runtime)
- `expo ~56.0.12`, `react 19.2.3`, `react-native 0.85.3`, `react-dom 19.2.3`,
  `react-native-web ~0.21.0`
- `expo-router ~56.2.11`, `expo-linking`, `expo-constants`, `expo-status-bar`,
  `expo-splash-screen`, `expo-system-ui`
- `expo-sqlite ~56.0.5`, `expo-secure-store ~56.0.4`, `expo-crypto ~56.0.4`
- `@supabase/supabase-js ^2.108.2`
- `zustand ^5.0.14`
- `expo-font ~56.0.7`, `@expo-google-fonts/archivo-narrow ^0.4.2`,
  `@expo-google-fonts/hanken-grotesk ^0.4.3`
- `@expo/vector-icons ^15.1.1`, `expo-symbols ~56.0.6`
- `expo-haptics ~56.0.3`, `expo-clipboard ~56.0.4`, `expo-image ~56.0.11`,
  `expo-web-browser ~56.0.5`, `expo-device ~56.0.4`, `expo-glass-effect ~56.0.4`
- `react-native-gesture-handler ~2.31.1`, `react-native-reanimated 4.3.1`,
  `react-native-worklets 0.8.3`, `react-native-safe-area-context ~5.7.0`,
  `react-native-screens 4.25.2`
- `@expo/ui ~56.0.18`

### Dev dependencies
- `typescript ~6.0.3`, `@types/react ~19.2.2`, `@types/jest ^29.5.11`
- `jest ^29.7.0`, `jest-expo ~56.0.5`, `ts-jest ^29.1.1`, `react-test-renderer ^19.2.7`,
  `@react-native/jest-preset ^0.86.0`, `@testing-library/react-native ^14.0.1`,
  `@testing-library/jest-native ^5.4.3`
- `eslint ^9.0.0`, `eslint-config-expo ~56.0.4`

### Scripts
```json
{
  "start": "expo start",
  "reset-project": "node ./scripts/reset-project.js",
  "android": "expo start --android",
  "ios": "expo start --ios",
  "web": "expo start --web",
  "lint": "expo lint",
  "test": "jest"
}
```

### Missing / recommended scripts
- **No `typecheck` script.** Recommend adding `"typecheck": "tsc --noEmit"`.
- `reset-project` is the dangerous Expo template script that would delete `src/` and
  `scripts/`. Should be removed.

### Notable dependency observations
- `@expo/ui` is installed but I did not see it imported in `src/`. Worth grepping to
  confirm whether it's used.
- `react-native-reanimated` v4 and `react-native-worklets` are installed but the app
  uses the legacy `Animated` API everywhere — Reanimated may be unused.
- `expo-glass-effect` is installed but no glass effect usage was seen in components
  I read.
- `expo-image` is installed but the components use plain `Image` (or none). Verify usage.
- `expo-symbols` is installed; verify usage.

## babel.config.js

```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      'babel-preset-expo',
    ],
  };
};
```

**Only `babel-preset-expo`. No NativeWind preset.** This is the strongest proof that
NativeWind is not actually wired up despite AGENTS.md / PROJECT.md claiming it is.

## metro.config.js

```js
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');  // for expo-sqlite web support
module.exports = config;
```

Minimal. No NativeWind transformer. The `wasm` extension is for `expo-sqlite` web.

## tsconfig.json

- Extends `expo/tsconfig.base`.
- `strict: true` — good.
- `types: ["jest"]` — fine.
- Path aliases: `@/*` → `./src/*`, `@/assets/*` → `./assets/*`.
- Includes `**/*.ts`, `**/*.tsx`, `.expo/types/**/*.ts`, `expo-env.d.ts`.

## jest.config.js

```js
module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)',
  ],
  setupFilesAfterEnv: [],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
};
```

- `setupFilesAfterEnv: []` — could add `@testing-library/jest-native` if extended
  matchers are wanted.
- `transformIgnorePatterns` lists `native-base` and `react-native-svg` even though
  neither is a dependency. Harmless but stale.

## eslint.config.js

Uses the new flat-config format with `eslint-config-expo/flat`. Ignores `dist/*`.
Nothing project-specific.

## app.json

- `name: "Half or Full"`, `slug: "half-or-full"`, `scheme: "halforfull"`,
  `version: "1.0.0"`.
- `userInterfaceStyle: "automatic"` — but the app has no dark theme (single palette in
  `colors.ts`). This is misleading; should be `"light"` or a dark palette added.
- Plugins: `expo-router` (with COEP/COOP headers for web), `expo-splash-screen`
  (background `#FAF8F5`), `expo-sqlite`, `expo-secure-store`.
- `experiments.typedRoutes: true` and `reactCompiler: true` — both advanced features
  enabled. Worth confirming the React Compiler isn't causing the `react-hooks/refs`
  lint complaints (the compiler is strict about refs).

## expo-env.d.ts

```ts
/// <reference types="expo/types" />
// NOTE: This file should not be edited and should be in your git ignore
```

Auto-generated. Already gitignored.

## .gitignore

Default Expo gitignore. **Notable gap**: ignores `.env*.local` but NOT plain `.env`.
So the existing `.env` (with real Supabase URL + anon key) would be committed if
someone runs `git add .`. **This is a security risk** — see `CLEANUP_PLAN.md` item #2.

## .env (verified contents, redacted)

```
EXPO_PUBLIC_SUPABASE_URL=<real supabase url>
EXPO_PUBLIC_SUPABASE_ANON_KEY=<real publishable key>
EXPO_PUBLIC_SUPABASE_KEY=<duplicate of anon key>
```

- `EXPO_PUBLIC_SUPABASE_KEY` is unused — `src/utils/supabase.ts` only reads
  `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- The anon/publishable key is safe to expose in a mobile app (it's protected by RLS),
  but the file still shouldn't be committed — it makes rotation painful.

## skills-lock.json

Locks 6 project-specific skills (all already loaded by opencode):
`building-native-ui`, `expo-tailwind-setup`, `javascript-typescript-jest`,
`native-data-fetching`, `supabase`, `supabase-postgres-best-practices`.

## .vscode/

- `extensions.json` and `settings.json` are tracked. `settings.json` enables
  `source.fixAll`, `source.organizeImports`, and `source.sortMembers` on save.
  Fine to keep.
