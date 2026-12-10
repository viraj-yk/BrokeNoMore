import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { formatCompactMoney, formatMoney } from "./currency";

/**
 * Format a canonical (INR) amount in the user's selected display currency.
 * The name is kept for compatibility; conversion happens inside formatMoney.
 * e.g. 12450 -> "₹12,450" or "$140.04" when USD is selected.
 */
export function formatINR(value: number, opts: { decimals?: boolean; signed?: boolean } = {}) {
  return formatMoney(value, opts);
}

export function formatCompactINR(value: number) {
  return formatCompactMoney(value);
}

export function todayISO() {
  return toISO(new Date());
}

export function toISO(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, days: number) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/**
 * Add whole months to an ISO date without overflowing into the next month:
 * Jan 31 + 1 month = Feb 28 (or Feb 29 in a leap year). Uses local calendar
 * parts, so it never shifts a day across timezones.
 */
export function addMonthsClamped(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const monthIndex = m - 1 + months;
  const targetYear = y + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return toISO(new Date(targetYear, targetMonth, Math.min(d, lastDay)));
}

/**
 * Split an amount into exact shares in paise. The rupee remainders go to the
 * first participants so the shares always add up to the original total.
 */
export function splitShares(total: number, participants: string[]) {
  if (participants.length === 0) return [];
  const paise = Math.round(total * 100);
  const base = Math.floor(paise / participants.length);
  const remainder = paise - base * participants.length;
  return participants.map((name, i) => ({
    name,
    amount: (base + (i < remainder ? 1 : 0)) / 100,
  }));
}

export function diffDays(a: string, b: string) {
  const ms = fromISO(a).getTime() - fromISO(b).getTime();
  return Math.round(ms / 86400000);
}

export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

export function monthLabel(key: string, style: "short" | "long" = "short") {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", {
    month: style,
    year: style === "long" ? "numeric" : undefined,
  });
}

export function startOfMonthISO(date = new Date()) {
  return toISO(new Date(date.getFullYear(), date.getMonth(), 1));
}

export function endOfMonthISO(date = new Date()) {
  return toISO(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

export function startOfWeekISO(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay(); // 0 Sun
  const diff = (day + 6) % 7; // Monday start
  d.setDate(d.getDate() - diff);
  return toISO(d);
}

export function formatDate(iso: string, style: "short" | "medium" | "long" = "short") {
  const opts: Intl.DateTimeFormatOptions =
    style === "short"
      ? { day: "numeric", month: "short" }
      : style === "medium"
        ? { day: "numeric", month: "short", year: "numeric" }
        : { weekday: "long", day: "numeric", month: "long", year: "numeric" };
  return fromISO(iso).toLocaleDateString("en-IN", opts);
}

export function relativeDay(iso: string) {
  const delta = diffDays(todayISO(), iso);
  if (delta === 0) return "Today";
  if (delta === 1) return "Yesterday";
  if (delta > 1 && delta < 7) return `${delta} days ago`;
  return formatDate(iso, "medium");
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function pct(value: number, total: number) {
  if (!total) return 0;
  return clamp((value / total) * 100, 0, 100);
}

export function sum(values: number[]) {
  return values.reduce((acc, n) => acc + n, 0);
}

export function round2(value: number) {
  return Math.round(value * 100) / 100;
}

/** Deterministic PRNG so demo history is stable for a given seed. */
export function mulberry32(seed: number) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
