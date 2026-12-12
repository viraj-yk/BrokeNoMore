# Team deployment guide: AI Money Coach (UnoRouter)

This guide shows your team how to run and deploy the AI Money Coach. The coach needs a server. The single-file HTML export has no server, so it cannot answer with AI. Build and deploy from this repository.

Repository: <https://github.com/viraj-yk/BrokeNoMore> (branch `main`).

Nothing in this guide was done for you. Do not deploy from a shared account. Each person uses their own authorized access.

---

## 1. The server code is in the repository

These files are on `main` and were checked through the GitHub API:

| Path | Job | Runs where |
| --- | --- | --- |
| `server/coach-api.js` | The proxy. Reads the secrets, validates the request, calls UnoRouter, returns the reply. | Server only |
| `server/coach-api.d.ts` | Types for the dev server plugin. | Build time |
| `server/api.js` | Account routes (`/api/auth/*`) and per-user data (`/api/state`). | Server only |
| `server/auth.js` | Password hashing, sessions and cookies. | Server only |
| `server/db.js` | Database adapter for D1 and local SQLite, plus the schema. | Server only |
| `server/schema.sql` | The same schema, for the production database. | Once per database |
| `freebuff-sites-build/worker.js` | Production entry. Sends `/api/coach` and `/api/*` to the server code, and every other path to the static files. | Worker |
| `freebuff-sites-build/coach-api.js` | Exact copy of `server/coach-api.js`. | Worker |
| `freebuff-sites-build/api.js`, `auth.js`, `db.js` | Exact copies of the account modules. | Worker |
| `freebuff-sites-build/manifest.json` | Says the entry point is `worker.js` and the static folder is `assets/`. | Worker host |
| `scripts/prepare-sites.mjs` | Builds the app and makes the copy above. | Your machine |
| `src/lib/coach-api.ts` | Browser client. Calls `/api/coach` on the same origin. | Browser |
| `src/components/MoneyCoach.tsx` | Coach UI, status check and offline fallback. | Browser |
| `vite.config.ts` | Dev server route for `/api/coach`. | Your machine |
| `.env.example` | Names of the variables only. No values. | — |

Open the folder: <https://github.com/viraj-yk/BrokeNoMore/tree/main/server>

The file `server/coach-api.js` is the only source of truth. Do not edit `freebuff-sites-build/coach-api.js` by hand. `bun run sites:prepare` copies it and fails if the two files differ.

## 2. How one coach message flows

1. The browser sends `POST /api/coach` to the same origin.
2. The Worker `worker.js` sees the path and calls `handleCoachRequest`.
3. That function reads `UNOROUTER_API_KEY` and `UNOROUTER_MODEL` from the server environment.
4. It calls `https://api.unorouter.com/v1/chat/completions` with the key in an `Authorization: Bearer` header.
5. It returns only `{ reply, model }` to the browser. The key never goes to the browser.

The browser bundle has no copy of the key. `dist/` and `freebuff-sites-build/assets/` were searched for `UNOROUTER` and the word is not there.

## 3. Get the two values

Ask the owner of the UnoRouter account for:

- `UNOROUTER_API_KEY` — the secret key.
- `UNOROUTER_MODEL` — the model name your account may use, for example the name shown in the UnoRouter console.

Do not send these values in chat, email, tickets or pull requests. Put them only into the local `.env` file or the host's secret store.

The UnoRouter account needs two more things. Only the account owner can do them while logged in:

1. Grant the model providers at <https://unorouter.com/consents>. One consent covers every model of that provider. Without it the API answers `403 consent_required`, and the app shows code `consent_required`.
2. Add credit for a paid model, or use a free model. A free model name ends with `:free`. It needs no credit. Without credit a paid model answers `403 insufficient_user_quota`, and the app shows code `provider_quota`.

A tested example is `UNOROUTER_MODEL=gemini-3.6-flash:free`. This free model allows about one request per minute. A faster paid model needs credit on the account.

Test the account before you deploy. Run `node scripts/probe-model.mjs <model>`. A working account answers `status=200` with a reply.

## 4. Run it locally

```bash
git clone https://github.com/viraj-yk/BrokeNoMore.git
cd BrokeNoMore
bun install
cp .env.example .env
```

Edit `.env` and fill both lines:

```dotenv
UNOROUTER_API_KEY=your-key-here
UNOROUTER_MODEL=your-model-here
```

Then run:

```bash
bun run dev
```

Open `http://127.0.0.1:5173`, go to `#/app/dashboard`, then open the Money Coach.

Rules for these variables:

- No `VITE_` prefix. Vite copies every `VITE_` value into the browser bundle. The config loads the plain names on the server only.
- `.env` is in `.gitignore`. Keep it that way.
- `UNOROUTER_BASE_URL` is optional. Use it only to point at a local mock of the API during tests.

## 5. Deploy the Worker

```bash
bun install
bun run sites:prepare
```

This command type-checks, builds `dist/`, copies the build into `freebuff-sites-build/assets/`, copies the server modules into `freebuff-sites-build/`, and checks `manifest.json` and `server/schema.sql`.

Accounts also need a database. Create a D1 database, apply the schema once, and bind it to the Worker as `DB`:

```bash
npx wrangler d1 create brokenomore
npx wrangler d1 execute brokenomore --remote --file=server/schema.sql
```

Add the `DB` binding in the Worker settings (host dashboard or `wrangler.toml`). The schema is idempotent, so running it twice does nothing. Without this binding, the account routes return `500` and only the demo works.

Deploy the folder `freebuff-sites-build/` to your Worker host. The folder has three parts:

- `worker.js` — entry point.
- `coach-api.js` — the proxy module. The Worker imports it, so it must stay in the same folder.
- `assets/` — the built frontend, bound as `ASSETS`.

