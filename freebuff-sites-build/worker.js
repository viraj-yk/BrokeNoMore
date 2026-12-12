import { handleCoachRequest, handleCoachStatus } from "./coach-api.js";
import { handleApiRequest } from "./api.js";

/**
 * Production entry. Serves the built SPA plus the server-side API.
 *
 * Accounts live in the D1 binding `env.DB`. UnoRouter credentials are Worker
 * secrets (Sites -> Secrets or `wrangler secret put`); they are never part of
 * the client bundle.
 *
 * coach-api.js, api.js, auth.js and db.js are synced copies of ../server/*
 * (see `bun run sites:prepare`) because the bundle can only reference modules
 * that live inside this folder.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/coach") {
      return request.method === "GET"
        ? handleCoachStatus(request, env)
        : handleCoachRequest(request, env);
    }
    if (url.pathname.startsWith("/api/")) {
      return handleApiRequest(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
