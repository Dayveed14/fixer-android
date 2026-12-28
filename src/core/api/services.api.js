import api from "./client";

/** The price list customers see. */
export const getServices = () => api.get("/api/services").then((r) => r.data);

/** Admin: every service, including switched-off ones. */
export const getAllServices = () => api.get("/api/services/all").then((r) => r.data);

/** Admin: saves the whole list. */
export const saveServices = (services) => api.put("/api/services", { services }).then((r) => r.data);
