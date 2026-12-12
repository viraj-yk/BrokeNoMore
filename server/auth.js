/**
 * Passwords, sessions and cookies for the BrokeNoMore accounts.
 *
 * Web-standard APIs only (Web Crypto, Headers), so the same code runs in the
 * Cloudflare Worker, the Vite dev middleware and the Node test script.
 *
 * Secrets stay on the server: the session cookie holds a random token, and the
 * database keeps only its SHA-256 hash.
 */

const PBKDF2_ITERATIONS = 100000; // Cloudflare Workers caps PBKDF2 at 100k.
const PBKDF2_HASH = "SHA-256";
const SALT_BYTES = 16;
const KEY_BYTES = 32;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE = "bn_session";

/* ------------------------------------------------------------------ */
/* Encoding helpers                                                   */
/* ------------------------------------------------------------------ */

export function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(bytes = 32) {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return bytesToBase64Url(buffer);
}

/** Compare two strings without leaking length or timing. */
export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i += 1) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/* ------------------------------------------------------------------ */
/* Passwords                                                          */
/* ------------------------------------------------------------------ */

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: PBKDF2_HASH },
    key,
    KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

/** Returns `pbkdf2$sha256$<iterations>$<salt>$<hash>`. */
export async function hashPassword(password) {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$sha256$${PBKDF2_ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(hash)}`;
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 5 || parts[0] !== "pbkdf2" || parts[1] !== "sha256") return false;
  const iterations = Number(parts[2]);
  if (!Number.isFinite(iterations) || iterations < 10000) return false;
  try {
    const salt = base64UrlToBytes(parts[3]);
    const expected = base64UrlToBytes(parts[4]);
    const actual = await pbkdf2(password, salt, iterations);
    return safeEqual(bytesToBase64Url(actual), bytesToBase64Url(expected));
  } catch {
    return false;
  }
}

/** One-time password recovery code. Shown once when an account is created. */
export function generateRecoveryCode() {
  const raw = randomToken(12); // 16 URL-safe characters of entropy
  const groups = raw.slice(0, 12).toUpperCase().match(/.{1,4}/g) ?? [];
  return `BNM-${groups.join("-")}`;
}

export async function hashRecoveryCode(code) {
  const normalized = String(code || "").trim().toUpperCase().replace(/\s+/g, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return toHex(new Uint8Array(digest));
}

export async function hashSessionToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return toHex(new Uint8Array(digest));
}

/* ------------------------------------------------------------------ */
/* Cookies                                                            */
/* ------------------------------------------------------------------ */

export function readCookie(request, name) {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return null;
}

function isHttps(request) {
  try {
    if (new URL(request.url).protocol === "https:") return true;
  } catch {
    /* relative URLs are not https */
  }
  return request.headers.get("x-forwarded-proto") === "https";
}

export function sessionCookie(request, token, maxAgeSeconds) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps(request)) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(request) {
  return sessionCookie(request, "", 0);
}

/* ------------------------------------------------------------------ */
/* Users and sessions                                                 */
/* ------------------------------------------------------------------ */

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function validEmail(email) {
  const value = normalizeEmail(email);
  return value.length >= 5 && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/** At least 8 characters with a letter and a number. */
export function passwordProblem(password) {
  if (typeof password !== "string") return "Enter a password.";
  if (password.length < 8) return "Use at least 8 characters.";
  if (password.length > 200) return "Use at most 200 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Use at least one letter and one number.";
  }
  return null;
}

export function publicUser(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, email: row.email, createdAt: row.created_at };
}

export async function createSession(db, request, userId) {
  const token = randomToken(32);
  const tokenHash = await hashSessionToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);
  await db.run(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)",
    [
      tokenHash,
      userId,
      now.toISOString(),
      expires.toISOString(),
      (request.headers.get("user-agent") || "").slice(0, 180),
    ],
  );
  return token;
}

/** Session user for a request, or null. Deletes an expired session row. */
export async function sessionUser(db, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await hashSessionToken(token);
  const row = await db.first(
    `SELECT s.token_hash, s.expires_at, u.id, u.name, u.email, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
    [tokenHash],
  );
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    await db.run("DELETE FROM sessions WHERE token_hash = ?", [tokenHash]);
    return null;
  }
  return publicUser(row);
}

export async function deleteSession(db, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return;
  await db.run("DELETE FROM sessions WHERE token_hash = ?", [await hashSessionToken(token)]);
}

export async function deleteUserSessions(db, userId) {
  await db.run("DELETE FROM sessions WHERE user_id = ?", [userId]);
}
