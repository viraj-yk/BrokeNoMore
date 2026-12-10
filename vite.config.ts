import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { handleCoachRequest, handleCoachStatus } from "./server/coach-api.js";
import type { CoachEnv } from "./server/coach-api.js";

/**
 * Dev-only stand-in for the production Worker route. Reads the UnoRouter
 * credentials from the shell environment or a non-VITE_ .env entry, so they
 * are never inlined into the client bundle.
 */
function coachApi(runtimeEnv: CoachEnv): Plugin {
  const handler: Connect.NextHandleFunction = (req, res) => {
    // Reject an oversized or dishonest Content-Length before buffering.
    if (Number(req.headers["content-length"] || 0) > 32 * 1024) {
      res.statusCode = 413;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: "Request body is too large.", code: "too_large" }));
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let aborted = false;
    req.on("data", (chunk: Buffer) => {
      if (aborted) return;
      size += chunk.length;
      if (size > 32 * 1024) {
        aborted = true;
        res.statusCode = 413;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ error: "Request body is too large." }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", async () => {
      if (aborted) return;
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === "string") headers.set(key, value);
      }
      const base = `http://${req.headers.host ?? "127.0.0.1:5173"}`;
      const request = new Request(`${base}/api/coach`, {
        method: req.method ?? "GET",
        headers,
        body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
      });
      const response =
        req.method === "GET"
          ? handleCoachStatus(request, runtimeEnv)
          : await handleCoachRequest(request, runtimeEnv);
      res.statusCode = response.status;
      res.setHeader("content-type", response.headers.get("content-type") ?? "application/json");
      res.setHeader("cache-control", "no-store");
      res.end(await response.text());
    });
  };

  return {
    name: "brokenomore-coach-api",
    configureServer(server) {
      server.middlewares.use("/api/coach", handler);
    },
  };
}

export default defineConfig(({ mode }) => {
  // The "" prefix loads non-VITE_ variables too; they stay on the server only.
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [
      react(),
      coachApi({
        UNOROUTER_API_KEY: env.UNOROUTER_API_KEY,
        UNOROUTER_MODEL: env.UNOROUTER_MODEL,
        UNOROUTER_BASE_URL: env.UNOROUTER_BASE_URL,
      }),
    ],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      host: "127.0.0.1",
      port: 5173,
      // The proxy sources and credentials must never be served to the browser.
      fs: { deny: ["**/server/**", "**/.env", "**/.env.*"] },
    },
  };
});
