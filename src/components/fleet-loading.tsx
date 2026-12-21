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
