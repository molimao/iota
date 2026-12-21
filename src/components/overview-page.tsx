import { FleetLoading, FleetListError, FleetReadError } from "./fleet-loading";
import { lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Plus, RefreshCw } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useFleetMonitor } from "@/hooks/use-fleet-monitor";
import {
  useDiscreteScanSummary,
  type DiscreteScanSummary,
} from "@/hooks/use-discrete-scan-summary";
import type { AgentInfo } from "@/lib/device-agent";
import type { FleetBinding, FleetDevice } from "@/lib/fleet";
import type { DailyReport } from "@/lib/daily-report";
import { useLocale } from "./site/locale";
import { monitorViewCopy } from "./monitor-views";
import { fleetCopy } from "./fleet-copy";
import type { ProjectReading } from "./fleet-review-data";
import { discreteDevices, type DiscreteDevice } from "./discrete-agent-reading";
const EarningsBoard = lazy(() =>
  import("./earnings-board").then((m) => ({ default: m.EarningsBoard })),
);
const YieldCheck = lazy(() => import("./yield-check").then((m) => ({ default: m.YieldCheck })));
const DiscreteOverviewCard = lazy(() =>
  import("./discrete-overview-card").then((m) => ({ default: m.DiscreteOverviewCard })),
);
const OverviewAttention = lazy(() =>
  import("./overview-attention").then((m) => ({ default: m.OverviewAttention })),
);
export function OverviewPage() {
  const auth = useAuth();
  const { fleet, agents, reading, refresh, refreshing } = useFleetMonitor(auth.userId, auth.ready);
  const { summary } = useDiscreteScanSummary(auth.userId);
  const xdsDevices = discreteDevices(fleet.devices, agents.isSuccess ? agents.data : []);
  const { locale } = useLocale(),
    c = fleetCopy(locale),
    views = monitorViewCopy(locale);
  if (!fleet.ready)
    return (
      <main className="fleet-workspace overview-page">
        <h1>{views.overview}</h1>
        {fleet.error ? <FleetListError fleet={fleet} /> : <FleetLoading userId={auth.userId} />}
      </main>
    );
  return (
    <OverviewWorkspace
      userId={auth.userId}
      devices={fleet.devices}
      reading={reading}
      attention={auth.userId && !agents.isError ? { agents: agents.data } : undefined}
      onRefresh={refresh}
      refreshing={refreshing}
      xds={xdsDevices.length || summary ? { devices: xdsDevices, summary } : undefined}
      notice={
        <>
          <FleetListError fleet={fleet} />
          {auth.userId && fleet.devices.length > 0 && agents.isError && (
            <FleetReadError
              source="status"
              updatedAt={agents.dataUpdatedAt}
              fetching={agents.isFetching}
              retry={() => void agents.refetch()}
            />
          )}
        </>
      }
    />
  );
}
export function OverviewWorkspace({
  userId,
  devices,
  reading,
  preview = false,
  history,
  previewPrices,
  onRefresh,
  refreshing = false,
  notice,
  xds,
  attention,
}: {
  userId?: string | null | undefined;
  devices: FleetDevice[];
  reading: (b: FleetBinding) => ProjectReading;
  preview?: boolean;
  history?: DailyReport[] | undefined;
  previewPrices?: Partial<Record<import("@/lib/projects").ProjectId, number>> | undefined;
  onRefresh?: (() => Promise<void>) | undefined;
  refreshing?: boolean | undefined;
  notice?: React.ReactNode;
  attention?: { agents: readonly AgentInfo[] | undefined; unavailable?: boolean } | undefined;
  xds?:
    { devices: DiscreteDevice[]; summary: DiscreteScanSummary | null; now?: number } | undefined;
}) {
  const { locale } = useLocale(),
    c = fleetCopy(locale),
    views = monitorViewCopy(locale);
  return (
    <main className="fleet-workspace overview-page">
      <header className="overview-heading">
        <div>
          <h1>{views.overview}</h1>
        </div>
        <div>
          <Link
            className="fleet-outline"
            to="/$locale/devices"
            params={{ locale }}
            preload="intent"
          >
            {c.title}
            <ArrowUpRight size={15} />
          </Link>
          {onRefresh && devices.length > 0 && (
            <button
              className="fleet-outline"
              disabled={refreshing}
              onClick={() => void onRefresh()}
            >
              <RefreshCw size={15} className={refreshing ? "reading-spin" : ""} />
              {refreshing ? c.refreshingData : c.refreshData}
            </button>
          )}
        </div>
      </header>
      {notice}
      {devices.length || xds ? (
        <>
          <Suspense fallback={<p role="status">{c.statusLoading}</p>}>
            {attention && devices.length > 0 && (
              <OverviewAttention
                devices={devices}
                agents={attention.agents}
                unavailable={!!attention.unavailable}
                locale={locale}
                preview={preview}
              />
            )}
          </Suspense>
          <Suspense fallback={null}>
            {(userId || (preview && attention)) &&
              (devices.some((device) => device.bindings.some((b) => b.project === "iota")) ||
                attention?.agents?.some((a) => a.snapshot.idleBnt || a.snapshot.idleXds)) && (
                <YieldCheck
                  preview={preview}
                  userId={userId ?? null}
                  devices={devices}
                  reading={reading}
                />
              )}
          </Suspense>
          <Suspense fallback={<p role="status">{c.loading}</p>}>
            <EarningsBoard
              devices={devices}
              reading={reading}
              preview={preview}
              previewHistory={history}
              previewPrices={previewPrices}
              xdsCard={xds ? <DiscreteOverviewCard {...xds} locale={locale} /> : undefined}
            />
          </Suspense>
        </>
      ) : (
        <section className="overview-empty">
          <h2>{views.overviewEmpty}</h2>
          <p>{views.overviewEmptyHelp}</p>
          <Link
            className="site-button"
            to="/$locale/devices"
            params={{ locale }}
            search={{ add: 1 }}
            preload="intent"
          >
            <Plus size={16} />
            {c.add}
          </Link>
        </section>
      )}
    </main>
  );
}
