import { useRef, useState } from "react";
import { MdAddAPhoto } from "react-icons/md";
import { Avatar, Button, Notice, Sheet, useSnack } from "../../ui";
import { removeAvatar, uploadAvatar } from "../../core/api/auth.api";
import { shrinkPhoto } from "../../core/utils/avatarImage";
import { fullName } from "../../lib/format";

/** Add, change or remove your own photo. */
export default function ProfilePhotoSheet({ user, onClose }) {
  const input = useRef(null);
  const snack = useSnack();
  const [busy, setBusy] = useState(null); // "save" | "remove"
  const [error, setError] = useState(null);

  const run = async (kind, work, message) => {
    setBusy(kind);
    setError(null);
    try {
      await work();
      snack(message);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(null);
    }
  };

  const choose = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be chosen again
    if (file) run("save", async () => uploadAvatar(await shrinkPhoto(file)), "Photo saved");
  };

  return (
    <Sheet open onClose={() => !busy && onClose()} title="Profile photo">
      <div className="profile-head" style={{ padding: 0 }}>
        <Avatar name={fullName(user)} src={user?.avatar_url} size="lg" />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <input ref={input} type="file" accept="image/*" hidden onChange={choose} aria-label="Photo file" />
      <Button size="lg" icon={<MdAddAPhoto />} loading={busy === "save"} disabled={Boolean(busy)} onClick={() => input.current.click()}>
        {user?.avatar_url ? "Choose another photo" : "Choose a photo"}
      </Button>
      {user?.avatar_url && (
        <Button variant="text" loading={busy === "remove"} disabled={Boolean(busy)} onClick={() => run("remove", removeAvatar, "Photo removed")}>
          Remove photo
        </Button>
      )}
    </Sheet>
  );
}
