import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MdCheck, MdDesktopWindows, MdHome, MdLocalShipping } from "react-icons/md";
import { AppBar, Button, Card, EmptyState, ErrorState, Notice, PickerField, Screen, Section, SkeletonList, TextField, useAsync } from "../../ui";
import { getServices } from "../../core/api/services.api";
import { getDispatchZones } from "../../core/api/shipments.api";
import { createBooking, getBookingSlots } from "../../core/api/bookings.api";
import { initializePayment } from "../../core/api/payments.api";
import { VISIT_REFUND_RULE } from "../../core/utils/bookingTypes";
import { formatSlot } from "../../core/utils/schedule";
import { payWithPaystack } from "../../core/paystack";
import { getStoredUser } from "../../core/session";
import { formatDate, naira } from "../../lib/format";
import DayTimePicker from "../shared/DayTimePicker";
import ServiceList from "../shared/ServiceList";

const MODES = {
  remote: { icon: <MdDesktopWindows />, title: "Remote", text: "We connect to your computer over the internet. It must be able to go online." },
  visit: { icon: <MdHome />, title: "We come to you", text: "At your home or office in Abuja. Allow up to 2 hours." },
  pickup: { icon: <MdLocalShipping />, title: "We collect it", text: "Pay the pickup fee now. You approve a quote before any repair starts." },
};
const STEPS = ["How", "Details", "Time", "Pay"];
const TIME_STEP = 2;

const getVisitSlots = (date) => getBookingSlots(date, "visit");

/**
 * Book a named service (/c/service?service=ram): how, where, when, pay.
 * The server sets the price; the amounts here are for display.
 */
