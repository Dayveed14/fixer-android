import api, { getStoredUser } from "./client";

// Everything assigned to the logged-in technician (the server scopes
// each list to the caller).
// The server already limits technicians to their own jobs. The filters are
// for admins, who would otherwise get everyone's.
const mine = () => ({ params: { technician_id: getStoredUser()?.id } });
export const listMyAppointments = () => api.get("/api/bookings", mine()).then((r) => r.data);
export const listMyRepairs = () => api.get("/api/shipments/assigned", { params: { mine: true } }).then((r) => r.data);
export const listMyTickets = () => api.get("/api/tickets", mine()).then((r) => r.data);

export const setAppointmentStatus = (id, status) =>
  api.patch(`/api/bookings/${encodeURIComponent(id)}/status`, { status }).then((r) => r.data);

export const startRemoteSession = (id) =>
  api.post(`/api/bookings/${encodeURIComponent(id)}/remote-session`).then((r) => r.data);

export const createMeetingLink = (id) =>
  api.post(`/api/bookings/${encodeURIComponent(id)}/meeting`).then((r) => r.data);

export const reportRepair = (id, { outcome, note }) =>
  api
    .post(`/api/shipments/${encodeURIComponent(id)}/repair-result`, { outcome, note })
    .then((r) => r.data);

// No amount: completing work never asks for one.
export const setTicketStatus = (id, status) =>
  api.patch(`/api/tickets/${encodeURIComponent(id)}/status`, { status }).then((r) => r.data);

/** Take a device away from a visit for repair: { device, brand, fault }. */
export const takeDeviceIn = (id, body) =>
  api.post(`/api/bookings/${encodeURIComponent(id)}/take-in`, body).then((r) => r.data);
