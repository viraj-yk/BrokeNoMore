/**
 * Currency metadata + display formatting.
 *
 * The app stores every monetary value in one canonical base currency (INR).
 * This module holds the *display* currency and its INR-based rate so that
 * formatters can convert at render time without touching stored data.
 * `setActiveCurrency` is called by the store on every render, before children.
 */
import type { FxState } from "./types";

export const BASE_CURRENCY = "INR";

/** Currencies shown first in the picker; everything else comes from the rate provider. */
export const PREFERRED_CURRENCIES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "CAD",
  "AUD",
  "JPY",
  "CNY",
  "SGD",
  "CHF",
  "NZD",
  "SAR",
  "MYR",
  "KRW",
  "BRL",
  "ZAR",
  "BDT",
  "NPR",
  "LKR",
];

/**
 * Intl's `en` symbols are used by default; these narrow overrides match the
 * familiar short symbols for currencies whose Intl `en` output is a code.
 */
const SYMBOL_HINTS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AED: "د.إ",
  CAD: "C$",
  AUD: "A$",
  JPY: "¥",
  CNY: "¥",
  SGD: "S$",
  CHF: "CHF",
  NZD: "NZ$",
  SAR: "﷼",
  MYR: "RM",
  KRW: "₩",
  BRL: "R$",
  ZAR: "R",
  BDT: "৳",
  NPR: "रू",
  LKR: "Rs",
};

let activeCode = BASE_CURRENCY;
let activeRate = 1;

/** Set the display currency and its rate (display units per 1 INR). */
export function setActiveCurrency(code: string, ratePerINR: number | null) {
  const valid = typeof ratePerINR === "number" && Number.isFinite(ratePerINR) && ratePerINR > 0;
  activeCode = valid ? code : BASE_CURRENCY;
  activeRate = valid ? (ratePerINR as number) : 1;
}

export function getActiveCurrency() {
  return { code: activeCode, rate: activeRate };
}

/** Convert a canonical (INR) amount into the active display currency. */
export function toDisplayAmount(baseAmount: number) {
  const safe = Number.isFinite(baseAmount) ? baseAmount : 0;
  return safe * activeRate;
}

/** Convert a user-entered amount in the active display currency into INR. */
export function fromDisplayAmount(displayAmount: number) {
  const safe = Number.isFinite(displayAmount) ? displayAmount : 0;
  return activeRate > 0 ? safe / activeRate : safe;
}

/** Rate of `code` relative to INR, or null when unknown. */
export function rateFor(code: string, fx: FxState): number | null {
  if (code === BASE_CURRENCY) return 1;
  const value = fx.rates[code];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

/** Currency actually used for display: falls back to INR while rates are unavailable. */
export function effectiveCurrency(selected: string, fx: FxState) {
  if (selected === BASE_CURRENCY) return BASE_CURRENCY;
  return rateFor(selected, fx) ? selected : BASE_CURRENCY;
}

export function currencyName(code: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "currency" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function currencySymbol(code = activeCode) {
  if (SYMBOL_HINTS[code]) return SYMBOL_HINTS[code];
  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? code;
  } catch {
    return code;
  }
}

function localeFor(code: string) {
  return code === BASE_CURRENCY ? "en-IN" : "en-US";
}

function fractionDigits(code: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).resolvedOptions()
      .maximumFractionDigits;
  } catch {
    return 2;
  }
}

/** Minimum decimals for a currency (2 for USD/EUR/GBP, 0 for JPY). */
function minFractionDigits(code: string) {
  if (code === BASE_CURRENCY) return 0;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).resolvedOptions()
      .minimumFractionDigits;
  } catch {
    return 2;
  }
}

const formatters = new Map<string, Intl.NumberFormat>();

function moneyFormatter(code: string, decimals: boolean, compact: boolean) {
  const key = `${code}|${decimals}|${compact}`;
  const cached = formatters.get(key);
  if (cached) return cached;
  // Whole rupees by default (the app's existing convention); other currencies keep
  // their own precision. Explicit `decimals` always shows two places (e.g. bill splits).
  const maxDigits = decimals ? 2 : code === BASE_CURRENCY ? 0 : fractionDigits(code);
  const options: Intl.NumberFormatOptions = {
    style: "currency",
    currency: code,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: compact ? 1 : maxDigits,
    minimumFractionDigits: decimals ? 2 : compact ? 0 : minFractionDigits(code),
  };
  if (compact) {
    options.notation = "compact";
    options.compactDisplay = "short";
  }
  const formatter = new Intl.NumberFormat(localeFor(code), options);
  formatters.set(key, formatter);
  return formatter;
}

/**
 * Format a canonical (INR) amount in the active display currency.
 * Example: 125000 INR -> "₹1,25,000"; with USD active -> "$1,500.29".
 */
export function formatMoney(
  baseValue: number,
  opts: { decimals?: boolean; signed?: boolean } = {},
) {
  const display = toDisplayAmount(baseValue);
  const formatted = moneyFormatter(activeCode, Boolean(opts.decimals), false).format(
    Math.abs(display),
  );
  if (opts.signed) return `${display >= 0 ? "+" : "−"}${formatted}`;
  return display < 0 ? `−${formatted}` : formatted;
}

/**
 * Format a canonical INR value *without* converting, for text that is stored
 * in state (notification bodies, reward reasons). Such text is localised at
 * render time with `localizeMoneyText`, so switching currencies later never
 * double-converts it.
 */
export function formatBaseINR(value: number) {
  const safe = Number.isFinite(value) ? value : 0;
  const formatter = moneyFormatter(BASE_CURRENCY, false, false);
  return formatter.format(Math.round(safe));
}

export function formatCompactMoney(baseValue: number) {
  return moneyFormatter(activeCode, false, true).format(toDisplayAmount(baseValue));
}

/**
 * Localise hard-coded marketing/demo copy such as "Save ₹500 this week".
 * Only apply this to static source strings — never to formatted output.
 */
export function localizeMoneyText(text: string) {
  if (!text.includes("₹")) return text;
  return text.replace(/₹\s?([\d][\d,]*(?:\.\d+)?)/g, (_match, digits: string) =>
    formatMoney(Number(digits.replace(/,/g, ""))),
  );
}

export interface CurrencyOption {
  code: string;
  name: string;
  symbol: string;
}

/** Picker options: the curated list first, then every other currency the provider returns. */
export function currencyOptions(fx: FxState): CurrencyOption[] {
  const fromProvider = Object.keys(fx.rates).filter((code) => /^[A-Z]{3}$/.test(code));
  const seen = new Set<string>();
  const codes: string[] = [];
  for (const code of [...PREFERRED_CURRENCIES, ...fromProvider.sort()]) {
    if (seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
  }
  return codes.map((code) => ({ code, name: currencyName(code), symbol: currencySymbol(code) }));
}
