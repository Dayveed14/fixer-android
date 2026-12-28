import TechJobs from "../tech/TechJobs";

/** Jobs the admin has assigned to themselves, in one list. */
export default function AdminMyJobs() {
  return <TechJobs title="My jobs" subtitle="Everything you've assigned to yourself" emptyText="Assign a booking or repair to yourself and it appears here." back />;
}
