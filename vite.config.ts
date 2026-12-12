/** Dev-only API middleware: runs the real server handlers against a local SQLite file. */
import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
import { handleCoachRequest, handleCoachStatus } from "./server/coach-api.js";
import type { CoachEnv } from "./server/coach-api.js";
import { handleApiRequest } from "./server/api.js";
import { openLocalDatabase } from "./server/db.js";
import type { LocalDatabase } from "./server/db.js";

const MAX_BODY_BYTES = 2 * 1024 * 1024;

/** Read the whole request body, refusing anything above the cap. */
function readBody(req: Connect.IncomingMessage): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        resolve(null);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/**
 * Dev-only stand-in for the production Worker routes. Uses the same handler
 * files as production, so auth and data rules cannot drift.
 */
function apiRoutes(runtimeEnv: CoachEnv, database: { db: Promise<LocalDatabase> | null }): Plugin {
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    const path = (req.url ?? "").split("?")[0];
    if (!path.startsWith("/api/")) return next();

    const body = req.method === "GET" || req.method === "HEAD" ? Buffer.alloc(0) : await readBody(req);
    if (body === null) {
      res.statusCode = 413;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: "Request body is too large.", code: "too_large" }));
      return;
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === "string") headers.set(key, value);
      else if (Array.isArray(value)) headers.set(key, value.join(", "));
    }
    const base = `http://${req.headers.host ?? "127.0.0.1:5173"}`;
    const request = new Request(`${base}${path}`, {
      method: req.method ?? "GET",
      headers,
      body: body.length ? body.toString("utf8") : undefined,
    });

    try {
      let response: Response;
      if (path === "/api/coach") {
        response = req.method === "GET" ? handleCoachStatus(request, runtimeEnv) : await handleCoachRequest(request, runtimeEnv);
      } else {
        if (!database.db) {
          const file = fileURLToPath(new URL("./.data/dev.sqlite", import.meta.url));
          mkdirSync(fileURLToPath(new URL("./.data", import.meta.url)), { recursive: true });
          database.db = openLocalDatabase(file);
        }
        response = await handleApiRequest(request, { ...runtimeEnv, __db: await database.db });
      }
      res.statusCode = response.status;
      for (const [key, value] of response.headers.entries()) {
        if (key === "set-cookie") continue;
        res.setHeader(key, value);
      }
      const cookies = response.headers.getSetCookie();
      if (cookies.length) res.setHeader("set-cookie", cookies);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error("[api] dev error", error);
      res.statusCode = 500;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: "Local API error.", code: "dev_error" }));
    }
  };

  return {
    name: "brokenomore-api",
    configureServer(server) {
      server.middlewares.use(handle);
    },
  };
}

export default defineConfig(({ mode }) => {
  // The "" prefix loads non-VITE_ variables too; they stay on the server only.
  const env = loadEnv(mode, process.cwd(), "");
  const database: { db: Promise<LocalDatabase> | null } = { db: null };
  const runtimeEnv = {
    UNOROUTER_API_KEY: env.UNOROUTER_API_KEY,
    UNOROUTER_MODEL: env.UNOROUTER_MODEL,
    UNOROUTER_BASE_URL: env.UNOROUTER_BASE_URL,
    APP_ALLOWED_ORIGINS: env.APP_ALLOWED_ORIGINS,
  };

  return {
    plugins: [react(), apiRoutes(runtimeEnv, database)],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      host: "127.0.0.1",
      port: 5173,
      // The proxy sources and credentials must never be served to the browser.
      fs: { deny: ["**/server/**", "**/.env", "**/.env.*", "**/.data/**"] },
    },
  };
});