Set the secrets in the host, with your own account:

- Host dashboard: find Settings or Secrets for this Worker, then add `UNOROUTER_API_KEY` and `UNOROUTER_MODEL`.
- Cloudflare Workers CLI: `wrangler secret put UNOROUTER_API_KEY`, then `wrangler secret put UNOROUTER_MODEL`.

After the deploy, check the routing:

- `GET /api/coach` must reach `worker.js`, not the static files.
- Every other path must reach `assets/`, with the SPA fallback on, so `#/app/...` works.

The frontend needs no change. It calls `/api/coach` with a relative path, so it always talks to the same host that served the page.

## 6. Test a real request

Use a deployed URL or the local dev server. The dev server has the same routes.

Step 0. Check the account database and a fresh login round-trip:

```bash
curl -s -i https://your-site.example/api/auth/me
```

Expected: `401` with `{"error":"Not signed in.","code":"unauthenticated"}`. A `500` means the `DB` binding or `server/schema.sql` is missing.

Step 1. Check that the server sees the two values. The answer shows no key:

```bash
curl -s https://your-site.example/api/coach
```

Expected:

```json
{"configured":true,"model":"your-model-here"}
```

If you get `{"configured":false,...}`, the host does not have the secrets, or the deploy did not restart.

Step 2. Send one real message:

```bash
curl -s -X POST https://your-site.example/api/coach \
  -H 'content-type: application/json' \
  -d '{
    "messages": [{"role":"user","content":"Where am I spending the most?"}],
    "context": {"currency":"INR","monthlyTotal":"₹12,450","topCategory":"Shopping"}
  }'
```

Expected: `{"reply":"...","model":"..."}` with a real answer about the context.

Step 3. Confirm the same path in the UI. Open the Money Coach, send a question, and watch the Network tab. You should see one `POST /api/coach` with status 200.

Error codes to look for in the JSON body:

| HTTP | `code` | Meaning | Fix |
| --- | --- | --- | --- |
| 503 | `not_configured` | A secret is missing on the server. | Add both secrets and redeploy. |
| 502 | `provider_auth` | UnoRouter rejected the key. | Replace `UNOROUTER_API_KEY`. |
| 502 | `model_unavailable` | The model name is wrong or not allowed. | Fix `UNOROUTER_MODEL`. |
| 502 | `consent_required` | The account did not grant this model's providers. | Grant them at <https://unorouter.com/consents>, then retry. |
| 502 | `provider_quota` | The account has no credit for a paid model. | Add credit, or use a `:free` model. |
| 502 | `provider_forbidden` | Key balance, model allowlist or IP allowlist refused the key. | Check the key settings in UnoRouter. |
| 502 | `provider_unavailable` | UnoRouter or the upstream provider is busy. | Wait and retry. |
| 429 | `provider_rate_limited` | UnoRouter is limiting the account. | Wait, or check the plan. |
| 429 | `rate_limited` | One browser IP sent more than 15 messages in 5 minutes. | Wait a few minutes. |
| 504 | `timeout` | UnoRouter took longer than 25 seconds. | Try again. |
| 502 | `provider_unreachable` | The server cannot reach UnoRouter. | Check the host network. |

## 7. Keep the key secret

The proxy already does these things. Keep them when you change the code:

- It reads the key from the environment only.
- The status route returns `configured` and the model name. It never returns the key.
- Error text from UnoRouter is cut to 200 characters and any `sk-...` pattern is redacted.
- The key is not logged.

Check these points before you call the deploy done:

- In the browser, open DevTools, then Network, then `POST /api/coach`. The request body has messages and context only. The response has `reply` and `model` only.
- Search the built files: `grep -r UNOROUTER dist/ freebuff-sites-build/assets/` must print nothing. The same search on the files your host serves gives the same result.
- `git ls-files | grep -i '\.env$'` must print nothing. The repository has no `.env` file.
- The repository history has no key value. This was checked with `git log` before this guide was written.
- The single-file HTML export has no key and no server. Do not add a key to it.

If a key ever reaches a commit, the browser or a chat, treat it as lost. Make a new key in UnoRouter, replace the secret, and redeploy.

## 8. The offline fallback stays

The coach still works without UnoRouter, in a limited way:

- `getCoachStatus()` returns `configured: false` when the server has no secrets.
- `MoneyCoach.tsx` then shows the built-in insight cards from `src/lib/selectors.ts`.
- If a real request fails, the same cards appear with the error message.
- Typing is disabled while the coach is not configured, so a user sees no broken chat.

Do not delete this path. Do not make the app require the API key to start. Expenses, analytics and the city must work with no key at all.

## 9. Limits built into the proxy

| Limit | Value |
| --- | --- |
| Request body | 24 KB |
| Messages per request | 12 |
| Characters per message | 4000 |
| Context size | 12 KB |
| Upstream timeout | 25 seconds |
| Rate limit | 15 requests per IP per 5 minutes |
| Reply length | 600 tokens, temperature 0.4 |
| Cross-origin calls | Refused with 403 |

The browser client sends at most the last 10 messages.

## 10. Do not do these things

- Do not commit `.env`, a key, a token or a secret to GitHub.
- Do not prefix a secret with `VITE_`.
- Do not put a key in the HTML, the single-file export or any frontend code.
- Do not edit `freebuff-sites-build/coach-api.js`. Run `bun run sites:prepare` instead.
- Do not replace the repository with `BrokeNoMore-Complete-Source-Code.html`. That file is a read-only snapshot for sharing.
- Do not remove the offline fallback.

---

Questions about access go to the repository owner. Questions about the UnoRouter key go to the account owner.
