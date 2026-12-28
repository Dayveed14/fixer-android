import { useState } from "react";
import { MdAdd, MdChevronLeft, MdChevronRight, MdDeleteOutline, MdPayments } from "react-icons/md";
import { Button, Card, EmptyState, ErrorState, IconButton, List, ListItem, Notice, Section, SelectField, Sheet, SkeletonList, TextField, useAsync, useConfirm, useSnack } from "../../ui";
import { addIncomeEntry, getIncome, removeIncomeEntry } from "../../core/api/income.api";
import { ENTRY_KINDS, changeLabel, dayLabel, incomeRows, lineDetail, monthLabel, shiftMonth, signedNaira, thisMonth, today } from "../../core/utils/income";

function EntrySheet({ job, onClose, onSaved }) {
  const [f, setF] = useState({ kind: "part", amount: "", note: "", date: today() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await addIncomeEntry({ ...f, amount: Number(f.amount), note: f.note.trim(), ...(job && { job: { type: job.type, id: job.id } }) });
      onSaved(f.date.slice(0, 7));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={() => !busy && onClose()} title={job ? `Add to ${job.reference}` : "Add a cost or cash"}>
      <SelectField label="What is it?" value={f.kind} onChange={set("kind")} options={ENTRY_KINDS} />
      <TextField label="Amount (₦)" type="number" inputMode="decimal" value={f.amount} onChange={set("amount")} />
      <TextField label="What for?" value={f.note} onChange={set("note")} supporting="e.g. 8GB DDR4 RAM" maxLength={200} />
      <TextField label="Date" type="date" max={today()} value={f.date} onChange={set("date")} />
      {f.kind === "refund" && <Notice>Cancelled bookings and failed repairs are already left out. Only add other refunds.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <Button size="lg" loading={busy} disabled={!(Number(f.amount) > 0) || !f.note.trim() || !f.date} onClick={save}>
        Save
      </Button>
    </Sheet>
  );
}

function LineSheet({ line, canAdd, onAdd, onRemove, onClose }) {
  return (
    <Sheet open onClose={onClose} title={signedNaira(line.income)} subtitle={line.title}>
      <Card variant="tonal">
        <dl className="kv">
          <dt>Date</dt>
          <dd>{dayLabel(line.date)}</dd>
          {line.customer && (
            <>
              <dt>Customer</dt>
              <dd>{line.customer}</dd>
            </>
          )}
          {line.job && (
            <>
              <dt>Job</dt>
              <dd>{line.job.reference}</dd>
            </>
          )}
          {line.paid !== undefined && (
            <>
              <dt>Paid</dt>
              <dd>{signedNaira(line.paid)}</dd>
            </>
          )}
          {line.transport > 0 && (
            <>
              <dt>Transport</dt>
              <dd>{signedNaira(line.transport)}, left out</dd>
            </>
          )}
        </dl>
      </Card>
      {line.note && <Notice>{line.note}.</Notice>}
      {line.entry_id ? (
        <Button variant="outlined" icon={<MdDeleteOutline />} onClick={onRemove}>
          Remove
        </Button>
      ) : (
        line.job &&
        canAdd && (
          <Button icon={<MdAdd />} onClick={onAdd}>
            Add a cost for this job
          </Button>
        )
      )}
    </Sheet>
  );
}

/** What Fixer kept this month, and how it adds up. */
export default function IncomeTab() {
  const [month, setMonth] = useState(thisMonth);
  const [adding, setAdding] = useState(null); // null | { job? }
  const [open, setOpen] = useState(null);
  const confirm = useConfirm();
  const snack = useSnack();
  const { data, error, reload } = useAsync(() => getIncome(month), [month]);

  const saved = (savedMonth) => {
    setAdding(null);
    snack("Saved");
    if (savedMonth === month) reload();
    else setMonth(savedMonth);
  };

  const remove = async (line) => {
    setOpen(null);
    if (!(await confirm({ title: "Remove this?", body: `${line.title} (${signedNaira(line.income)})`, confirm: "Remove", danger: true }))) return;
    try {
      await removeIncomeEntry(line.entry_id);
      snack("Removed");
    } catch (err) {
      snack(err.message);
    }
    reload();
  };

  const t = data?.totals;
  const change = data && changeLabel(data.change_percent, data.month);

  return (
    <>
      <div className="row income-month">
        <IconButton icon={<MdChevronLeft />} label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} />
        <strong>{monthLabel(month)}</strong>
        <IconButton icon={<MdChevronRight />} label="Next month" disabled={month >= thisMonth()} onClick={() => setMonth(shiftMonth(month, 1))} />
      </div>

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <SkeletonList />
      ) : (
        <>
          <Card variant="tonal">
            <p className="income-total">{signedNaira(t.income)}</p>
            <p className="card__text">{change ? `Income · ${change}` : "Income"}</p>
            {incomeRows(t).length > 0 && (
              <dl className="kv" style={{ marginTop: 12 }}>
                {incomeRows(t).map((r) => [<dt key={r.key}>{r.label}</dt>, <dd key={`${r.key}-n`}>{signedNaira(r.amount)}</dd>])}
              </dl>
            )}
          </Card>
          <p className="t-body-sm muted" style={{ margin: 0 }}>
            Customers paid {signedNaira(t.paid)} through Paystack.
            {t.transport > 0 && ` ${signedNaira(t.transport)} of it was for pickup, delivery and transport, so it isn't counted as income.`}
            {t.returned > 0 && ` ${signedNaira(t.returned)} was for cancelled, failed or deleted jobs, so it isn't counted either.`}
          </p>
          {data.can_add ? (
            <Button variant="tonal" icon={<MdAdd />} onClick={() => setAdding({})}>
              Add a cost or cash received
            </Button>
          ) : (
            <Notice tone="warn">To add parts and other costs, run the 2026-12-28c_income.sql migration.</Notice>
          )}
          {data.lines.length === 0 ? (
            <EmptyState icon={<MdPayments />} title="Nothing this month" />
          ) : (
            <Section title="Details">
              <List>
                {data.lines.map((l) => (
                  <ListItem key={l.id} over={dayLabel(l.date)} title={l.title} text={lineDetail(l) || undefined} trailing={<b>{signedNaira(l.income)}</b>} onClick={() => setOpen(l)} />
                ))}
              </List>
            </Section>
          )}
        </>
      )}

      {open && (
        <LineSheet
          line={open}
          canAdd={data?.can_add}
          onClose={() => setOpen(null)}
          onRemove={() => remove(open)}
          onAdd={() => {
            setAdding({ job: open.job });
            setOpen(null);
          }}
        />
      )}
      {adding && <EntrySheet job={adding.job} onClose={() => setAdding(null)} onSaved={saved} />}
    </>
  );
}
