import { useEffect, useSyncExternalStore } from "react";
import { getStoredUser, onSessionChange } from "../../core/session";
import { refreshUser } from "../../core/api/auth.api";

/** The signed-in person, kept current: also picks up changes made on the website. */
export default function useUser() {
  const user = useSyncExternalStore(onSessionChange, getStoredUser);
  useEffect(() => {
    refreshUser().catch(() => {}); // offline: what's stored still shows
  }, []);
  return user;
}
