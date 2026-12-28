import { useState } from "react";
import { MdEvent, MdBuild, MdConfirmationNumber, MdWorkOff } from "react-icons/md";
import { AppBar, Chip, EmptyState, List, ListItem, Notice, Pill, Screen, SkeletonList } from "../../ui";
import { capitalize } from "../../lib/format";
import { BOOKING_ICONS } from "../shared/bookingIcons";
import useJobs from "./useJobs";
import { JobSheet } from "./JobSheets";

const KIND_ICON = { appointment: <MdEvent />, repair: <MdBuild />, ticket: <MdConfirmationNumber /> };
const KIND_LABEL = { appointment: "Booking", repair: "Repair", ticket: "Ticket" };
const STATE_TONE = { active: "primary", done: "ok", closed: "muted" };

export default function TechJobs({ title = "Assigned jobs", subtitle = "Visits, calls, repairs and tickets", emptyText = "Jobs the admin assigns to you appear here.", back }) {
  const { jobs, loading, errors, reload } = useJobs();
  const [filter, setFilter] = useState("active");
  const [kind, setKind] = useState("all");
  const [open, setOpen] = useState(null);

  const visible = jobs.filter((j) => (filter === "all" || j.state === filter) && (kind === "all" || j.kind === kind));

  return (
    <Screen appBar={<AppBar title={title} subtitle={subtitle} back={back} />}>
      <div className="chips chips--scroll">
        {[
          ["active", "To do"],
          ["done", "Done"],
          ["all", "All"],
        ].map(([v, l]) => (
          <Chip key={v} selected={filter === v} onClick={() => setFilter(v)}>
            {l}
          </Chip>
        ))}
        <span style={{ width: 8, flex: "none" }} />
        {[
          ["all", "Every kind"],
          ["appointment", "Bookings"],
          ["repair", "Repairs"],
          ["ticket", "Tickets"],
        ].map(([v, l]) => (
          <Chip key={v} selected={kind === v} onClick={() => setKind(v)}>
            {l}
          </Chip>
        ))}
      </div>

      {errors.map((e) => (
        <Notice key={e} tone="error">
          {e}
        </Notice>
      ))}

      {loading ? (
        <SkeletonList />
      ) : visible.length === 0 ? (
        <EmptyState icon={<MdWorkOff />} title={filter === "active" ? "All caught up" : "No jobs"}>
          {filter === "active" ? `Nothing waiting for you right now. ${emptyText}` : emptyText}
        </EmptyState>
      ) : (
        <List>
          {visible.map((j) => (
            <ListItem
              key={j.key}
              icon={(j.kind === "appointment" && BOOKING_ICONS[j.raw.support_type]) || KIND_ICON[j.kind]}
              leadTone={j.state === "active" ? undefined : "muted"}
              over={`${KIND_LABEL[j.kind]} · ${j.reference || ""} · ${j.when}`}
              title={j.customer || j.title}
              text={`${j.title}${j.subtitle ? `: ${j.subtitle}` : ""}`}
              trailing={<Pill tone={STATE_TONE[j.state]}>{capitalize(j.statusLabel)}</Pill>}
              onClick={() => setOpen(j)}
            />
          ))}
        </List>
      )}

      {open && <JobSheet key={open.key} job={open} onClose={() => setOpen(null)} onChanged={reload} />}
    </Screen>
  );
}
