import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdPeople, MdEngineering, MdPersonAdd, MdArticle, MdVideoLibrary, MdPayments, MdPriceChange, MdSmartToy, MdNotificationsNone, MdLock, MdLogout, MdHelpOutline, MdWorkOutline } from "react-icons/md";
import { AppBar, Avatar, List, ListItem, Pill, Screen, Section, useConfirm } from "../../ui";
import ProfilePhotoSheet from "../shared/ProfilePhotoSheet";
import useUser from "../shared/useUser";
import { logout } from "../../core/api/auth.api";
import { useNotifications } from "../../core/notifications";
import { fullName } from "../../lib/format";

export default function AdminMore() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const user = useUser();
  const [editingPhoto, setEditingPhoto] = useState(false);
  const { unread } = useNotifications();

  const signOut = async () => {
    if (!(await confirm({ title: "Sign out?", confirm: "Sign out" }))) return;
    await logout();
    navigate("/", { replace: true });
  };

  return (
    <Screen appBar={<AppBar title="More" />}>
      <List>
        <ListItem avatar={<Avatar name={fullName(user)} src={user?.avatar_url} />} title={fullName(user)} text={user?.avatar_url ? "Tap to change your photo" : "Tap to add your photo"} trailing={<Pill tone="primary">Admin</Pill>} onClick={() => setEditingPhoto(true)} />
      </List>

      <Section title="Work">
        <List>
          <ListItem icon={<MdWorkOutline />} title="My jobs" text="Visits, calls and repairs you've assigned to yourself" to="/a/my-jobs" />
        </List>
      </Section>

      <Section title="People">
        <List>
          <ListItem icon={<MdPeople />} title="Customers" to="/a/people/users" />
          <ListItem icon={<MdEngineering />} title="Technicians" to="/a/people/technicians" />
          <ListItem icon={<MdPersonAdd />} title="Add a technician or customer" to="/a/people/new" />
        </List>
      </Section>

      <Section title="Money">
        <List>
          <ListItem icon={<MdPayments />} title="Income and payments" text="What you earned, costs, every payment, alerts" to="/a/payments" />
          <ListItem icon={<MdPriceChange />} title="Pricing" text="Services, call prices, transport fees and rules" to="/a/pricing" />
        </List>
      </Section>

      <Section title="Content">
        <List>
          <ListItem icon={<MdArticle />} title="Articles" to="/a/content/articles" />
          <ListItem icon={<MdVideoLibrary />} title="DIY videos" to="/a/content/videos" />
          <ListItem icon={<MdSmartToy />} title="FixBot" text="Run a diagnosis" to="/a/fixbot" />
        </List>
      </Section>

      <Section title="Account">
        <List>
          <ListItem icon={<MdNotificationsNone />} title="Notifications" trailing={unread > 0 && <Pill tone="error">{unread} new</Pill>} to="/a/notifications" />
          <ListItem icon={<MdLock />} title="Change password" to="/a/password" />
          <ListItem icon={<MdHelpOutline />} leadTone="muted" title="Help and policies" to="/help" />
          <ListItem icon={<MdLogout />} leadTone="error" title="Sign out" onClick={signOut} />
        </List>
      </Section>
      {editingPhoto && <ProfilePhotoSheet user={user} onClose={() => setEditingPhoto(false)} />}
    </Screen>
  );
}
