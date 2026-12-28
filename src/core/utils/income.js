import { nowInBusinessTz } from "./schedule";

/* ===========================
   INCOME — wording and months, the same on the website and in the app.
=========================== */

/** What an admin can type in. Everything except "received" is taken off. */
export const ENTRY_KINDS = [
  { value: "part", label: "Part bought" },
  { value: "other", label: "Other cost" },
  { value: "refund", label: "Refund sent to a customer" },
  { value: "received", label: "Cash or transfer received" },
];

/** The rows that add up to income, in order. Empty ones are left out. */
const ROWS = [
  ["services", "Services and visits", 1],
  ["calls", "Calls", 1],
  ["repairs", "Repairs", 1],
  ["received", "Cash and transfers", 1],
  ["part", "Parts", -1],
  ["specialist", "Specialists", -1],
  ["refund", "Refunds", -1],
  ["other", "Other costs", -1],
];

export const incomeRows = (totals) => ROWS.filter(([key]) => totals[key] > 0).map(([key, label, sign]) => ({ key, label, amount: sign * totals[key] }));

/** ₦7,000, or -₦7,000. */
export const signedNaira = (n) => `${Number(n) < 0 ? "-" : ""}₦${Math.abs(Number(n) || 0).toLocaleString("en-NG")}`;

export const today = () => nowInBusinessTz().date;
export const thisMonth = () => today().slice(0, 7);

export function shiftMonth(month, by) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export const monthLabel = (month) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export const dayLabel = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "25% more than November", or null when there's nothing to compare. */
export function changeLabel(percent, month) {
  if (percent === null || percent === undefined) return null;
  const before = monthLabel(shiftMonth(month, -1)).split(" ")[0];
  const n = Math.round(Math.abs(percent));
  return n === 0 ? `Same as ${before}` : `${n}% ${percent > 0 ? "more" : "less"} than ${before}`;
}

/** The small print under a line: customer, transport left out, why it isn't counted. */
export const lineDetail = (l) =>
  [l.job?.reference, l.customer, l.transport > 0 && `${signedNaira(l.transport)} transport left out`, l.note].filter(Boolean).join(" · ");
