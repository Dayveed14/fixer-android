import { useCallback, useEffect, useMemo, useState } from "react";
import { availableSlots } from "./schedule";

/**
 * Times still free on `date`: working hours and notice period, minus
 * anything already booked (from the server). If the server can't be
 * reached we show the working-hours times. It checks again before
 * payment, so a taken time can never be paid for.
 *
 * `fetchSlots(date)` must be a stable function returning { available }.
 */
export default function useOpenSlots(date, kind, fetchSlots, now) {
  const [result, setResult] = useState({ date: null, available: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!date) return undefined;
    let cancelled = false;
    fetchSlots(date)
      .then((data) => {
        if (cancelled) return;
        setResult({ date, available: Array.isArray(data?.available) ? data.available : null });
      })
      .catch(() => {
        if (!cancelled) setResult({ date, available: null });
      });
    return () => {
      cancelled = true;
    };
  }, [date, fetchSlots, attempt]);

  const loading = Boolean(date) && result.date !== date;
  const slots = useMemo(() => {
    if (!date || loading) return [];
    const inHours = availableSlots(date, kind, now);
    return result.available ? inHours.filter((slot) => result.available.includes(slot)) : inHours;
  }, [date, kind, loading, now, result]);

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  return { slots, loading, refresh };
}
