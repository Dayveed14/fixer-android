import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdCall, MdVideocam, MdOpenInNew, MdDesktopWindows, MdCheckCircle, MdEventBusy, MdBuild, MdReportProblem, MdMap } from "react-icons/md";
import { Button, Card, Notice, Pill, SelectField, Sheet, TextField, useSnack } from "../../ui";
import { reportRepair, setAppointmentStatus, setTicketStatus, startRemoteSession, takeDeviceIn } from "../../core/api/technician.api";
import { CALL_TYPES, whatsappNumber } from "../../core/utils/jobs";
import { mapsLink, visitAddress } from "../../core/utils/bookingTypes";
import { getStoredUser } from "../../core/session";
import { openExternal } from "../../core/native";
import { callPath } from "../../core/api/video.api";
import { bookingTitle, capitalize, formatDate, formatTime, telHref, ticketTone, bookingTone } from "../../lib/format";

const MESH_URL = import.meta.env.VITE_MESHCENTRAL_WEB_URL || "";

function useRun(onDone) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

const DEVICE_TYPES = ["Laptop", "Desktop PC", "Smartphone", "Tablet", "Other"];

/* On a visit: the device has to leave with you, so turn the visit into a repair. */
function TakeInForm({ booking, onBack, onDone }) {
  const [f, setF] = useState({ device: "Laptop", brand: booking.device || "", fault: booking.issue_summary || booking.service_name || "" });
  const { busy, error, run } = useRun();
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <>
      <Notice>It's added to Repairs with no pickup fee, and this visit is completed.</Notice>
      <SelectField label="Device type" value={f.device} onChange={set("device")} options={DEVICE_TYPES} />
      <TextField label="Brand and model" value={f.brand} onChange={set("brand")} maxLength={120} />
      <TextField label="What's wrong" multiline rows={3} value={f.fault} onChange={set("fault")} maxLength={500} />
      {error && <Notice tone="error">{error}</Notice>}
      <Button size="lg" icon={<MdBuild />} loading={busy} disabled={!f.brand.trim() || !f.fault.trim()} onClick={() => run(async () => { await takeDeviceIn(booking.id, { device: f.device, brand: f.brand.trim(), fault: f.fault.trim() }); onDone(); })}>
        Take device
      </Button>
      <Button variant="text" disabled={busy} onClick={onBack}>
        Back
      </Button>
    </>
  );
}

