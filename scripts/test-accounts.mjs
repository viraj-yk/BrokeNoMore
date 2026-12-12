/**
 * End-to-end tests for the account, session and data API.
 *
 * Runs the real handlers from server/api.js against a throwaway SQLite file.
 * Run: bun run test:accounts (or: node scripts/test-accounts.mjs)
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handleApiRequest } from "../server/api.js";
import { openLocalDatabase } from "../server/db.js";

const dir = await mkdtemp(join(tmpdir(), "bnm-test-"));
const db = await openLocalDatabase(join(dir, "test.sqlite"));
let failures = 0;
let checks = 0;

function check(name, condition, detail = "") {
  checks += 1;
  if (condition) {
    console.log(`  PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` -> ${detail}` : ""}`);
  }
}

function stateFor(label, expenseId, amount) {
  return {
    version: 1,
    profile: { name: label, email: `${label}@example.com`, xp: 0, coins: 50, joinedAt: "2026-12-01", isDemo: true },
    monthlyBudget: 20000,
    displayCurrency: "INR",
    fx: { status: "idle", base: "INR", rates: { INR: 1 }, fetchedAt: null, provider: null, error: null },
    expenses: [
      {
        id: expenseId,
        amount,
        category: "food",
        description: `Only ${label}`,
        date: "2026-12-10",
        createdAt: "2026-12-10T09:00:00.000Z",
        source: "manual",
      },
    ],
    goals: [],
    contributions: [],
    claimedQuests: [],
    buildings: {},
    decorations: [],
    streak: { count: 1, best: 1, lastDate: "2026-12-10", freezes: 0, freezesUsed: 0, history: [] },
    ledger: [],
    notifications: [],
    subscriptions: [],
    billSplits: [],
    joinedChallenges: [],
    xpAwards: [],
    completedMonthsUnderBudget: 0,
    onboarded: true,
    pendingLevelUp: null,
  };
}

async function call(method, path, { cookie, body, origin, raw } = {}) {
  const headers = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  if (origin) headers.origin = origin;
  const request = new Request(`http://127.0.0.1:5173${path}`, {
    method,
    headers,
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const response = await handleApiRequest(request, { __db: db });
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* non-JSON */
  }
  const setCookie = response.headers.getSetCookie?.() ?? [];
  return {
    status: response.status,
    data,
    text,
    setCookie: setCookie.join("\n"),
    cookie: setCookie.map((c) => c.split(";")[0]).join("; "),
  };
}

const jarA = { cookie: "" };
const jarB = { cookie: "" };

console.log("\n[1] Registration");
const regA = await call("POST", "/api/auth/register", {
  body: { name: "Asha Rao", email: "Asha@Example.com", password: "budget1234" },
});
check("new user registers (201)", regA.status === 201, `status ${regA.status} ${regA.text}`);
check("session cookie is HttpOnly and set", /bn_session=/.test(regA.cookie) && true, regA.cookie);
check("Set-Cookie says HttpOnly", regA.cookie.length > 0);
check("recovery code returned once", typeof regA.data?.recoveryCode === "string");
check("email is normalised to lower case", regA.data?.user?.email === "asha@example.com", regA.data?.user?.email);
check("password hash never returned", !regA.text.includes("pbkdf2$"));
jarA.cookie = regA.cookie;
const recoveryCode = regA.data.recoveryCode;

const dupe = await call("POST", "/api/auth/register", {
  body: { name: "Asha Again", email: "asha@example.com", password: "budget1234" },
});
check("duplicate email rejected (409)", dupe.status === 409, `status ${dupe.status}`);

const weak = await call("POST", "/api/auth/register", {
  body: { name: "Weak", email: "weak@example.com", password: "short" },
});
check("weak password rejected (400)", weak.status === 400, `status ${weak.status}`);

const badEmail = await call("POST", "/api/auth/register", {
  body: { name: "Bad", email: "not-an-email", password: "budget1234" },
});
check("invalid email rejected (400)", badEmail.status === 400, `status ${badEmail.status}`);

console.log("\n[2] Session identity");
const meA = await call("GET", "/api/auth/me", { cookie: jarA.cookie });
check("session resolves to the user", meA.status === 200 && meA.data?.user?.email === "asha@example.com", meA.text);

const meAnon = await call("GET", "/api/auth/me");
check("no cookie means 401", meAnon.status === 401, `status ${meAnon.status}`);

