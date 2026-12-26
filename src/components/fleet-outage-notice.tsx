import { fleetOutageCopy as c, fleetOutageTitle, stoppedTogether } from "@/lib/fleet-outage";
import { LANGUAGE_TAG, type SiteLocale } from "@/lib/site";

export function FleetOutageNotice({
  devices,
  agents,
  now,
  locale,
}: {
  devices: readonly { id: string; name: string }[];
  agents: ReadonlyMap<string, { lastSeen: string | null }>;
  now: number;
  locale: SiteLocale;
}) {
  const group = stoppedTogether(devices, agents, now);
  if (!group.length) return null;
  const clock = new Intl.DateTimeFormat(LANGUAGE_TAG[locale], {
    timeZone: "Asia/Hong_Kong",
    dateStyle: "short",
    timeStyle: "short",
  });
  return (
    <aside className="fleet-outage">
      <strong role="status">{fleetOutageTitle(group.length, locale)}</strong>
      <p>{c.hint[locale]}</p>
      <details>
        <summary>{c.details[locale]} · UTC+8</summary>
        <ul>
          {group.map(({ id, name, at }) => (
            <li key={id}>
              <span>{name}</span>
              <time>{clock.format(at)}</time>
            </li>
          ))}
        </ul>
      </details>
    </aside>
  );
}