/* Booked visit or call: the right way to start each kind, then finish it. */
export function AppointmentSheet({ booking, onClose, onChanged }) {
  const snack = useSnack();
  const navigate = useNavigate();
  const [remoteSent, setRemoteSent] = useState(false);
  const [taking, setTaking] = useState(false);
  const { busy, error, run } = useRun();
  if (!booking) return null;

  const live = booking.status === "confirmed";
  const isVisit = booking.support_type === "visit";
  const wa = whatsappNumber(booking.customer_phone);

  const finish = (status) =>
    run(async () => {
      await setAppointmentStatus(booking.id, status);
      snack(status === "completed" ? "Marked completed" : "Marked missed");
      onChanged();
      onClose();
    });

  return (
    <Sheet open onClose={onClose} title={bookingTitle(booking)} subtitle={`${booking.booking_reference} · ${formatDate(booking.booking_date, { weekday: true, year: false })}, ${formatTime(booking.booking_time)}`}>
      <Card variant="tonal">
        <p className="card__title">{booking.customer_name}</p>
        {booking.service_name && <p className="card__text">{CALL_TYPES[booking.support_type]?.label}</p>}
        <p className="card__text">{[booking.device, booking.issue_summary].filter(Boolean).join(" · ") || "No details given"}</p>
        {isVisit && <p className="card__text">{visitAddress(booking)}</p>}
        <div style={{ marginTop: 8 }}>
          <Pill tone={bookingTone(booking.status)}>{capitalize(booking.status)}</Pill>
        </div>
      </Card>

      {live && isVisit && !taking && (
        <Button size="lg" icon={<MdMap />} onClick={() => openExternal(mapsLink(booking))}>
          Open map
        </Button>
      )}

      {live && !taking && (isVisit || booking.support_type === "voice") &&
        (booking.customer_phone ? (
          <div className="btn-row">
            <Button size="lg" className="grow" variant={isVisit ? "tonal" : "filled"} icon={<MdCall />} onClick={() => openExternal(telHref(booking.customer_phone))}>
              Call {booking.customer_phone}
            </Button>
            {wa && (
              <Button size="lg" variant="tonal" onClick={() => openExternal(`https://wa.me/${wa}`)}>
                WhatsApp
              </Button>
            )}
          </div>
        ) : (
          <Notice tone="warn">No phone number on file. Ask the admin for the customer's contact.</Notice>
        ))}

      {live && booking.support_type === "video" && (
        <Button
          size="lg"
          icon={<MdVideocam />}
          onClick={() => {
            onClose();
            navigate(callPath(booking.id));
          }}>
          Join video call
        </Button>
      )}

      {live && booking.support_type === "remote_desktop" &&
        (remoteSent ? (
          <>
            <Notice tone="ok">Invite sent. The customer has the link by email.</Notice>
            {MESH_URL && (
              <Button variant="tonal" icon={<MdOpenInNew />} onClick={() => openExternal(MESH_URL)}>
                Open MeshCentral
              </Button>
            )}
          </>
        ) : (
          <Button size="lg" icon={<MdDesktopWindows />} loading={busy} onClick={() => run(async () => { await startRemoteSession(booking.id); setRemoteSent(true); })}>
            Start remote session
          </Button>
        ))}

      {live && isVisit &&
        (taking ? (
          <TakeInForm
            booking={booking}
            onBack={() => setTaking(false)}
            onDone={() => {
              snack("Device taken in. It's now under Repairs.");
              onChanged();
              onClose();
            }}
          />
        ) : (
          <Button variant="outlined" icon={<MdBuild />} disabled={busy} onClick={() => setTaking(true)}>
            Take device for repair
          </Button>
        ))}

      {error && <Notice tone="error">{error}</Notice>}

      {live && !taking && (
        <div className="btn-row">
          <Button className="grow" variant="success" icon={<MdCheckCircle />} disabled={busy} onClick={() => finish("completed")}>
            Mark completed
          </Button>
          <Button variant="outlined" icon={<MdEventBusy />} disabled={busy} onClick={() => finish("missed")}>
            Missed
          </Button>
        </div>
      )}
    </Sheet>
  );
}

