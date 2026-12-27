/* ===========================
   SEASONAL (festive) MODULE — the rules
   On from 1 December to 6 January (inclusive), Abuja time, every year.
   Off the rest of the year, with nothing to change or remember.

   Visitors can turn the effects off; that choice is remembered in their
   browser for the current season only, so next December they're back on.

   Overrides (for testing or a quick kill switch):
   - VITE_SEASONAL=off  → never show (rebuild to apply)
   - VITE_SEASONAL=on   → always show (e.g. on a staging site)
   - add ?festive=on to any page URL → preview out of season, for that tab
=========================== */
import { useSyncExternalStore } from "react";

const TZ = "Africa/Lagos";
const PREVIEW_KEY = "fixer_festive_preview";

/** { year, month (1–12), day } of `date` in Abuja. */
export function abujaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** True from 1 Dec to 6 Jan inclusive (Abuja time). */
export function isFestiveSeason(date = new Date()) {
  const { month, day } = abujaDate(date);
  return month === 12 || (month === 1 && day <= 6);
}

/**
 * Which season a date belongs to, named after its December's year:
 * 1 Dec 2026 – 6 Jan 2027 → "2026". Used to forget a visitor's "off"
 * choice when the next season starts.
 */
export function seasonKey(date = new Date()) {
  const { year, month } = abujaDate(date);
  return String(month === 1 ? year - 1 : year);
}

function readStorage(store, key) {
  try {
    return window[store].getItem(key);
  } catch {
    return null; // private mode, blocked storage
  }
}
function writeStorage(store, key, value) {
  try {
    if (value === null) window[store].removeItem(key);
    else window[store].setItem(key, value);
  } catch {
    /* ignore: the choice just won't be remembered */
  }
}

/** ?festive=on|off in the URL → remembered for this tab (preview). */
function previewOverride() {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search).get("festive");
  if (q === "on" || q === "off") writeStorage("sessionStorage", PREVIEW_KEY, q);
  return readStorage("sessionStorage", PREVIEW_KEY);
}

/** Is the season on right now (before the visitor's own choice)? */
export function seasonActive(date = new Date(), env = import.meta.env?.VITE_SEASONAL) {
  if (env === "off") return false;
  const preview = previewOverride();
  if (preview === "on") return true;
  if (preview === "off") return false;
  if (env === "on") return true;
  return isFestiveSeason(date);
}

const offKey = (date) => `fixer_festive_off_${seasonKey(date)}`;

/* ---------- a tiny shared store, so the banner, lights and snow agree ---------- */

const listeners = new Set();
let snapshot = null;

function compute() {
  const now = new Date();
  const active = seasonActive(now);
  const visitorOff = readStorage("localStorage", offKey(now)) === "1";
  return { active, enabled: active && !visitorOff };
}

function refresh() {
  const next = compute();
  if (!snapshot || next.active !== snapshot.active || next.enabled !== snapshot.enabled) {
    snapshot = next;
    listeners.forEach((l) => l());
  }
}

function subscribe(listener) {
  listeners.add(listener);
  // A tab left open across midnight on 6 January switches itself off.
  const timer = listeners.size === 1 ? setInterval(refresh, 60 * 60 * 1000) : null;
  const onStorage = (e) => e.key?.startsWith("fixer_festive_") && refresh(); // other tabs
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (timer) clearInterval(timer);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  if (!snapshot) snapshot = compute();
  return snapshot;
}

/** The visitor's switch: turn the effects off (or back on) for this season. */
export function setFestiveEnabled(on) {
  writeStorage("localStorage", offKey(new Date()), on ? null : "1");
  refresh();
}

/** { active, enabled } — active: it's the season; enabled: and the visitor hasn't turned it off. */
export function useFestive() {
  return useSyncExternalStore(subscribe, getSnapshot, () => ({ active: false, enabled: false }));
}

/** For tests. */
export function _resetFestiveStore() {
  snapshot = null;
}