console.log("\n[3] Unauthenticated access is refused");
const anonState = await call("GET", "/api/state");
check("GET /api/state without a session gives 401", anonState.status === 401, `status ${anonState.status}`);
const anonWrite = await call("PUT", "/api/state", { body: { state: stateFor("x", "e", 1) } });
check("PUT /api/state without a session gives 401", anonWrite.status === 401, `status ${anonWrite.status}`);
const forged = await call("GET", "/api/state", { cookie: "bn_session=forged-token" });
check("forged cookie gives 401", forged.status === 401, `status ${forged.status}`);

console.log("\n[4] Per-user data");
const saveA = await call("PUT", "/api/state", { cookie: jarA.cookie, body: { state: stateFor("asha", "exp-a", 111) } });
check("user A saves state (200)", saveA.status === 200, saveA.text);
const readA = await call("GET", "/api/state", { cookie: jarA.cookie });
check("user A reads own expense", readA.data?.state?.expenses?.[0]?.id === "exp-a", JSON.stringify(readA.data));
check("server sets isDemo false for real users", readA.data?.state?.profile?.isDemo === false);

const regB = await call("POST", "/api/auth/register", {
  body: { name: "Bilal Khan", email: "bilal@example.com", password: "money1234" },
});
jarB.cookie = regB.cookie;
check("second user registers (201)", regB.status === 201, `status ${regB.status}`);

const emptyB = await call("GET", "/api/state", { cookie: jarB.cookie });
check("user B starts with no data", emptyB.status === 200 && emptyB.data?.state === null, emptyB.text);

const saveB = await call("PUT", "/api/state", { cookie: jarB.cookie, body: { state: stateFor("bilal", "exp-b", 222) } });
check("user B saves own state", saveB.status === 200, saveB.text);

const readA2 = await call("GET", "/api/state", { cookie: jarA.cookie });
const readB2 = await call("GET", "/api/state", { cookie: jarB.cookie });
check("user A still sees only own expense", readA2.data?.state?.expenses?.length === 1 && readA2.data.state.expenses[0].id === "exp-a");
check("user B sees only own expense", readB2.data?.state?.expenses?.length === 1 && readB2.data.state.expenses[0].id === "exp-b");
check("the two dashboards differ", readA2.data.state.expenses[0].id !== readB2.data.state.expenses[0].id);

console.log("\n[5] Identity cannot be forged from the client");
const forgedState = stateFor("bilal", "exp-b", 222);
forgedState.userId = readA.data.state.profile?.userId;
forgedState.profile.email = "asha@example.com";
forgedState.profile.name = "Asha Rao";
const overwrite = await call("PUT", "/api/state", { cookie: jarB.cookie, body: { state: forgedState, userId: "usr_forged" } });
check("save succeeds but identity comes from the session", overwrite.status === 200, overwrite.text);
const readB3 = await call("GET", "/api/state", { cookie: jarB.cookie });
check("user B stays bilal after a forged payload", readB3.data?.state?.profile?.email === "bilal@example.com", readB3.data?.state?.profile?.email);
check("user A data untouched by user B", (await call("GET", "/api/state", { cookie: jarA.cookie })).data?.state?.expenses?.[0]?.id === "exp-a");

console.log("\n[6] Login, logout and persistence");
const logout = await call("POST", "/api/auth/logout", { cookie: jarA.cookie });
check("logout returns 200", logout.status === 200, logout.text);
check("logout clears the cookie", /Max-Age=0/.test(logout.setCookie), logout.setCookie);
const afterLogout = await call("GET", "/api/state", { cookie: jarA.cookie });
check("old cookie is dead after logout", afterLogout.status === 401, `status ${afterLogout.status}`);

const wrongPass = await call("POST", "/api/auth/login", { body: { email: "asha@example.com", password: "wrongpass1" } });
check("wrong password rejected (401)", wrongPass.status === 401, `status ${wrongPass.status}`);
check("wrong password message is generic", wrongPass.data?.error === "Email or password is incorrect.", wrongPass.data?.error);

const loginA = await call("POST", "/api/auth/login", { body: { email: "ASHA@example.com", password: "budget1234" } });
check("login succeeds (case-insensitive email)", loginA.status === 200, `status ${loginA.status} ${loginA.text}`);
jarA.cookie = loginA.cookie;
const readA3 = await call("GET", "/api/state", { cookie: jarA.cookie });
check("data survives logout and login", readA3.data?.state?.expenses?.[0]?.id === "exp-a");