/* Mail-in repair: report the result; the admin takes it from there. */
export function RepairSheet({ repair, onClose, onChanged }) {
  const snack = useSnack();
  const [mode, setMode] = useState(null);
  const [note, setNote] = useState("");
  const { busy, error, run } = useRun();
  if (!repair) return null;

  const isAdmin = getStoredUser()?.role === "admin";
  const open = repair.status === "repair" && !repair.repair_outcome;

  const submit = (outcome) =>
    run(async () => {
      await reportRepair(repair.id, { outcome, note: note.trim() || undefined });
      snack(outcome !== "repaired" ? "Marked as can't repair" : isAdmin ? "Marked repaired. Carry on under Repairs." : "Marked repaired. The admin will take it from here.");
      onChanged();
      onClose();
    });

  return (
    <Sheet open onClose={onClose} title={`${repair.brand || ""} ${repair.device || ""}`.trim()} subtitle={`${repair.reference} · ${repair.name}`}>
      <Card variant="tonal">
        <span className="t-label-sm muted">What to fix</span>
        <p style={{ margin: "4px 0 0", whiteSpace: "pre-line" }}>{repair.diagnosis_summary || repair.fault}</p>
        {repair.diagnosis_summary && repair.fault && (
          <p className="t-body-sm muted" style={{ margin: "8px 0 0" }}>
            Customer said: {repair.fault}
          </p>
        )}
      </Card>
      <Notice>The customer has approved and paid. No amount is needed from you.</Notice>

      {!open ? (
        <Notice tone="ok">{repair.repair_outcome === "repaired" ? "You marked this repaired" : repair.repair_outcome === "unrepairable" ? "You marked this can't be repaired" : "Finished"}. {isAdmin ? "Carry on under Repairs." : "Waiting on the admin."}</Notice>
      ) : mode === "unrepairable" ? (
        <>
          <TextField label="Why can't it be repaired?" multiline rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} supporting="e.g. Motherboard is cracked; part not available" />
          <Button size="lg" variant="danger" disabled={!note.trim()} loading={busy} onClick={() => submit("unrepairable")}>
            {isAdmin ? "Save" : "Send to admin"}
          </Button>
          <Button variant="text" onClick={() => setMode(null)}>
            Back
          </Button>
        </>
      ) : (
        <>
          <TextField label={isAdmin ? "Note (optional)" : "Note for the admin (optional)"} multiline rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          <Button size="lg" variant="success" icon={<MdBuild />} loading={busy} onClick={() => submit("repaired")}>
            Mark repaired
          </Button>
          <Button variant="outlined" icon={<MdReportProblem />} disabled={busy} onClick={() => setMode("unrepairable")}>
            Can't repair it
          </Button>
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </Sheet>
  );
}

const TICKET_STATUSES = ["Open", "In Progress", "Pending", "Completed"];

/* Other support tickets: update the status. */
export function TicketSheet({ ticket, onClose, onChanged }) {
  const snack = useSnack();
  const { busy, error, run } = useRun();
  if (!ticket) return null;
  const wa = whatsappNumber(ticket.customer_phone);

  const update = (status) =>
    run(async () => {
      await setTicketStatus(ticket.id, status);
      snack(`Status: ${status}`);
      onChanged();
      if (status === "Completed") onClose();
    });

  return (
    <Sheet open onClose={onClose} title={ticket.device || "Support ticket"} subtitle={`${ticket.ticket_code} · ${ticket.customer_name}`}>
      <Card variant="tonal">
        <p style={{ margin: 0 }}>{ticket.issue}</p>
        <div className="row" style={{ marginTop: 8 }}>
          <Pill tone={ticketTone(ticket.status)}>{ticket.status}</Pill>
          {ticket.priority && <Pill tone="muted">{ticket.priority}</Pill>}
        </div>
      </Card>
      {ticket.customer_phone && (
        <div className="btn-row">
          <Button className="grow" variant="tonal" icon={<MdCall />} onClick={() => openExternal(telHref(ticket.customer_phone))}>
            Call customer
          </Button>
          {wa && (
            <Button variant="tonal" onClick={() => openExternal(`https://wa.me/${wa}`)}>
              WhatsApp
            </Button>
          )}
        </div>
      )}
      {ticket.status !== "Completed" && (
        <>
          <SelectField label="Status" value={ticket.status} onChange={(e) => update(e.target.value)} options={TICKET_STATUSES} disabled={busy} />
          <Button size="lg" variant="success" icon={<MdCheckCircle />} loading={busy} onClick={() => update("Completed")}>
            Mark complete
          </Button>
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </Sheet>
  );
}

/** Opens the right sheet for a job from buildJobs(). */
export function JobSheet({ job, onClose, onChanged }) {
  if (!job) return null;
  if (job.kind === "appointment") return <AppointmentSheet booking={job.raw} onClose={onClose} onChanged={onChanged} />;
  if (job.kind === "repair") return <RepairSheet repair={job.raw} onClose={onClose} onChanged={onChanged} />;
  return <TicketSheet ticket={job.raw} onClose={onClose} onChanged={onChanged} />;
}
