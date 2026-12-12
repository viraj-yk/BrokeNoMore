/**
 * Account and data API for BrokeNoMore.
 *
 * Routes (all same-origin, JSON):
 *   POST /api/auth/register  { name, email, password }  -> user + recovery code
 *   POST /api/auth/login     { email, password }        -> user
 *   POST /api/auth/logout                               -> { ok: true }
 *   GET  /api/auth/me                                   -> { user } or 401
 *   POST /api/auth/recover   { email, recoveryCode, password }
 *   GET  /api/state                                     -> { state } or null
 *   PUT  /api/state          { state }                  -> { savedAt }
 *
 * The user id always comes from the server-side session. A user id sent by the
 * client is never trusted and never read from the request body.
 */

import {
  clearSessionCookie,
  createSession,
  deleteSession,
  deleteUserSessions,
  generateRecoveryCode,
  hashPassword,
  hashRecoveryCode,
  normalizeEmail,
  passwordProblem,
  publicUser,
  safeEqual,
  sessionCookie,
  sessionUser,
  validEmail,
  verifyPassword,
} from "./auth.js";
import { getDatabase } from "./db.js";

const MAX_JSON_BYTES = 64 * 1024;
const MAX_STATE_BYTES = 2 * 1024 * 1024;
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const buckets = new Map();

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

function fail(status, message, code) {
  return json({ error: message, code }, status);
}

function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("cf-connecting-ip") || "local";
}

function rateLimit(request, name, limit, windowMs, message) {
  const key = `${name}:${clientIp(request)}`;
  const now = Date.now();
  const recent = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    throw new ApiError(429, message, "rate_limited");
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) buckets.clear();
}

/**
 * Origins the owner listed in APP_ALLOWED_ORIGINS, normalized.
 * Empty by default, so only this host is allowed until someone opts in.
 */
function allowedOrigins(env) {
  return String(env?.APP_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, "").toLowerCase())
    .filter(Boolean);
}

/**
 * CSRF guard: a browser that sends Origin must be on this host, or on an
 * exact origin listed in APP_ALLOWED_ORIGINS.
 *
 * The guard is needed behind the Vercel proxy: the browser sends
 * `Origin: https://<app>.vercel.app`, but inside the Worker the request URL is
 * the Worker host, so the hosts differ. The allowlist is the fix.
 *
 * Forwarded headers are NOT trusted for this decision. Any client can send
 * `x-forwarded-host`, so it cannot prove where a request came from. The Origin
 * header is set by the browser and cannot be changed by a web page.
 */
function sameOrigin(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // curl and server-to-server calls send no Origin
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  try {
    if (parsed.host === new URL(request.url).host) return true;
  } catch {
    /* fall through to the allowlist */
  }
  return allowedOrigins(env).includes(`${parsed.protocol}//${parsed.host}`.toLowerCase());
}

async function readJson(request, maxBytes = MAX_JSON_BYTES) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new ApiError(413, "Request body is too large.", "too_large");
  const raw = await request.text();
  if (raw.length > maxBytes) throw new ApiError(413, "Request body is too large.", "too_large");
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError(400, "Invalid JSON body.", "invalid_json");
  }
}

function requireName(value) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 1) throw new ApiError(400, "Enter your name.", "invalid_name");
  if (name.length > 80) throw new ApiError(400, "Use a shorter name.", "invalid_name");
  return name;
}

function requireEmail(value) {
  if (!validEmail(value)) throw new ApiError(400, "Enter a valid email address.", "invalid_email");
  return normalizeEmail(value);
}

function requirePassword(value) {
  const problem = passwordProblem(value);
  if (problem) throw new ApiError(400, problem, "invalid_password");
  return value;
}

async function findUserByEmail(db, email) {
  return db.first("SELECT * FROM users WHERE email = ?", [email]);
}

