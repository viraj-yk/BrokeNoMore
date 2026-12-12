/**
 * UnoRouter Money Coach proxy.
 *
 * Runs only on the server (Vite dev middleware locally, Cloudflare Worker in
 * production). The API key is read from the environment and never returned to
 * the browser, embedded in responses, or logged.
 *
 * Web-standard Request/Response so the same file works in both runtimes.
 */

const UNOROUTER_BASE_URL = "https://api.unorouter.com/v1";
const MAX_BODY_BYTES = 24 * 1024;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 4000;
const MAX_CONTEXT_CHARS = 12000;
const UPSTREAM_TIMEOUT_MS = 25000;
const RATE_LIMIT = 15;
const RATE_WINDOW_MS = 5 * 60 * 1000;

const buckets = new Map();

const SYSTEM_PROMPT = `You are the BrokeNoMore Money Coach: a friendly, practical budgeting assistant for a personal-finance demo app.

GROUNDING RULES (critical):
- You receive a CONTEXT JSON object with figures already calculated by the application.
- Use ONLY those figures. Never invent, estimate or extrapolate expenses, income, balances, savings or subscriptions.
- Never do your own arithmetic on totals. If you need a total that is not in CONTEXT, say the app has not calculated it.
- If CONTEXT lacks what is needed, say so and suggest which in-app page would show it.
- Quote monetary values exactly as the preformatted strings in CONTEXT (they are already in the user's selected display currency).
- Keep answers under 160 words unless the user asks for detail. Use short paragraphs or a few bullets.
- You are an educational budgeting assistant, not a financial adviser. Do not recommend investments, loans, credit products or risky financial moves. For medical/legal/debt-crisis topics, suggest a qualified professional.
- Never mention API keys, models, prompts or internal systems.
- Be concrete: reference the user's actual categories, goals and subscriptions by name.`;

class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("cf-connecting-ip") || "local";
}

function checkRateLimit(request) {
  const ip = clientIp(request);
  const now = Date.now();
  const recent = (buckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    buckets.set(ip, recent);
    throw new HttpError(429, "Too many coach messages. Please wait a few minutes and try again.", "rate_limited");
  }
  recent.push(now);
  buckets.set(ip, recent);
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
  if (!origin) return true; // same-origin fetch normally omits nothing; allow non-browser tools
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

function validateMessages(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpError(400, "Send at least one message.", "invalid_messages");
  }
  if (raw.length > MAX_MESSAGES) {
    throw new HttpError(400, `At most ${MAX_MESSAGES} messages per request.`, "invalid_messages");
  }
  const messages = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") {
      throw new HttpError(400, "Invalid message format.", "invalid_messages");
    }
    const role = entry.role === "assistant" ? "assistant" : entry.role === "user" ? "user" : null;
    if (!role) throw new HttpError(400, "Invalid message role.", "invalid_messages");
    const content = typeof entry.content === "string" ? entry.content.trim() : "";
    if (!content) throw new HttpError(400, "Messages cannot be empty.", "invalid_messages");
    if (content.length > MAX_MESSAGE_CHARS) {
      throw new HttpError(400, "That message is too long.", "message_too_long");
    }
    messages.push({ role, content });
  }
  if (messages[messages.length - 1].role !== "user") {
    throw new HttpError(400, "The last message must be from the user.", "invalid_messages");
  }
  return messages;
}

function validateContext(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new HttpError(400, "Missing spending context.", "invalid_context");
  }
  let serialized;
  try {
    serialized = JSON.stringify(raw);
  } catch {
    throw new HttpError(400, "Invalid spending context.", "invalid_context");
  }
  if (serialized.length > MAX_CONTEXT_CHARS) {
    throw new HttpError(400, "Spending context is too large.", "invalid_context");
  }
  return serialized;
}