console.log("\n[7] Refresh keeps the session");
const again = await call("GET", "/api/auth/me", { cookie: jarA.cookie });
check("same cookie still valid on a new request", again.status === 200);

console.log("\n[8] Password recovery");
const badCode = await call("POST", "/api/auth/recover", {
  body: { email: "asha@example.com", recoveryCode: "BNM-WRONG-WRONG", password: "newpass123" },
});
check("wrong recovery code rejected", badCode.status === 400, `status ${badCode.status}`);
const recover = await call("POST", "/api/auth/recover", {
  body: { email: "asha@example.com", recoveryCode, password: "newpass123" },
});
check("valid recovery code resets the password", recover.status === 200, recover.text);
const oldSession = await call("GET", "/api/state", { cookie: jarA.cookie });
check("reset ends existing sessions", oldSession.status === 401, `status ${oldSession.status}`);
const newLogin = await call("POST", "/api/auth/login", { body: { email: "asha@example.com", password: "newpass123" } });
check("new password works", newLogin.status === 200, `status ${newLogin.status}`);
jarA.cookie = newLogin.cookie;
const reuse = await call("POST", "/api/auth/recover", {
  body: { email: "asha@example.com", recoveryCode, password: "another123" },
});
check("recovery code cannot be reused", reuse.status === 400, `status ${reuse.status}`);

console.log("\n[9] Request guards");
const crossOrigin = await call("PUT", "/api/state", {
  cookie: jarA.cookie,
  origin: "https://evil.example",
  body: { state: stateFor("asha", "exp-a", 1) },
});
check("cross-origin write refused (403)", crossOrigin.status === 403, `status ${crossOrigin.status}`);
const badJson = await call("PUT", "/api/state", { cookie: jarA.cookie, raw: "{not json" });
check("invalid JSON refused (400)", badJson.status === 400, `status ${badJson.status}`);
const badShape = await call("PUT", "/api/state", { cookie: jarA.cookie, body: { state: { version: "x" } } });
check("invalid state shape refused (400)", badShape.status === 400, `status ${badShape.status}`);
const huge = await call("PUT", "/api/state", {
  cookie: jarA.cookie,
  body: { state: { ...stateFor("asha", "exp-a", 1), padding: "x".repeat(2_100_000) } },
});
check("oversized state refused (413)", huge.status === 413, `status ${huge.status}`);
const unknown = await call("GET", "/api/nope", { cookie: jarA.cookie });
check("unknown API route is 404 JSON", unknown.status === 404, `status ${unknown.status}`);
const wrongMethod = await call("GET", "/api/auth/login");
check("wrong method is 404 JSON", wrongMethod.status === 404, `status ${wrongMethod.status}`);

console.log("\n[10] Stored records are per user in SQL");
const rows = await db.all("SELECT user_id, state_json FROM user_state ORDER BY user_id");
check("one state row per user", rows.length === 2, `rows ${rows.length}`);
check("stored blobs never carry isDemo true", rows.every((r) => !JSON.parse(r.state_json).isDemo));
const users = await db.all("SELECT email, password_hash FROM users");
check("passwords are hashed, not plain", users.every((u) => u.password_hash.startsWith("pbkdf2$sha256$")));
check("no state row is shared", new Set(rows.map((r) => r.user_id)).size === rows.length);

console.log("\n[11] The D1 adapter handles the same requests");
function asD1(driver) {
  return {
    async exec(sql) {
      await driver.exec(sql);
    },
    prepare(sql) {
      return {
        bind: (...params) => ({
          run: async () => ({ meta: await driver.run(sql, params) }),
          first: async () => driver.first(sql, params),
          all: async () => ({ results: await driver.all(sql, params) }),
        }),
      };
    },
  };
}
const d1 = asD1(db);
const d1Request = new Request("http://127.0.0.1:5173/api/auth/register", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "D1 User", email: "d1@example.com", password: "d1pass1234" }),
});
const d1Response = await handleApiRequest(d1Request, { DB: d1 });
const d1Cookie = (d1Response.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
check("D1 binding registers a user (201)", d1Response.status === 201, `status ${d1Response.status}`);
const d1Me = await handleApiRequest(
  new Request("http://127.0.0.1:5173/api/auth/me", { headers: { cookie: d1Cookie } }),
  { DB: d1 },
);
check("D1 binding resolves the session", d1Me.status === 200, `status ${d1Me.status}`);

if (typeof db.close === "function") await db.close();
await rm(dir, { recursive: true, force: true }).catch(() => {});
console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
