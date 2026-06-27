import type { SQLiteDatabase } from 'expo-sqlite';

let dbInstance: SQLiteDatabase | null = null;

export function setDatabase(db: SQLiteDatabase): void {
  dbInstance = db;
}

export function getDatabase(): SQLiteDatabase {
  if (!dbInstance) {
    throw new Error('Database not initialized');
  }
  return dbInstance;
}
