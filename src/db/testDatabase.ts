/**
 * Test helper that backs the Expo SQLite API with an in-memory sql.js database.
 *
 * This lets query and store-action tests run real SQL in Node instead of
 * hand-rolling a SQL string parser. Only the synchronous methods used by the
 * app (`runSync`, `getAllSync`, `getFirstSync`, `withTransactionSync`) are
 * wired to sql.js; async variants delegate to their sync counterparts.
 */

import type { SQLiteDatabase, SQLiteRunResult } from 'expo-sqlite';
import initSqlJs from 'sql.js/dist/sql-asm.js';
import type {
  BindParams,
  Database,
  DatabaseConstructor,
  SqlValue,
} from 'sql.js/dist/sql-asm.js';

let sqlModulePromise: Promise<{ Database: DatabaseConstructor }> | null = null;

async function getSqlModule(): Promise<{ Database: DatabaseConstructor }> {
  if (!sqlModulePromise) {
    sqlModulePromise = initSqlJs();
  }
  return sqlModulePromise;
}

type TestBindValue = string | number | boolean | null;
type TestBindParams = TestBindValue[] | Record<string, TestBindValue>;

function toSqlParams(params?: TestBindParams): BindParams {
  if (params === undefined) return null;
  return params as BindParams;
}

function normalizeRow(row: Record<string, SqlValue>): Record<string, SqlValue | boolean> {
  const normalized: Record<string, SqlValue | boolean> = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[key] = key === 'is_default' ? Boolean(value) : value;
  }
  return normalized;
}

class SqlJsDatabase {
  private db: Database;
  private inTransaction = false;

  constructor(db: Database) {
    this.db = db;
  }

  runSync(source: string, params?: TestBindParams): SQLiteRunResult {
    this.db.run(source, toSqlParams(params));
    const changes = this.db.getRowsModified();
    let lastInsertRowId = 0;

    if (changes > 0) {
      const stmt = this.db.prepare('SELECT last_insert_rowid()');
      stmt.step();
      const result = stmt.getAsObject();
      stmt.free();
      const rowId = result['last_insert_rowid()'];
      if (typeof rowId === 'number') {
        lastInsertRowId = rowId;
      }
    }

    return { lastInsertRowId, changes };
  }

  getAllSync<T>(source: string, params?: TestBindParams): T[] {
    const stmt = this.db.prepare(source, toSqlParams(params));
    const rows: Record<string, SqlValue | boolean>[] = [];
    while (stmt.step()) {
      rows.push(normalizeRow(stmt.getAsObject()));
    }
    stmt.free();
    return rows as T[];
  }

  getFirstSync<T>(source: string, params?: TestBindParams): T | null {
    const stmt = this.db.prepare(source, toSqlParams(params));
    const hasRow = stmt.step();
    if (!hasRow) {
      stmt.free();
      return null;
    }
    const row = normalizeRow(stmt.getAsObject());
    stmt.free();
    return row as T;
  }

  withTransactionSync(task: () => void): void {
    try {
      this.inTransaction = true;
      this.runSync('BEGIN TRANSACTION');
      task();
      this.runSync('COMMIT');
    } catch (error) {
      this.runSync('ROLLBACK');
      throw error;
    } finally {
      this.inTransaction = false;
    }
  }

  execSync(source: string): void {
    this.db.exec(source);
  }

  closeSync(): void {
    this.db.close();
  }

  isInTransactionSync(): boolean {
    return this.inTransaction;
  }

  async runAsync(source: string, params?: TestBindParams): Promise<SQLiteRunResult> {
    return this.runSync(source, params);
  }

  async getAllAsync<T>(source: string, params?: TestBindParams): Promise<T[]> {
    return this.getAllSync<T>(source, params);
  }

  async getFirstAsync<T>(source: string, params?: TestBindParams): Promise<T | null> {
    return this.getFirstSync<T>(source, params);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    try {
      this.inTransaction = true;
      this.runSync('BEGIN TRANSACTION');
      await task();
      this.runSync('COMMIT');
    } catch (error) {
      this.runSync('ROLLBACK');
      throw error;
    } finally {
      this.inTransaction = false;
    }
  }
}

export async function createTestDatabase(): Promise<SQLiteDatabase> {
  const SQL = await getSqlModule();
  const db = new SQL.Database();
  return new SqlJsDatabase(db) as unknown as SQLiteDatabase;
}
