/**
 * Database access for the BrokeNoMore account system.
 *
 * The same schema runs on two drivers so the code stays in one place:
 *  - Cloudflare D1 in production (`env.DB`).
 *  - A local SQLite file in the Vite dev server and in the test script.
 *
 * Both drivers are wrapped in one small interface: run / first / all / exec.
 */

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  recovery_hash TEXT,
  recovery_used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS user_state (
  user_id TEXT PRIMARY KEY,
  state_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

/** Wrap a Cloudflare D1 binding. */
function d1Driver(db) {
  return {
    kind: "d1",
    async exec(sql) {
      await db.exec(sql);
    },
    async run(sql, params = []) {
      const result = await db.prepare(sql).bind(...params).run();
      return { changes: result?.meta?.changes ?? 0 };
    },
    async first(sql, params = []) {
      return (await db.prepare(sql).bind(...params).first()) ?? null;
    },
    async all(sql, params = []) {
      const result = await db.prepare(sql).bind(...params).all();
      return result?.results ?? [];
    },
  };
}

/** Wrap a synchronous SQLite handle from `bun:sqlite` or `node:sqlite`. */
function sqliteDriver(handle) {
  return {
    kind: "sqlite",
    async exec(sql) {
      handle.exec(sql);
    },
    async run(sql, params = []) {
      const result = handle.prepare(sql).run(...params);
      return { changes: Number(result?.changes ?? 0) };
    },
    async first(sql, params = []) {
      return handle.prepare(sql).get(...params) ?? null;
    },
    async all(sql, params = []) {
      return handle.prepare(sql).all(...params) ?? [];
    },
    async close() {
      handle.close();
    },
  };
}

/** Load `node:sqlite` or `bun:sqlite`, whichever runtime we are on. */
export async function openLocalDatabase(filename) {
  let handle;
  try {
    const { DatabaseSync } = await import("node:sqlite");
    handle = new DatabaseSync(filename);
  } catch {
    const { Database } = await import("bun:sqlite");
    handle = new Database(filename, { create: true });
  }
  handle.exec("PRAGMA journal_mode = WAL;");
  handle.exec("PRAGMA foreign_keys = ON;");
  const driver = sqliteDriver(handle);
  await driver.exec(SCHEMA);
  return driver;
}

/**
 * Resolve the database for a request environment.
 * `env.DB` is the D1 binding; `env.__db` lets the dev server and tests inject
 * an already-open local driver.
 */
export async function getDatabase(env = {}) {
  if (env.__db) return env.__db;
  if (env.DB) {
    const driver = d1Driver(env.DB);
    await driver.exec(SCHEMA);
    return driver;
  }
  throw new Error("No database is configured. Bind D1 as DB or start the dev server.");
}
