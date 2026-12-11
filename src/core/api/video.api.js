import api from "./client";

/**
 * A pass into the booking's in-app video call (LiveKit). The server
 * checks who you are, that the booking is a paid video call, and that
 * it's within the call's opening hours; it then returns
 * { token, url, room, role, name, starts_at, expires_at, booking_reference }.
 * Errors carry a code: TOO_EARLY, CALL_CLOSED, NOT_PAID, CANCELLED,
 * ENDED, NOT_VIDEO, FORBIDDEN or NOT_CONFIGURED.
 */
export const getVideoCallToken = (bookingId) =>
  api.post(`/api/bookings/${encodeURIComponent(bookingId)}/video-token`).then((r) => r.data);

/** Where a booking's call lives in this app. */
export const callPath = (bookingId) => `/call/${encodeURIComponent(bookingId)}`;
