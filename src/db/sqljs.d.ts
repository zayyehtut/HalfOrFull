/**
 * Minimal type declarations for the sql.js asm build used in Jest tests.
 *
 * The asm variant avoids loading a .wasm file, which keeps the test setup
 * simple and deterministic in a Node/Jest environment.
 */

declare module 'sql.js/dist/sql-asm.js' {
  export type SqlValue = number | string | Uint8Array | null;
  export type BindParams = SqlValue[] | Record<string, SqlValue> | null;

  export interface QueryExecResult {
    columns: string[];
    values: SqlValue[][];
  }

  export interface Statement {
    bind(values?: BindParams): boolean;
    step(): boolean;
    getAsObject(values?: BindParams): Record<string, SqlValue>;
    free(): boolean;
  }

  export interface Database {
    close(): void;
    run(sql: string, params?: BindParams): Database;
    exec(sql: string, params?: BindParams): QueryExecResult[];
    prepare(sql: string, params?: BindParams): Statement;
    getRowsModified(): number;
  }

  export interface DatabaseConstructor {
    new (data?: ArrayLike<number> | null): Database;
  }

  export interface SqlJsStatic {
    Database: DatabaseConstructor;
  }

  export interface InitSqlJsStatic {
    (config?: Record<string, unknown>): Promise<SqlJsStatic>;
    readonly default: this;
  }

  const initSqlJs: InitSqlJsStatic;
  export default initSqlJs;
}
