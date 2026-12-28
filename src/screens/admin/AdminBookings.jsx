import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdCall, MdVideocam, MdEventAvailable, MdPersonAdd, MdMap } from "react-icons/md";
import { AppBar, Button, Card, EmptyState, ErrorState, List, ListItem, Notice, Pill, Screen, Sheet, SkeletonList, Tabs, useAsync, useRefreshOnFocus, useSnack, PickerField } from "../../ui";
import api from "../../core/api/client";
import { mapsLink, visitAddress } from "../../core/utils/bookingTypes";
import { BOOKING_ICONS } from "../shared/bookingIcons";
import { assigneeOptions, isMe, listAssignees } from "./assignees";
import { CALL_LABELS, bookingTitle, bookingTone, capitalize, formatDate, formatTime, naira, telHref } from "../../lib/format";
import { openExternal } from "../../core/native";
import { callPath } from "../../core/api/video.api";

const isOpen = (b) => !["cancelled", "completed", "missed"].includes(String(b.status).toLowerCase());

function BookingSheet({ booking, technicians, onClose, onChanged }) {
  const snack = useSnack();
  const navigate = useNavigate();
  const [techId, setTechId] = useState(booking.technician_id ? String(booking.technician_id) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const assign = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/api/bookings/${booking.id}/assign`, { technician_id: Number(techId) });
      snack(isMe(techId) ? "Assigned to you. It's under More → My jobs." : "Technician assigned");
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={bookingTitle(booking)} subtitle={`${booking.booking_reference} · ${formatDate(booking.booking_date, { weekday: true, year: false })}, ${formatTime(booking.booking_time)}`}>
      <Card variant="tonal">
        <p className="card__title">{booking.customer_name}</p>
        {booking.service_name && <p className="card__text">{CALL_LABELS[booking.support_type]}</p>}
        <p className="card__text">{[booking.device, booking.issue_summary].filter(Boolean).join(" · ") || "No details given"}</p>
        {booking.support_type === "visit" && (
          <p className="card__text">
            {visitAddress(booking)}
            <br />
            Labour {naira(booking.labour_amount)} + transport {naira(booking.transport_fee)}
          </p>
        )}
        <div className="row" style={{ marginTop: 8, flexWrap: "wrap" }}>
          <Pill tone={bookingTone(booking.status)}>{capitalize(booking.status)}</Pill>
          <Pill tone={booking.payment_status === "paid" ? "ok" : "warn"}>{naira(booking.amount)} {booking.payment_status}</Pill>
        </div>
      </Card>
      {booking.customer_phone && (
        <Button variant="tonal" icon={<MdCall />} onClick={() => openExternal(telHref(booking.customer_phone))}>
          Call {booking.customer_phone}
        </Button>
      )}
      {booking.support_type === "visit" && (
        <Button variant="tonal" icon={<MdMap />} onClick={() => openExternal(mapsLink(booking))}>
          Open map
        </Button>
      )}
      {booking.support_type === "video" && booking.status === "confirmed" && (
        <Button variant="tonal" icon={<MdVideocam />} onClick={() => { onClose(); navigate(callPath(booking.id)); }}>
          Join video call
        </Button>
      )}
      {isOpen(booking) && (
        <>
          <PickerField label="Who does it" sheetTitle="Who does it?" value={techId} onChange={(v) => setTechId(String(v))} placeholder="Choose yourself or a technician" options={assigneeOptions(technicians)} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button size="lg" icon={<MdPersonAdd />} disabled={!techId || String(booking.technician_id) === techId} loading={busy} onClick={assign}>
            {booking.technician_id ? "Reassign" : "Assign"}
          </Button>
        </>
      )}
    </Sheet>
  );
}

export default function AdminBookings() {
  const [tab, setTab] = useState("unassigned");
  const [open, setOpen] = useState(null);
  const { data, error, loading, reload } = useAsync(async () => {
    const [bookings, technicians] = await Promise.all([api.get("/api/bookings").then((r) => r.data), listAssignees()]);
    return { bookings, technicians };
  });
  useRefreshOnFocus(reload);

  const all = data?.bookings || [];
  const lists = {
    unassigned: all.filter((b) => isOpen(b) && !b.technician_id),
    upcoming: all.filter((b) => isOpen(b) && b.technician_id),
    all,
  };
  const list = lists[tab];

  return (
    <Screen appBar={<AppBar title="Bookings" subtitle="Visits, remote sessions and calls" />}>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "unassigned", label: "Unassigned", count: lists.unassigned.length },
          { value: "upcoming", label: "Assigned" },
          { value: "all", label: "All" },
        ]}
      />
      {loading && !data ? (
        <SkeletonList />
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={<MdEventAvailable />} title={tab === "unassigned" ? "Everything is assigned" : "No bookings"} />
      ) : (
        <List>
          {list.map((b) => (
            <ListItem
              key={b.id}
              icon={BOOKING_ICONS[b.support_type]}
              leadTone={isOpen(b) && !b.technician_id ? "warn" : undefined}
              over={`${formatDate(b.booking_date, { weekday: true, year: false })} · ${formatTime(b.booking_time)}`}
              title={b.customer_name}
              text={`${bookingTitle(b)} · ${isMe(b.technician_id) ? "You" : b.technician_name || "Unassigned"}`}
              trailing={<Pill tone={bookingTone(b.status)}>{capitalize(b.status)}</Pill>}
              onClick={() => setOpen(b)}
            />
          ))}
        </List>
      )}
      {open && <BookingSheet key={open.id} booking={open} technicians={data?.technicians || []} onClose={() => setOpen(null)} onChanged={reload} />}
    </Screen>
  );
}