export default function BookService() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const user = getStoredUser();
  const { data, error: loadError, loading, reload } = useAsync(async () => {
    const [services, areas] = await Promise.all([getServices(), getDispatchZones()]);
    return { services: services || [], zones: areas?.zones || [] };
  });
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState(null);
  const [f, setF] = useState({ device: "", issue: "", phone: user?.phone || "", zone: "", address: "" });
  const [when, setWhen] = useState({ date: null, time: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [paidRef, setPaidRef] = useState(null);
  const [done, setDone] = useState(null);

  const zones = useMemo(() => data?.zones || [], [data]);
  const zoneOptions = useMemo(() => zones.map((z) => ({ value: z.id, label: z.name, meta: naira(z.fee), group: z.group })), [zones]);
  const service = data?.services.find((s) => s.id === params.get("service"));
  const zone = zones.find((z) => z.id === f.zone);
  const isVisit = mode === "visit";
  const transport = isVisit && zone ? Number(zone.fee) : 0;
  const total = Number(service?.labour || 0) + transport;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const valid = [
    Boolean(mode),
    Boolean(f.device.trim() && f.phone.replace(/\D/g, "").length >= 10 && (!isVisit || (zone && f.address.trim().length >= 5))),
    Boolean(when.date && when.time),
    true,
  ];

  const go = (next) => {
    setError(null);
    setStep(next);
    window.scrollTo(0, 0);
  };

  const next = () => {
    if (step === 0 && mode === "pickup") return navigate("/c/pickup", { state: { fault: service.name } });
    return go(step + 1);
  };

  const confirm = async (reference) => {
    setBusy(true);
    setError(null);
    try {
      setDone(
        await createBooking({
          support_type: mode,
          booking_date: when.date,
          booking_time: when.time,
          device: f.device.trim(),
          issue_summary: f.issue.trim() || null,
          payment_reference: reference,
        }),
      );
    } catch (err) {
      // Safe to retry: the same payment can only create one booking.
      setError(`${err.message} Your payment reference is ${reference}; tap Retry, or contact support with it.`);
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const intent = await initializePayment({
        purpose: "booking",
        service_id: service.id,
        mode,
        booking_date: when.date,
        booking_time: when.time,
        phone: f.phone.trim(),
        ...(isVisit && { zone: f.zone, address: f.address.trim() }),
      });
      const paid = await payWithPaystack(intent, { service: service.name, mode });
      if (!paid) {
        setBusy(false);
        return;
      }
      setPaidRef(paid.reference);
      await confirm(paid.reference);
    } catch (err) {
      setError(err.message);
      setBusy(false);
      if (err.code === "SLOT_TAKEN") {
        setWhen((w) => ({ ...w, time: null }));
        setStep(TIME_STEP);
      }
    }
  };

  if (!data || !service) {
    return (
      <Screen appBar={<AppBar title="Book a service" subtitle="Choose what you need" back />}>
        {loading && !data ? (
          <SkeletonList />
        ) : loadError ? (
          <ErrorState message={loadError.message} onRetry={reload} />
        ) : !data.services.length ? (
          <EmptyState title="No services right now">Please check back later.</EmptyState>
        ) : (
          <>
            <Notice>
              <p>
                Prices are for our work. Parts, software licences and transport are extra. Not sure what's wrong? Choose a diagnosis, or <Link to="/c/book">talk to a technician</Link>.
              </p>
            </Notice>
            <ServiceList
              services={data.services}
              onChoose={(s) => {
                setMode(null);
                go(0);
                setParams({ service: s.id });
              }}
            />
          </>
        )}
      </Screen>
    );
  }

  if (done) {
    return (
      <Screen appBar={<AppBar title="Booked" back="/c" />}>
        <div className="done-hero">
          <span className="done-hero__tick">
            <MdCheck />
          </span>
          <h2>You're booked</h2>
          <p className="muted">
            {service.name} on {formatDate(when.date, { weekday: true })} at {formatSlot(when.time)}
          </p>
          <span className="mono">{done.booking_reference}</span>
        </div>
        <Notice>
          <p>
            {isVisit
              ? `We'll come to ${f.address.trim()}, ${zone?.name}. If your job needs a part, we'll call you on ${f.phone.trim()} to agree its price first.`
              : "Please have your computer on and connected to the internet. We'll email you a link to start the session."}
          </p>
        </Notice>
        <div className="btn-col">
          <Button size="lg" variant="tonal" onClick={() => navigate(`/c/appointments/${done.id}`, { replace: true })}>
            View booking
          </Button>
          <Button variant="text" onClick={() => navigate("/c", { replace: true })}>
            Back to home
          </Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen appBar={<AppBar title={service.name} subtitle={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`} back />}>
      <div className="progress">
        <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>

      {step === 0 && (
        <Section title="How should we do it?">
          {service.note && <Notice>{service.note}</Notice>}
          {Object.entries(MODES)
            .filter(([key]) => service[key])
            .map(([key, m]) => (
              <button
                key={key}
                type="button"
                className={`option-card ${mode === key ? "is-selected" : ""}`}
                aria-pressed={mode === key}
                onClick={() => {
                  setMode(key);
                  setWhen({ date: null, time: null });
                }}>
                <span className="option-card__icon">{m.icon}</span>
                <span className="option-card__body">
                  <strong>{m.title}</strong>
                  <span>{m.text}</span>
                </span>
                <span className="option-card__price">
                  {key === "pickup" ? "Pickup fee" : naira(service.labour)}
                  {key === "visit" && <small>+ transport</small>}
                </span>
              </button>
            ))}
        </Section>
      )}

      {step === 1 && (
        <Section title={isVisit ? "Your device and address" : "Your device"}>
          <TextField label="Device brand and model" value={f.device} onChange={set("device")} supporting="e.g. HP EliteBook 840 G5" maxLength={60} />
          <TextField label="Phone number" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} maxLength={30} />
          {isVisit && (
            <>
              <PickerField
                label="Area in Abuja"
                sheetTitle="Choose your area"
                searchable
                value={f.zone}
                onChange={(id) => setF((x) => ({ ...x, zone: id }))}
                placeholder="Choose your area"
                options={zoneOptions}
                supporting={zone ? `Transport ${naira(zone.fee)}` : "Transport depends on the area"}
              />
              <TextField label="Address we should come to" multiline rows={2} autoComplete="street-address" value={f.address} onChange={set("address")} maxLength={300} />
            </>
          )}
          <TextField label="Anything we should know? (optional)" multiline rows={3} value={f.issue} onChange={set("issue")} maxLength={2000} />
        </Section>
      )}

      {step === TIME_STEP && (
        <Section title={isVisit ? "When should we arrive?" : "When suits you?"}>
          <DayTimePicker kind={isVisit ? "visit" : "booking"} fetchSlots={isVisit ? getVisitSlots : getBookingSlots} date={when.date} time={when.time} onChange={setWhen} />
        </Section>
      )}

      {step === 3 && (
        <Section title="Review and pay">
          <Card variant="tonal">
            <dl className="kv">
              <dt>Service</dt>
              <dd>
                {service.name}
                <br />
                {MODES[mode].title}
              </dd>
              <dt>Device</dt>
              <dd>{f.device}</dd>
              <dt>When</dt>
              <dd>
                {formatDate(when.date, { weekday: true })}
                <br />
                {formatSlot(when.time)}
              </dd>
              {isVisit && (
                <>
                  <dt>Address</dt>
                  <dd>
                    {f.address}, {zone?.name}
                  </dd>
                </>
              )}
              <dt>Phone</dt>
              <dd>{f.phone}</dd>
              <dt>Labour</dt>
              <dd>{naira(service.labour)}</dd>
              {isVisit && (
                <>
                  <dt>Transport</dt>
                  <dd>{naira(transport)}</dd>
                </>
              )}
              <dt className="kv__total">Pay now</dt>
              <dd className="kv__total">{naira(total)}</dd>
            </dl>
          </Card>
          {service.note && (
            <p className="t-body-sm muted" style={{ margin: 0 }}>
              {service.note}
            </p>
          )}
          <Notice>
            <p>
              {isVisit && `${VISIT_REFUND_RULE} `}
              To change the time, <Link to="/help/contact">contact us</Link> as early as you can.
            </p>
          </Notice>
        </Section>
      )}

      {error && <Notice tone="error">{error}</Notice>}

      <div className="wizard-foot">
        {step > 0 && (
          <Button variant="outlined" onClick={() => go(step - 1)} disabled={busy || Boolean(paidRef)}>
            Back
          </Button>
        )}
        {step < 3 ? (
          <Button className="grow-btn" disabled={!valid[step]} onClick={next}>
            {step === 0 && mode === "pickup" ? "Continue to pickup" : "Continue"}
          </Button>
        ) : paidRef ? (
          <Button className="grow-btn" loading={busy} onClick={() => confirm(paidRef)}>
            Retry
          </Button>
        ) : (
          <Button className="grow-btn" loading={busy} onClick={pay}>
            Pay {naira(total)}
          </Button>
        )}
      </div>
    </Screen>
  );
}
