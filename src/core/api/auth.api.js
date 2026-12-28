import api, { TIMEOUTS } from "./client";
import { clearSession, getStoredUser, getToken, setSession } from "../session";

// Same endpoints as the web app; the token comes back because every
// request from the app says X-Fixer-Client: android.

export async function login(credentials) {
  const { data } = await api.post("/api/users/login", credentials);
  const { token, ...user } = data;
  if (!token) throw new Error("This server doesn't support the Android app yet. Please update the backend.");
  await setSession({ token, user });
  return user;
}

export const register = (details) => api.post("/api/users/register", details).then((r) => r.data);

export async function logout() {
  try {
    if (getToken()) await api.post("/api/users/logout");
  } catch {
    /* signing out locally is what matters */
  }
  await clearSession();
}

export const getMe = () => api.get("/api/users/me").then((r) => r.data);

/** Changes the password; other devices are signed out, this one gets a fresh token. */
export async function changePassword({ currentPassword, newPassword }) {
  const { data } = await api.patch("/api/users/me/password", {
    current_password: currentPassword,
    new_password: newPassword,
  });
  if (data?.token) await setSession({ token: data.token });
  return data;
}

/* Your own profile photo (any role). The stored session keeps the link, so every screen shows it. */

const rememberUser = (patch) => (getStoredUser() ? setSession({ user: { ...getStoredUser(), ...patch } }) : undefined);

export async function uploadAvatar(photo) {
  const form = new FormData();
  form.append("avatar", photo, "photo.jpg");
  const { data } = await api.put("/api/users/me/avatar", form, { timeout: TIMEOUTS.upload });
  await rememberUser({ avatar_url: data.avatar_url });
}

export async function removeAvatar() {
  await api.delete("/api/users/me/avatar");
  await rememberUser({ avatar_url: null });
}

/** Catches up with changes made on the website, such as a new photo. */
export async function refreshUser() {
  const user = await getMe();
  if (user?.id === getStoredUser()?.id) await rememberUser(user);
}

/* Forgot password (signed out). Same endpoints as the web app. */

/** Emails a reset link. Always answers the same way, account or not. */
export const forgotPassword = (email) =>
  api.post("/api/users/forgot-password", { email }).then((r) => r.data);

/** Is a reset link still usable? → { valid, email (partly hidden) } */
export const verifyResetToken = (token) =>
  api.post("/api/users/reset-password/verify", { token }).then((r) => r.data);

/** Sets a new password with a reset link. Signs the account out everywhere. */
export const resetPassword = ({ token, password }) =>
  api.post("/api/users/reset-password", { token, password }).then((r) => r.data);

/**
 * The token from a reset link, or from the whole link pasted in
 * (https://fixerng.app/reset-password?token=…). Null if there isn't one.
 */
export function tokenFromResetLink(text) {
  const value = String(text || "").trim();
  if (!value) return null;
  const match = value.match(/[?&]token=([A-Za-z0-9_-]+)/);
  const token = match ? match[1] : value;
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}
