// How bookings are described across the site.
export const SUPPORT_TYPE_LABELS = {
  voice: "Voice Call",
  video: "Video Call",
  remote_desktop: "Remote Support",
  visit: "Home/Office Visit",
};

/** "RAM replacement (Home/Office Visit)" or just "Voice Call". */
export function bookingLabel(booking) {
  const type = SUPPORT_TYPE_LABELS[booking.support_type] || booking.support_type;
  return booking.service_name ? `${booking.service_name} (${type})` : type;
}

export const visitAddress = (booking) => [booking.visit_address, booking.visit_area, "Abuja"].filter(Boolean).join(", ");

export const mapsLink = (booking) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(visitAddress(booking))}`;

/** DATE from the API ("2026-12-30" or an ISO timestamp) → "Wed, 30 Dec 2026". */
export function formatBookingDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

/** The refund rule for visits, as shown when booking. */
export const VISIT_REFUND_RULE =
  "Cancel by the day before your visit for a full refund. If you cancel on the day, we keep the transport fee and refund the labour.";

const dayInAbuja = (value) => new Date(value).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

/** What cancelling this booking now means, for the "are you sure?" box. */
export function cancelWarning(booking, now = new Date()) {
  if (booking.support_type !== "visit") return "Cancel this appointment?";
  const day = dayInAbuja(booking.booking_date);
  const started = now >= new Date(`${day}T${String(booking.booking_time).slice(0, 5)}:00+01:00`);
  if (started) return "Your visit time has already started. Please call us instead if you can. Cancel anyway?";
  return dayInAbuja(now) < day
    ? `Cancel this visit? You'll get a full refund of ₦${Number(booking.amount).toLocaleString()}.`
    : `Cancel this visit? As it's today, we'll refund the labour (₦${Number(booking.labour_amount).toLocaleString()}) but keep the transport fee (₦${Number(booking.transport_fee).toLocaleString()}).`;
}
