import type { SQLiteDatabase } from 'expo-sqlite';

export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly up: (db: SQLiteDatabase) => void;
}

/**
 * Ordered list of database migrations. Empty until post-launch schema changes
 * are needed; `user_version` is still read so the app can detect manual schema
 * drift or future migration state.
 */
export const migrations: readonly Migration[] = [];

/**
 * Read SQLite's `user_version` PRAGMA.
 */
export function getUserVersion(db: SQLiteDatabase): number {
  const result = db.getFirstSync<{ user_version: number }>('PRAGMA user_version;');
  return result?.user_version ?? 0;
}
