export interface LocalDatabase {
  kind: "d1" | "sqlite";
  exec(sql: string): Promise<void>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  first(sql: string, params?: unknown[]): Promise<Record<string, unknown> | null>;
  all(sql: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
}

export const SCHEMA: string;
export function openLocalDatabase(filename: string): Promise<LocalDatabase>;
export function getDatabase(env?: { DB?: unknown; __db?: unknown }): Promise<LocalDatabase>;