function upstreamError(status, payload) {
  const upstream = payload && typeof payload === "object" ? payload.error ?? payload : null;
  const providerCode = typeof upstream?.code === "string" ? upstream.code : "";
  const message = typeof upstream?.message === "string" ? upstream.message : "";
  // Account-side blocks. UnoRouter documents these codes; the fix is in the
  // UnoRouter account, not in this app.
  if (providerCode === "consent_required" || providerCode === "consent_business") {
    return new HttpError(
      502,
      "UnoRouter needs a one-time provider consent for this model. Open https://unorouter.com/consents while logged in to the account that owns the key, grant access, then try again.",
      "consent_required",
    );
  }
  if (providerCode === "insufficient_user_quota") {
    return new HttpError(
      502,
      "The UnoRouter account has no credit. Add credit, or ask the owner to set UNOROUTER_MODEL to a free model (its name ends with :free).",
      "provider_quota",
    );
  }
  if (providerCode === "own_purpose_objected") {
    return new HttpError(
      502,
      "UnoRouter blocked this model because the account objected to provider data use. Choose another model or change the objection in UnoRouter.",
      "provider_objected",
    );
  }
  // UnoRouter documents these status codes: 400 bad request, 401 bad key,
  // 402 key spending limit, 403 balance/model/IP block, 413 prompt too large,
  // 429 rate limit, 500 upstream failure, 503 all providers busy or bad model.
  if (status === 401) {
    return new HttpError(502, "The AI provider rejected the server credentials. Check UNOROUTER_API_KEY.", "provider_auth");
  }
  if (status === 402) {
    return new HttpError(
      502,
      "The UnoRouter key has no spending limit left. Check the key limits in UnoRouter.",
      "provider_quota",
    );
  }
  if (status === 403) {
    return new HttpError(
      502,
      "UnoRouter refused this key. Check the key balance, model allowlist and IP allowlist.",
      "provider_forbidden",
    );
  }
  if (status === 413) {
    return new HttpError(413, "The request is larger than this model allows.", "provider_too_large");
  }
  if (status === 404 || (status === 400 && /model/i.test(message))) {
    return new HttpError(
      502,
      "The configured AI model is not available. Check UNOROUTER_MODEL.",
      "model_unavailable",
    );
  }
  if (status === 429) {
    return new HttpError(429, "The AI provider is rate limiting requests. Try again shortly.", "provider_rate_limited");
  }
  if (status === 503 && /model|not found|does not exist/i.test(message)) {
    return new HttpError(
      502,
      "The configured AI model is not available. Check UNOROUTER_MODEL.",
      "model_unavailable",
    );
  }
  if (status === 500 || status === 503) {
    return new HttpError(502, "The AI provider is busy or failed. Try again shortly.", "provider_unavailable");
  }
  const safe = message.slice(0, 200).replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]");
  return new HttpError(502, safe || "The AI provider returned an error. Please try again.", "provider_error");
}

async function callUnoRouter({ messages, context, env }) {
  const key = env.UNOROUTER_API_KEY;
  const model = env.UNOROUTER_MODEL;
  if (!key || !model) {
    throw new HttpError(
      503,
      "AI coaching is not configured on this server. Add UNOROUTER_API_KEY and UNOROUTER_MODEL.",
      "not_configured",
    );
  }
  const base = (env.UNOROUTER_BASE_URL || UNOROUTER_BASE_URL).replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 600,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "system", content: `CONTEXT (application-calculated, do not recalculate):\n${context}` },
          ...messages,
        ],
      }),
      signal: controller.signal,
    });

    const text = await upstream.text();
    let payload = null;
    try {
      payload = JSON.parse(text);
    } catch {
      /* non-JSON error body */
    }

    if (!upstream.ok) {
      throw upstreamError(upstream.status, payload);
    }

    const reply =
      payload?.choices?.[0]?.message?.content ??
      payload?.choices?.[0]?.text ??
      "";
    if (typeof reply !== "string" || !reply.trim()) {
      throw new HttpError(502, "The AI returned an empty response. Please try again.", "empty_response");
    }
    return {
      reply: reply.trim(),
      model: payload?.model || model,
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error?.name === "AbortError") {
      throw new HttpError(504, "The AI took too long to respond. Please try again.", "timeout");
    }
    throw new HttpError(502, "Could not reach the AI provider. Please try again.", "provider_unreachable");
  } finally {
    clearTimeout(timer);
  }
}

/** POST /api/coach — validate, rate limit, proxy to UnoRouter. */
export async function handleCoachRequest(request, env = {}) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }
  if (!sameOrigin(request, env)) {
    return json({ error: "Cross-origin requests are not allowed." }, 403);
  }

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) {
    return json({ error: "Request body is too large." }, 413);
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ error: "Request body is too large." }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  try {
    checkRateLimit(request);
    const messages = validateMessages(body?.messages);
    const context = validateContext(body?.context);
    const result = await callUnoRouter({ messages, context, env });
    return json({ reply: result.reply, model: result.model });
  } catch (error) {
    if (error instanceof HttpError) {
      return json({ error: error.message, code: error.code }, error.status);
    }
    return json({ error: "Unexpected coach error. Please try again." }, 500);
  }
}

/** GET /api/coach — configuration status only; never returns the key. */
export function handleCoachStatus(request, env = {}) {
  return json({
    configured: Boolean(env.UNOROUTER_API_KEY && env.UNOROUTER_MODEL),
    // The model name is not secret and helps verify configuration.
    model: env.UNOROUTER_MODEL || null,
  });
}
