import { useNavigate } from "react-router-dom";
import { AppBar, EmptyState, ErrorState, Notice, Screen, SkeletonList, useAsync } from "../../ui";
import { getServices } from "../../core/api/services.api";
import ServiceList from "../shared/ServiceList";

/** Price list for guests. Choosing a service asks them to sign in, then carries on. */
export default function Services() {
  const navigate = useNavigate();
  const { data: services, error, loading, reload } = useAsync(getServices);

  return (
    <Screen appBar={<AppBar title="Services and prices" back />}>
      <Notice>Prices are for our work. Parts, software licences and transport are extra.</Notice>
      {loading && !services ? (
        <SkeletonList />
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !services?.length ? (
        <EmptyState title="No services right now">Please check back later.</EmptyState>
      ) : (
        <ServiceList services={services} onChoose={(s) => navigate("/login", { state: { from: `/c/service?service=${encodeURIComponent(s.id)}` } })} />
      )}
    </Screen>
  );
}
