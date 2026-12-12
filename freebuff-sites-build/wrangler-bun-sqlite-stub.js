/**
 * Bundler stub for `bun:sqlite`.
 *
 * `db.js` imports this module only inside `openLocalDatabase()`, which the
 * Worker never calls: the Worker always resolves its database from the D1
 * binding `env.DB`. Wrangler still resolves the dynamic import while it
 * builds the bundle, and `bun:sqlite` exists only in the Bun runtime, so the
 * build fails without a replacement.
 *
 * This stub keeps the build working. It throws if it is ever called in a real
 * request, which cannot happen on Cloudflare.
 */
export class Database {
  constructor() {
    throw new Error("bun:sqlite is not available in the Workers runtime. Use the D1 binding DB.");
  }
}