function withUser(stateRow, user) {
  if (!stateRow) return null;
  let state;
  try {
    state = JSON.parse(stateRow.state_json);
  } catch {
    return null;
  }
  if (!state || typeof state !== "object") return null;
  // Identity always comes from the users table, never from the saved blob.
  state.profile = {
    ...state.profile,
    name: user.name,
    email: user.email,
    isDemo: false,
  };
  state.isDemo = false;
  return state;
}

/* ------------------------------------------------------------------ */
/* Handlers                                                           */
/* ------------------------------------------------------------------ */

async function register(request, env) {
  rateLimit(request, "register", 20, 60 * 60 * 1000, "Too many sign-up attempts. Try again later.");
  const body = await readJson(request);
  const name = requireName(body?.name);
  const email = requireEmail(body?.email);
  const password = requirePassword(body?.password);

  const db = await getDatabase(env);
  if (await findUserByEmail(db, email)) {
    throw new ApiError(409, "An account with this email already exists.", "email_taken");
  }

  const now = new Date().toISOString();
  const id = `usr_${crypto.randomUUID()}`;
  const passwordHash = await hashPassword(password);
  const recoveryCode = generateRecoveryCode();
  const recoveryHash = await hashRecoveryCode(recoveryCode);

  try {
    await db.run(
      `INSERT INTO users (id, email, name, password_hash, recovery_hash, recovery_used, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`,
      [id, email, name, passwordHash, recoveryHash, now],
    );
  } catch {
    throw new ApiError(409, "An account with this email already exists.", "email_taken");
  }

  const token = await createSession(db, request, id);
  const user = { id, name, email, createdAt: now };
  return json(
    { user, recoveryCode },
    201,
    { "set-cookie": sessionCookie(request, token, SESSION_MAX_AGE_SECONDS) },
  );
}

async function login(request, env) {
  rateLimit(request, "login", 12, 15 * 60 * 1000, "Too many sign-in attempts. Try again in a few minutes.");
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) {
    throw new ApiError(400, "Enter your email and password.", "missing_credentials");
  }

  const db = await getDatabase(env);
  const row = await findUserByEmail(db, email);
  // Always run one hash comparison so a missing account takes similar time.
  const stored = row?.password_hash ?? "pbkdf2$sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  const ok = await verifyPassword(password, stored);
  if (!row || !ok) {
    throw new ApiError(401, "Email or password is incorrect.", "invalid_credentials");
  }

  const token = await createSession(db, request, row.id);
  return json(
    { user: publicUser(row) },
    200,
    { "set-cookie": sessionCookie(request, token, SESSION_MAX_AGE_SECONDS) },
  );
}

async function logout(request, env) {
  const db = await getDatabase(env);
  await deleteSession(db, request);
  return json({ ok: true }, 200, { "set-cookie": clearSessionCookie(request) });
}

async function me(request, env) {
  const db = await getDatabase(env);
  const user = await sessionUser(db, request);
  if (!user) throw new ApiError(401, "Not signed in.", "unauthenticated");
  return json({ user });
}

async function recover(request, env) {
  rateLimit(request, "recover", 10, 60 * 60 * 1000, "Too many recovery attempts. Try again later.");
  const body = await readJson(request);
  const email = requireEmail(body?.email);
  const password = requirePassword(body?.password);
  const code = String(body?.recoveryCode ?? "").trim();
  if (!code) throw new ApiError(400, "Enter your recovery code.", "invalid_recovery_code");

  const db = await getDatabase(env);
  const row = await findUserByEmail(db, email);
  const supplied = await hashRecoveryCode(code);
  if (!row || !row.recovery_hash || Number(row.recovery_used) === 1 || !safeEqual(supplied, row.recovery_hash)) {
    throw new ApiError(400, "That email and recovery code do not match.", "invalid_recovery_code");
  }

  await db.run(
    "UPDATE users SET password_hash = ?, recovery_hash = NULL, recovery_used = 1 WHERE id = ?",
    [await hashPassword(password), row.id],
  );
  // Every existing session ends, so a stolen cookie cannot survive a reset.
  await deleteUserSessions(db, row.id);
  return json({ ok: true }, 200, { "set-cookie": clearSessionCookie(request) });
}

