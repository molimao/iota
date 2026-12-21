import "./fleet-loading.css";
import type { useFleet } from "@/hooks/use-fleet";
import { readFleetSummary } from "@/lib/fleet-summary";
import { LANGUAGE_TAG } from "@/lib/site";
import { fleetCopy } from "./fleet-copy";
import { useLocale } from "./site/locale";

export function FleetLoading({ userId }: { userId: string | null }) {
  const { locale } = useLocale();
  const c = fleetCopy(locale);
  const saved = userId ? readFleetSummary(userId) : null;
  return (
    <div role="status">
      {saved && (
        <p>
          {c.staleData} · {c.devices} {saved.count} · {c.updatedAt}{" "}
          {new Date(saved.updatedAt).toLocaleString(LANGUAGE_TAG[locale])}
        </p>
      )}
      <p>{c.checking}</p>
    </div>
  );
}

export function FleetReadError({
  source,
  updatedAt,
  fetching,
  retry,
}: {
  source: "list" | "status" | "local";
  updatedAt: number;
  fetching: boolean;
  retry: () => void;
}) {
  const { locale } = useLocale();
  const c = fleetCopy(locale);
  const message =
    source === "local"
      ? c.localFailed
      : source === "status"
        ? c.statusFailed
        : updatedAt
          ? c.listStale
          : c.listFailed;
  return (
    <div className="fleet-read-error" role="alert">
      <div>
        {message}
        {updatedAt > 0 && (
          <small>
            {c.lastRead} · {new Date(updatedAt).toLocaleString(LANGUAGE_TAG[locale])}
          </small>
        )}
      </div>
      <button type="button" className="fleet-outline" disabled={fetching} onClick={retry}>
        {fetching ? c.refreshingData : c.retry}
      </button>
    </div>
  );
}

export function FleetListError({ fleet }: { fleet: ReturnType<typeof useFleet> }) {
  if (!fleet.error) return null;
  const local = fleet.error === "local_read_failed";
  return (
    <FleetReadError
      source={local ? "local" : "list"}
      updatedAt={local ? 0 : fleet.updatedAt}
      fetching={!local && fleet.fetching}
      retry={local ? fleet.reloadLocal : fleet.reload}
    />
  );
}
