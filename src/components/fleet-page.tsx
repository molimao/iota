import { FleetLoading, FleetListError, FleetReadError } from "./fleet-loading";
import { idleMiningCopy } from "./idle-bnt";
import { SyncGuidance } from "./sync-guidance";
import { trackProductEvent } from "@/lib/analytics";
import { lazy, Suspense, useState, useEffect, useRef, useCallback } from "react";
import {
  CHECKOUT_INTENT_KEY,
  IDLE_MINING_SOURCE,
  checkoutInterval,
  readCheckoutIntent,
} from "@/lib/checkout-intent";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { useFleetMonitor } from "@/hooks/use-fleet-monitor";
import { startCheckout, openBillingPortal } from "@/lib/billing.functions";
import { AVAILABLE_FLEET_PROJECTS } from "@/lib/fleet";
import { FleetWorkspace } from "./fleet-workspace";
import { fleetCopy } from "./fleet-copy";
import { useLocale } from "./site/locale";

const DailyReportSettings = lazy(() => import("./daily-report-settings").then((m) => ({ default: m.DailyReportSettings })));
const ProNotificationSettings = lazy(() => import("./pro-notification-settings").then((m) => ({ default: m.ProNotificationSettings })));
const DeviceEarningsTrend = lazy(() => import("./device-earnings-trend").then((m) => ({ default: m.DeviceEarningsTrend })));
const ProTools = lazy(() => import("./pro-tools").then((m) => ({ default: m.ProTools })));
export function FleetPage() {
  const { locale } = useLocale(),
    c = fleetCopy(locale),
    auth = useAuth();
  const { fleet, agents, reading, refresh, refreshing } = useFleetMonitor(auth.userId, auth.ready);
  const checkoutFn = useServerFn(startCheckout),
    portalFn = useServerFn(openBillingPortal);
  const [error, setError] = useState<string | null>(null);
  const billingResult = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("billing"),
  });
  const upgrade = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("upgrade"),
  });
  const projectFilter = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("project"),
  });
  const addRequested = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("add") === "1",
  });
  const timeline = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("timeline"),
  });
  const initialTimeline = auth.userId ? fleet.devices.find((device) => device.id === timeline)?.id : undefined;
  const initialProject = AVAILABLE_FLEET_PROJECTS.find((p) => p === projectFilter);
  const upgradeProject = AVAILABLE_FLEET_PROJECTS.find((p) => p === upgrade);
  const memberView = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("view") === "membership",
  });
  const fromIdleMining = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("from") === IDLE_MINING_SOURCE,
  });
  useEffect(() => {
    if (fromIdleMining && memberView && fleet.ready)
      document.getElementById("pro-plan")?.scrollIntoView({ block: "start" });
  }, [fromIdleMining, memberView, fleet.ready]);
  const message = (e: unknown) =>
    e instanceof Error && e.message === "project_device_limit_reached"
      ? c.limit
      : e instanceof Error && e.message === "invalid_binding"
        ? c.invalidId
        : e instanceof Error && e.message === "duplicate_binding"
          ? c.duplicate
          : e instanceof Error && e.message === "import_partial"
            ? c.importPartial
            : c.unavailable;
  const { userId, signInWithGoogle } = auth;
  const checkoutBusy = useRef(false);
  const cadence = useRouterState({
    select: (s) => checkoutInterval(new URLSearchParams(s.location.searchStr).get("checkout")),
  });
  const clearIntent = useCallback(() => {
    try {
      sessionStorage.removeItem(CHECKOUT_INTENT_KEY);
    } catch {
      /* Storage may be blocked. */
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("checkout");
    window.history.replaceState(window.history.state, "", url.href);
  }, []);
  const subscribe = useCallback(
    async (interval: "month" | "year") => {
      if (checkoutBusy.current) return;
      checkoutBusy.current = true;
      setError(null);
      try {
        if (!userId) {
          const url = new URL(window.location.href);
          url.searchParams.set("checkout", interval);
          window.history.replaceState(window.history.state, "", url.href);
          try {
            sessionStorage.setItem(
              CHECKOUT_INTENT_KEY,
              JSON.stringify({
                interval,
                at: Date.now(),
                path: url.pathname,
              }),
            );
          } catch {
            /* The selected interval still survives in the return URL. */
          }
          await signInWithGoogle();
          return;
        }
        // Checkout validates live billing configuration on the server.
        clearIntent();
        const result = await checkoutFn({
          data: { interval, locale, ...(fromIdleMining ? { source: IDLE_MINING_SOURCE } : {}) },
        });
        if (new URL(result.url).hostname === "checkout.stripe.com")
          trackProductEvent("begin_checkout", interval);
        window.location.assign(result.url);
      } catch {
        clearIntent();
        throw new Error(c.unavailable);
      } finally {
        checkoutBusy.current = false;
      }
    },
    [userId, signInWithGoogle, checkoutFn, locale, c.unavailable, clearIntent, fromIdleMining],
  );
  useEffect(() => {
    if (auth.error) {
      clearIntent();
      return;
    }
    if (!auth.ready || !auth.userId || !fleet.ready || !fleet.billing) return;
    let pending: "month" | "year" | null = null;
    try {
      pending = readCheckoutIntent(
        sessionStorage.getItem(CHECKOUT_INTENT_KEY),
        window.location.href,
      );
    } catch {
      /* Never auto-start without a saved intent. */
    }
    clearIntent(); // Consume before the request, including Strict Mode or a remount.
    if (pending) void subscribe(pending).catch((e) => setError(e.message));
  }, [auth.ready, auth.userId, auth.error, fleet.ready, fleet.billing, subscribe, clearIntent]);
  async function manage() {
    try {
      const result = await portalFn({ data: { locale } });
      window.location.assign(result.url);
    } catch (e) {
      setError(message(e));
    }
  }
  if (!fleet.ready)
    return (
      <main className="fleet-workspace">
        <h1>{c.title}</h1>
        {fleet.error ? <FleetListError fleet={fleet} /> : <FleetLoading userId={auth.userId} />}
      </main>
    );
  return (
    <>
      {billingResult === "success" && (
        <div className="fleet-account-bar" role="status">
          {billingResult === "success" && (
            <span>{fleet.plan === "pro" ? c.paymentConfirmed : c.paymentPending}</span>
          )}
        </div>
      )}
      {memberView && fromIdleMining && (
        <div className="fleet-account-bar">
          <span>{idleMiningCopy.afterCheckout[locale]}</span>
          <a href={`/${locale}/projects/iota#${IDLE_MINING_SOURCE}`}>
            {idleMiningCopy.back[locale]}
          </a>
        </div>
      )}
      <FleetWorkspace
        syncGuidance={<SyncGuidance />}
        initialAdd={addRequested}
        initialTimeline={initialTimeline}
        initialInterval={cadence}
        signedIn={!!auth.userId}
        initialProject={initialProject}
        devices={fleet.devices}
        plan={fleet.plan}
        billing={fleet.billing}
        reportSettings={
          <Suspense fallback={<p role="status">{c.loading}</p>}>
            <DailyReportSettings userId={auth.userId} />
            {fleet.plan === "pro" && <ProNotificationSettings userId={auth.userId} />}
          </Suspense>
        }
        deviceTrend={(device) => (
          <Suspense fallback={null}>
            <DeviceEarningsTrend userId={auth.userId} device={device} plan={fleet.plan} />
          </Suspense>
        )}
        proTools={
          <Suspense fallback={<p role="status">{c.loading}</p>}>
            <ProTools userId={auth.userId} plan={fleet.plan} devices={fleet.devices} />
          </Suspense>
        }
        initialTab={memberView ? "plans" : "devices"}
        initialPaywallProject={upgradeProject}
        reading={reading}
        agents={agents}
        notice={
          <>
            <FleetListError fleet={fleet} />
            {!memberView && auth.userId && fleet.devices.length > 0 && (
              agents.isError ? (
                <FleetReadError source="status" updatedAt={agents.dataUpdatedAt} fetching={agents.isFetching} retry={() => void agents.refetch()} />
              ) : agents.isPending ? <p role="status">{c.statusLoading}</p> : null
            )}
          </>
        }
        onRefresh={refresh}
        refreshing={refreshing}
        onAdd={async (name, hardware, binding) => {
          try {
            await fleet.mutate({
              action: "create",
              payload: { name, hardware, ...(binding ? { binding } : {}) },
            });
          } catch (e) {
            throw new Error(message(e));
          }
        }}
        onLink={async (id, project, identifier, worker, pool) => {
          try {
            await fleet.mutate({
              action: "link",
              payload: { id, binding: { project, identifier, worker, ...(pool ? { pool } : {}) } },
            });
          } catch (e) {
            throw new Error(message(e));
          }
        }}
        onSubscribe={subscribe}
        onManage={manage}
        onMutation={async (mutation) => {
          try {
            await fleet.mutate(mutation);
          } catch (e) {
            throw new Error(message(e));
          }
        }}
        error={error}
      />
    </>
  );
}