async function updateProfile(request, env) {
  const db = await getDatabase(env);
  const user = await sessionUser(db, request);
  if (!user) throw new ApiError(401, "Sign in to change your profile.", "unauthenticated");
  const body = await readJson(request);
  const name = requireName(body?.name);
  const email = requireEmail(body?.email);
  const clash = await findUserByEmail(db, email);
  if (clash && clash.id !== user.id) {
    throw new ApiError(409, "Another account already uses this email.", "email_taken");
  }
  await db.run("UPDATE users SET name = ?, email = ? WHERE id = ?", [name, email, user.id]);
  return json({ user: { ...user, name, email } });
}

async function readState(request, env) {
  const db = await getDatabase(env);
  const user = await sessionUser(db, request);
  if (!user) throw new ApiError(401, "Sign in to load your data.", "unauthenticated");
  const row = await db.first("SELECT state_json, updated_at FROM user_state WHERE user_id = ?", [user.id]);
  return json({ state: withUser(row, user), updatedAt: row?.updated_at ?? null });
}

function validateState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new ApiError(400, "Send a state object.", "invalid_state");
  }
  if (typeof state.version !== "number") throw new ApiError(400, "State version is missing.", "invalid_state");
  if (!state.profile || typeof state.profile !== "object") {
    throw new ApiError(400, "State profile is missing.", "invalid_state");
  }
  if (typeof state.monthlyBudget !== "number" || !Number.isFinite(state.monthlyBudget)) {
    throw new ApiError(400, "State budget is invalid.", "invalid_state");
  }
  for (const key of ["expenses", "goals", "contributions", "claimedQuests", "ledger", "notifications", "subscriptions", "billSplits"]) {
    if (!Array.isArray(state[key])) throw new ApiError(400, `State ${key} is invalid.`, "invalid_state");
  }
  for (const expense of state.expenses) {
    if (!expense || typeof expense.id !== "string" || typeof expense.amount !== "number") {
      throw new ApiError(400, "A saved expense is invalid.", "invalid_state");
    }
  }
  return state;
}

async function writeState(request, env) {
  const db = await getDatabase(env);
  const user = await sessionUser(db, request);
  if (!user) throw new ApiError(401, "Sign in to save your data.", "unauthenticated");

  const body = await readJson(request, MAX_STATE_BYTES);
  const state = validateState(body?.state);
  // The stored blob can never carry a demo flag or another identity.
  const clean = {
    ...state,
    isDemo: false,
    profile: { ...state.profile, name: user.name, email: user.email, isDemo: false },
  };
  const serialized = JSON.stringify(clean);
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
    [user.id, serialized, now],
  );
  return json({ savedAt: now, bytes: serialized.length });
}

/* ------------------------------------------------------------------ */
/* Router                                                             */
/* ------------------------------------------------------------------ */

export async function handleApiRequest(request, env = {}) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  try {
    if (!sameOrigin(request, env)) {
      return fail(403, "Cross-origin requests are not allowed.", "cross_origin");
    }

    if (path === "/api/auth/register" && method === "POST") return await register(request, env);
    if (path === "/api/auth/login" && method === "POST") return await login(request, env);
    if (path === "/api/auth/logout" && method === "POST") return await logout(request, env);
    if (path === "/api/auth/me" && method === "GET") return await me(request, env);
    if (path === "/api/auth/recover" && method === "POST") return await recover(request, env);
    if (path === "/api/auth/profile" && method === "PATCH") return await updateProfile(request, env);
    if (path === "/api/state" && method === "GET") return await readState(request, env);
    if (path === "/api/state" && method === "PUT") return await writeState(request, env);

    return fail(404, "Unknown API route.", "not_found");
  } catch (error) {
    if (error instanceof ApiError) return fail(error.status, error.message, error.code);
    // Never echo internals or credentials back to the browser.
    return fail(500, "Something went wrong. Please try again.", "server_error");
  }
}
