import api from "./client";

/** A month's income ("2026-12"): totals, and every line behind them. */
export const getIncome = (month) => api.get("/api/income", { params: { month } }).then((r) => r.data);

/** { kind: "part" | "other" | "refund" | "received", amount, note, date, job?: { type, id } } */
export const addIncomeEntry = (entry) => api.post("/api/income/entries", entry).then((r) => r.data);

export const removeIncomeEntry = (id) => api.delete(`/api/income/entries/${id}`).then((r) => r.data);
