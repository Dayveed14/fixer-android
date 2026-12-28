import { useNavigate, useParams } from "react-router-dom";
import { MdVideocam, MdCall, MdMail, MdEventBusy, MdConfirmationNumber, MdHome } from "react-icons/md";
import { AppBar, Button, Card, ErrorState, List, ListItem, Loading, Notice, Pill, Screen, Section, useAsync, useConfirm, useSnack } from "../../ui";
import api from "../../core/api/client";
import { CALL_LABELS, bookingTitle, bookingTone, capitalize, formatDate, formatTime, naira, telHref } from "../../lib/format";
import { cancelWarning, visitAddress } from "../../core/utils/bookingTypes";
import { callPath } from "../../core/api/video.api";

/** The refund a cancellation brings, without repeating the box's title. */
const cancelBody = (b) =>
  b.support_type === "visit" ? cancelWarning(b).replace(/^Cancel this visit\? /, "") : "For refunds, contact support with your booking reference.";

export default function AppointmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const snack = useSnack();
  const { data: b, error, loading, reload, setData } = useAsync(() => api.get(`/api/bookings/${id}`).then((r) => r.data), [id]);

  if (loading && !b) return <Screen appBar={<AppBar title="Appointment" back />}><Loading /></Screen>;
  if (error) return <Screen appBar={<AppBar title="Appointment" back />}><ErrorState message={error.message} onRetry={reload} /></Screen>;

  const canCancel = b.status === "pending" || b.status === "confirmed";
  const active = canCancel;
  const isVisit = b.support_type === "visit";

  const cancel = async () => {
    if (!(await confirm({ title: isVisit ? "Cancel this visit?" : "Cancel this appointment?", body: cancelBody(b), confirm: isVisit ? "Cancel visit" : "Cancel appointment", cancel: "Keep it", danger: true }))) return;
    try {
      await api.patch(`/api/bookings/${id}/status`, { status: "cancelled" });
      setData((x) => ({ ...x, status: "cancelled" }));
      snack("Appointment cancelled");
    } catch (err) {
      snack(err.message);
    }
  };

  return (
    <Screen appBar={<AppBar title={bookingTitle(b)} subtitle={b.booking_reference} back />}>
      <div>
        <Pill tone={bookingTone(b.status)}>{capitalize(b.status)}</Pill>
      </div>

      <Card variant="primary">
        <span className="t-label-sm">When</span>
        <p className="t-title-lg" style={{ margin: "4px 0 0" }}>
          {formatDate(b.booking_date, { weekday: true })}
        </p>
        <p className="card__text">
          {formatTime(b.booking_time)} · {isVisit ? "allow up to 2 hours" : `about ${b.duration || 30} minutes`} (Abuja time)
        </p>
      </Card>

      {active && b.support_type === "video" &&
        (b.status === "confirmed" ? (
          <>
            <Button size="lg" icon={<MdVideocam />} onClick={() => navigate(callPath(b.id))}>
              Join video call
            </Button>
            <p className="t-body-sm muted" style={{ margin: "-4px 0 0", textAlign: "center" }}>
              The call happens here in the app. It opens 15 minutes before your time.
            </p>
          </>
        ) : (
          <Notice>
            <p>You can join the video call here once your booking is confirmed.</p>
          </Notice>
        ))}
      {active && b.support_type === "voice" && (
        <Notice>
          <p>Your technician will phone you at this time. Keep your phone close.</p>
        </Notice>
      )}
      {active && b.support_type === "remote_desktop" && (
        <Notice>
          <p>At your session time you'll get an email invite to let the technician connect to your computer.</p>
        </Notice>
      )}

      {isVisit && (
        <Section title="Where">
          <List>
            <ListItem icon={<MdHome />} title={visitAddress(b)} text={b.contact_phone ? `We'll call ${b.contact_phone}` : "We'll come to you"} />
          </List>
        </Section>
      )}

      <Section title="Technician">
        {b.technician_name ? (
          <List>
            <ListItem icon={<MdCall />} title={b.technician_name} text={b.technician_phone || "Phone not shared"} href={b.technician_phone ? telHref(b.technician_phone) : undefined} />
            {b.technician_email && <ListItem icon={<MdMail />} leadTone="muted" title={b.technician_email} href={`mailto:${b.technician_email}`} />}
          </List>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            A technician will be assigned before your appointment.
          </p>
        )}
      </Section>

      <Section title="Details">
        <Card variant="outlined">
          <dl className="kv">
            {b.service_name && (
              <>
                <dt>How</dt>
                <dd>{CALL_LABELS[b.support_type]}</dd>
              </>
            )}
            <dt>Device</dt>
            <dd>{b.device || "—"}</dd>
            <dt>Problem</dt>
            <dd>{b.issue_summary || "—"}</dd>
            {isVisit && (
              <>
                <dt>Labour</dt>
                <dd>{naira(b.labour_amount)}</dd>
                <dt>Transport</dt>
                <dd>{naira(b.transport_fee)}</dd>
              </>
            )}
            <dt>Paid</dt>
            <dd>{naira(b.amount)}</dd>
            <dt>Payment</dt>
            <dd>{capitalize(b.payment_status)}</dd>
          </dl>
        </Card>
      </Section>

      {b.ticket_id && (
        <List>
          <ListItem icon={<MdConfirmationNumber />} title="Open the support job" text="Progress and rating" to={`/c/jobs/${b.ticket_id}`} />
        </List>
      )}

      {canCancel && (
        <Button variant="outlined" icon={<MdEventBusy />} onClick={cancel} style={{ color: "var(--error)", borderColor: "var(--error)" }}>
          {isVisit ? "Cancel visit" : "Cancel appointment"}
        </Button>
      )}
    </Screen>
  );
}
