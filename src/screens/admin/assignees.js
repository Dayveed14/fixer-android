import api from "../../core/api/client";
import { getStoredUser } from "../../core/session";

/** Everyone work can be given to: technicians, plus admins (who can take jobs themselves). */
export const listAssignees = () => api.get("/api/users/technicians", { params: { assignable: true } }).then((r) => r.data);

export const isMe = (id) => Boolean(id) && Number(id) === Number(getStoredUser()?.id);

export const assigneeOptions = (people) => (people || []).map((t) => ({ value: String(t.id), label: `${t.first_name} ${t.last_name}${isMe(t.id) ? " (me)" : ""}` }));
