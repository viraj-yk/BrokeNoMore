/**
 * Exchange-rate client. Base is always INR so stored amounts never change.
 *
 * Primary provider: open.er-api.com (free, no API key, ~160 currencies).
 * Fallback: the @fawazahmed0 currency-api mirror on jsDelivr (also keyless).
 * There is no secret in the browser: neither endpoint needs one.
 */

export const FX_CACHE_KEY = "brokenomore.fx.rates.v1";
export const FX_MAX_AGE_MS = 12 * 60 * 60 * 1000; // refresh twice a day
const FX_TIMEOUT_MS = 9000;

export interface FxSnapshot {
  base: "INR";
  rates: Record<string, number>;
  fetchedAt: number;
  provider: string;
}

function normalizeRates(raw: Record<string, unknown>): Record<string, number> {
  const rates: Record<string, number> = { INR: 1 };
  for (const [code, value] of Object.entries(raw)) {
    const upper = code.toUpperCase();
    const numeric = typeof value === "number" ? value : Number(value);
    if (!/^[A-Z]{3}$/.test(upper) || !Number.isFinite(numeric) || numeric <= 0) continue;
    rates[upper] = numeric;
  }
  return rates;
}

async function getJson(url: string, signal?: AbortSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FX_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

async function fromOpenErApi(signal?: AbortSignal): Promise<FxSnapshot> {
  const data = await getJson("https://open.er-api.com/v6/latest/INR", signal);
  if (data.result !== "success" || typeof data.rates !== "object" || !data.rates) {
    throw new Error("Unexpected response from open.er-api.com");
  }
  const rates = normalizeRates(data.rates as Record<string, unknown>);
  if (Object.keys(rates).length < 10) throw new Error("Incomplete rate table");
  return {
    base: "INR",
    rates,
    fetchedAt: Date.now(),
    provider: "open.er-api.com",
  };
}

async function fromCurrencyApi(signal?: AbortSignal): Promise<FxSnapshot> {
  const data = await getJson(
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json",
    signal,
  );
  const table = (data.inr ?? {}) as Record<string, unknown>;
  const rates = normalizeRates(table);
  if (Object.keys(rates).length < 10) throw new Error("Incomplete rate table");
  return {
    base: "INR",
    rates,
    fetchedAt: Date.now(),
    provider: "currency-api (jsDelivr)",
  };
}

/** Fetch fresh INR-based rates, trying the primary provider then the fallback. */
export async function fetchFxRates(signal?: AbortSignal): Promise<FxSnapshot> {
  try {
    return await fromOpenErApi(signal);
  } catch (primaryError) {
    if (signal?.aborted) throw primaryError;
    return await fromCurrencyApi(signal);
  }
}

export function readFxCache(): FxSnapshot | null {
  try {
    const raw = localStorage.getItem(FX_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FxSnapshot;
    if (!parsed || typeof parsed !== "object") return null;
    if (!parsed.rates || typeof parsed.rates !== "object") return null;
    const rates = normalizeRates(parsed.rates);
    if (Object.keys(rates).length < 10) return null;
    return {
      base: "INR",
      rates,
      fetchedAt: Number(parsed.fetchedAt) || 0,
      provider: typeof parsed.provider === "string" ? parsed.provider : "cache",
    };
  } catch {
    return null;
  }
}

export function writeFxCache(snapshot: FxSnapshot) {
  try {
    localStorage.setItem(FX_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage full / blocked — rates still work for this session */
  }
}

export function isCacheStale(snapshot: FxSnapshot | null) {
  if (!snapshot) return true;
  return Date.now() - snapshot.fetchedAt > FX_MAX_AGE_MS;
}
