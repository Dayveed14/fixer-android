import { useState } from "react";
import { MdAdd, MdSave } from "react-icons/md";
import { Button, Checkbox, ErrorState, List, ListItem, Notice, Pill, Section, Sheet, SkeletonList, TextField, useAsync, useSnack } from "../../ui";
import { getAllServices, saveServices } from "../../core/api/services.api";
import { naira } from "../../lib/format";

const WAYS = [
  ["remote", "Remote"],
  ["visit", "Home/office visit"],
  ["pickup", "We collect it"],
];
const NEW = { id: null, name: "", category: "Hardware", labour: "", remote: false, visit: true, pickup: true, note: "", active: true };

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);

function ServiceSheet({ service, services, onClose, onSaved }) {
  const [f, setF] = useState({ ...service, labour: service.labour ?? "", note: service.note || "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async () => {
    const item = { ...f, name: f.name.trim(), category: f.category.trim(), labour: f.labour === "" ? null : Number(f.labour) };
    if (!item.id) {
      item.id = slugify(item.name);
      if (item.id.length < 2 || services.some((s) => s.id === item.id)) {
        setError("That service is already on the list.");
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const list = service.id ? services.map((s) => (s.id === item.id ? item : s)) : [...services, item];
      const result = await saveServices(list);
      onSaved(result.services);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={() => !busy && onClose()} title={service.id ? "Edit service" : "Add a service"}>
      <TextField label="Service name" value={f.name} onChange={set("name")} maxLength={120} />
      <TextField label="Category" value={f.category} onChange={set("category")} supporting={`e.g. ${[...new Set(services.map((s) => s.category))].join(", ")}`} maxLength={40} />
      <TextField label="Labour (₦)" type="number" inputMode="numeric" value={f.labour} onChange={set("labour")} supporting="Leave empty for jobs you quote after pickup" />
      <div>
        {WAYS.map(([key, label]) => (
          <Checkbox key={key} checked={Boolean(f[key])} onChange={set(key)} label={label} />
        ))}
      </div>
      <TextField label="Note to customers (optional)" multiline rows={2} value={f.note} onChange={set("note")} maxLength={300} />
      <Checkbox checked={Boolean(f.active)} onChange={set("active")} label="Offer this service" />
      {error && <Notice tone="error">{error}</Notice>}
      <Button size="lg" icon={<MdSave />} loading={busy} disabled={!f.name.trim() || !f.category.trim()} onClick={save}>
        Save service
      </Button>
    </Sheet>
  );
}

/** The service price list. Each service saves on its own. */
export default function ServicesEditor() {
  const snack = useSnack();
  const { data: services, error, loading, reload, setData } = useAsync(getAllServices);
  const [open, setOpen] = useState(null);

  if (loading && !services) return <SkeletonList />;
  if (error) return <ErrorState message={error.message} onRetry={reload} />;

  return (
    <>
      <p className="muted" style={{ margin: 0 }}>
        Customers pay the labour price upfront for remote jobs and visits. Visits add the area's fee as transport.
      </p>
      <Button variant="tonal" icon={<MdAdd />} onClick={() => setOpen(NEW)}>
        Add a service
      </Button>
      {[...new Set(services.map((s) => s.category))].map((category) => (
        <Section key={category} title={category}>
          <List>
            {services
              .filter((s) => s.category === category)
              .map((s) => (
                <ListItem
                  key={s.id}
                  title={s.name}
                  text={WAYS.filter(([k]) => s[k])
                    .map(([, l]) => l)
                    .join(" · ")}
                  trailing={s.active ? <b>{s.labour ? naira(s.labour) : "Quoted"}</b> : <Pill tone="muted">Off</Pill>}
                  onClick={() => setOpen(s)}
                />
              ))}
          </List>
        </Section>
      ))}
      {open && (
        <ServiceSheet
          key={open.id || "new"}
          service={open}
          services={services}
          onClose={() => setOpen(null)}
          onSaved={(list) => {
            setData(list);
            setOpen(null);
            snack("Service saved");
          }}
        />
      )}
    </>
  );
}
