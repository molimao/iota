import { IotaLookupQueue, IotaLookupSave } from "./iota-lookup-save";
import { IotaPublicLookupForm } from "./iota-public-lookup-form";
import { AgentPairing } from "./agent-pairing";
import { IdleBntEntry, IdleBntListStatus, idleBntSettingsQuery, idleMiningCopy } from "./idle-bnt";
import { IDLE_MINING_SOURCE } from "@/lib/checkout-intent";
import { agentDisplayPhase, agentOnline, type AgentInfo } from "@/lib/device-agent";
import type { IdleBntConfig } from "@/lib/idle-bnt";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SyncGuidance } from "./sync-guidance";
import "./project-device-views.css";
import { ProjectAgentControls } from "./project-agent-controls";
import { IotaPublicRunLabels as IotaRunLabels } from "./iota-public-run-labels";
import { IotaDeviceRun, IotaRosterStatus } from "./iota-device-run";
import { useMatchedDeviceAgent } from "@/hooks/use-matched-device-agent";
import { iotaDeviceDisplay } from "@/lib/iota-device-display";
import { useAgentClock } from "@/hooks/use-agent-clock";
import { officialRun } from "@/lib/iota-run";
import { DailyRewardsSummary } from "./daily-rewards-summary";
import { ReportEntry } from "./daily-report-discovery";
import { agentCopy } from "./device-agent-copy";
import { DeviceAgentSummary } from "./device-agent-summary";
import { useBilling } from "@/hooks/use-billing";
import { onboardingCopy, projectHelpPath } from "@/lib/onboarding";
import { trackActivationEvent, trackFunnelEvent } from "@/lib/analytics";
import { minerIdError, shortId } from "@/lib/ss58";
import { useRouterState } from "@tanstack/react-router";
import { lazy, Suspense, useMemo } from "react";
import { diagnoseDevice } from "@/lib/diagnose";
import { ProjectAboutSection, type ProjectGuideLink } from "./project-about-section";
import { QuietDetails, simpleCopy } from "./simple-ui";
import { monitorViewCopy } from "./monitor-views";
import { fleetCopy } from "./fleet-copy";
import { localizeValue } from "@/components/site/localization";
import { withLocales } from "@/components/site/localization";
import { useLocale } from "@/components/site/locale";
import { useEffect, useState, useRef } from "react";
import {
  Plus,
  RefreshCw,
  Download,
  Upload,
  Monitor,
  ArrowUpRight,
  ChartNoAxesColumn,
  X,
  LoaderCircle,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FarmLine } from "@/components/farm-view";
import { DeviceForm } from "@/components/device-form";
import { IotaAddFlow } from "./iota-add-flow";
import { iotaAddCopy } from "./iota-add-copy";
import { DeviceActions } from "@/components/device-actions";
import { DataHealth } from "@/components/data-health";
import { useAuth } from "@/hooks/use-auth";
import { useWatchlist } from "@/hooks/use-watchlist";
import { useIotaDashboard, type DeviceView } from "@/hooks/use-iota-dashboard";
import {
  BUCKET_LABEL,
  STATUS_META,
  officialSignals,
  type OfficialSignal,
  type StatusBucket,
} from "@/lib/device-status";
import { RECONCILE_NOTES, type Diagnosis } from "@/lib/diagnose";
import { formatIota, formatUsd, hongKongDayStartSeconds, iotaUnitsToUsd } from "@/lib/earnings";
import { formatAgo, formatCount, formatIotaThroughput, formatSecondsTimestamp } from "@/lib/format";
import { localized as l } from "@/lib/product-discovery";
import { getIotaTodayTraining } from "@/lib/device-agent.functions";
import { getIotaOfficialTrainingToday } from "@/lib/iota.functions";
import { officialIotaTrainingAt, type IotaOfficialTrainingSummary } from "@/lib/iota-official-training";
import { iotaTodayTraining } from "@/lib/iota-today-training";
import type { SiteLocale } from "@/lib/site";
import { IotaTodayTraining } from "./iota-today-training";
import { DeviceTimeline, timelineCopy } from "./device-timeline";

type DetailTab = "diagnose" | "overview" | "history" | "rewards";
const ProjectAbout = lazy(() => import("./project-about").then((m) => ({ default: m.ProjectAbout })));
const DeviceHistory = lazy(() => import("./device-history").then((m) => ({ default: m.DeviceHistory })));

function signalText(signal: OfficialSignal, t: (key: string) => string) {
  if (signal === "yes") return t("是");
  if (signal === "no") return t("否");
  return t("还看不到");
}

function PresenceSignals({ miner }: { miner: DeviceView["miner"] }) {
  const { t, en, locale } = useLocale();
  const signals = officialSignals(miner);
  return (
    <div className="presence">
      <div>
        <span>{localizeValue(en ? "Official active flag" : "官方活跃标记", locale)}</span>
        <b data-signal={signals.online}>{signalText(signals.online, t)}</b>
      </div>
      <div>
        <span>{t("已开始训练")}</span>
        <b data-signal={signals.training}>{signalText(signals.training, t)}</b>
      </div>
    </div>
  );
}

function MoneyPair({
  units,
  usdPerIota,
  large = false,
}: {
  units: number | null | undefined;
  usdPerIota: number | null;
  large?: boolean;
}) {
  const { locale, en } = useLocale();
  const iota = formatIota(units ?? null, 8, locale);
  const usd = formatUsd(iotaUnitsToUsd(units ?? null, usdPerIota));
  return (
    <span className={`money-pair${large ? " large" : ""}`}>
      <strong>
        {iota} <small>IOTA</small>
      </strong>
      <em>
        <span>{usd} USD</span>
        {large && <small>{localizeValue(en ? "Estimated value" : "美元估值", locale)}</small>}
      </em>
    </span>
  );
}
function DiagnosisBlock({ diagnosis: originalDiagnosis }: { diagnosis: Diagnosis }) {
  const { locale, en } = useLocale();
  const diagnosis = withLocales(originalDiagnosis);
  return (
    <div className="diagnosis">
      {diagnosis.notes.map((note) => (
        <section key={note.code} data-tone={note.tone}>
          <h4>{note.title[locale]}</h4>
          <p>{note.cause[locale]}</p>
          {note.steps.length ? (
            <ol>
              {note.steps.map((step) => (
                <li key={step.en}>{step[locale]}</li>
              ))}
            </ol>
          ) : null}
          {note.slug ? (
            <a href={`/${locale}/learn/${note.slug}`}>
              {localizeValue(en ? "Details" : "说明", locale)}
              <ArrowUpRight size={14} />
            </a>
          ) : null}
        </section>
      ))}
      <details className="diagnosis-reconcile">
        <summary>
          {localizeValue(en ? "Numbers differ from another source" : "与其他来源不一致", locale)}
        </summary>
        <dl>
          {withLocales(RECONCILE_NOTES).map((item) => (
            <div key={item.q.en}>
              <dt>{item.q[locale]}</dt>
              <dd>{item.a[locale]}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function SavedIotaDashboard({
  previewIdleMining,
  showPublicLookup,
  guideLinks,
}: {
  previewIdleMining?: React.ReactNode;
  showPublicLookup: boolean;
  guideLinks?: readonly ProjectGuideLink[] | undefined;
}) {
  const { t, en, locale } = useLocale();
  const auth = useAuth();
  const publicLookup = showPublicLookup && !auth.userId;
  const watch = useWatchlist(auth.userId, auth.ready);
  const billing = useBilling(auth.userId, auth.ready);
  const atLimit = watch.projectCount >= watch.limit;
  const dash = useIotaDashboard(watch.devices, watch.loaded);
  const agentEvidence = useMatchedDeviceAgent();
  const idleMiningCheckout = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("billing") === "success",
  });
  const miningRequested = useRouterState({ select: (s) => s.location.hash === IDLE_MINING_SOURCE });
  const agentNow=useAgentClock();
  const trainingDay = hongKongDayStartSeconds(dash.now);
  const readTraining = useServerFn(getIotaTodayTraining);
  const todayTraining = useQuery({
    queryKey: ["iota-today-training", auth.userId, trainingDay],
    queryFn: () => readTraining(),
    enabled: agentEvidence.enabled && dash.views.length > 0,
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: false,
  });
  const readOfficialTraining = useServerFn(getIotaOfficialTrainingToday);
  const officialTraining = useQuery({
    queryKey: ["iota-official-training", auth.userId, trainingDay],
    queryFn: () => readOfficialTraining(),
    enabled: auth.ready && !!auth.userId && dash.views.length > 0,
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: false,
  });
  const displayViews = dash.views.map(view=>{
    const device=agentEvidence.devices?.find(d=>d.bindings.some(b=>b.project==="iota"&&b.identifier===view.entry.hotkey));
    const agent=agentEvidence.enabled ? agentEvidence.query.data?.find(a=>a.deviceId===device?.id) : undefined;
    const now=agentNow || Date.now();
    return {
      ...view,
      todayTraining: (() => {
        const stored = device ? todayTraining.data?.[device.id] : undefined;
        const live = iotaTodayTraining([], agent, now);
        const officialAt = officialIotaTrainingAt(view.status === "contributing" ? view.miner : null, now);
        const archived = officialTraining.data?.[view.entry.hotkey];
        const trainedAt = Math.max(
          stored?.trainedAt ?? 0, live.latestTrainingAt ?? 0, officialAt ?? 0,
          archived ? Date.parse(archived.lastAt) : 0,
        );
        return trainedAt || ((stored || live.latestSampleAt) && todayTraining.isSuccess ? 0 : null);
      })(),
      bucket:iotaDeviceDisplay(view.status,agent,agentEvidence.query.isError,now).bucket,
      diagnosis:diagnoseDevice({
        status:view.status,
        miner:view.miner,
        earnings:view.earnings,
        earningsUsable:view.earningsUsable,
        statusFetchedAt:view.statusFetchedAt,
        agent,
        now,
      }),
    };
  });
  const displayCounts = { contributing: 0, waiting: 0, attention: 0, pending: 0 };
  for (const view of displayViews) displayCounts[view.bucket]++;
  useEffect(() => {
    if (!auth.userId || agentEvidence.query.isError) return;
    const now = agentNow || Date.now();
    const agents = agentEvidence.query.data ?? [];
    for (const view of displayViews) {
      const device = agentEvidence.devices?.find((row) =>
        row.bindings.some(
          (binding) => binding.project === "iota" && binding.identifier === view.entry.hotkey,
        ),
      );
      const agent = agents.find((row) => row.deviceId === device?.id);
      if (!agent || !agentOnline(agent.lastSeen, now)) continue;
      const occurrence = `${auth.userId}:${agent.deviceId}`;
      trackActivationEvent("agent_connected", occurrence, { project: "iota" });
      const phase = agentDisplayPhase(
        agent,
        { status: view.status, fetchedAt: view.statusFetchedAt },
        now,
      );
      if (["training", "working", "uploading", "merging"].includes(phase))
        trackActivationEvent("agent_first_training", occurrence, { project: "iota" });
      if (
        (view.todayUsable && (view.earnings?.todayUnits ?? 0) > 0) ||
        (view.lifetimeUsable && (view.earnings?.totalEarnedUnits ?? 0) > 0)
      )
        trackActivationEvent("agent_first_reward", occurrence, { project: "iota" });
      if (agent.snapshot.idleBnt?.state === "mining")
        trackActivationEvent("idle_mining_enabled", occurrence, { project: "bnt" });
    }
  }, [
    agentEvidence.devices,
    agentEvidence.query.data,
    agentEvidence.query.isError,
    agentNow,
    auth.userId,
    displayViews,
  ]);
  useEffect(() => {
    if (!auth.userId || !idleMiningCheckout || billing.data?.plan !== "pro") return;
    trackActivationEvent("pro_activated", auth.userId, {
      reason: billing.data.status ?? "active",
    });
  }, [auth.userId, billing.data, idleMiningCheckout]);
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pairAfterAdd,setPairAfterAdd] = useState<string | null>(null);
  const pairTarget = agentEvidence.devices?.find(d=>d.bindings.some(b=>b.project==="iota" && b.identifier===pairAfterAdd));
  const [selected, setSelected] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [hotkey, setHotkey] = useState("");
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"added" | "rewards" | "issues">("added");
  const [layout, setLayout] = useState<"cards" | "list">("cards");
  const idleMiningPlan = auth.ready && (!auth.userId || billing.data || idleMiningCheckout)
    ? billing.data?.plan ?? "free"
    : undefined;
  useEffect(() => {
    if (!idleMiningPlan || !(miningRequested || idleMiningCheckout)) return;
    const panel = document.getElementById(IDLE_MINING_SOURCE);
    if (panel instanceof HTMLDetailsElement) panel.open = true;
    panel?.scrollIntoView({ block: "start" });
  }, [idleMiningPlan, miningRequested, idleMiningCheckout]);
  const idleMiningSettings = useQuery({
    ...idleBntSettingsQuery(auth.userId),
    enabled: !previewIdleMining && layout === "list" && idleMiningPlan === "pro" &&
      !!agentEvidence.query.data?.some((agent) => agent.snapshot.idleBnt),
  });
  const layoutInitialized = useRef(false);
  useEffect(() => {
    if (!watch.loaded || layoutInitialized.current) return;
    layoutInitialized.current = true;
    try {
      const saved = localStorage.getItem("iota-device-layout");
      setLayout(
        saved === "cards" || saved === "list" ? saved : watch.devices.length > 6 ? "list" : "cards",
      );
    } catch {
      /* Display preferences never block monitoring. */
    }
  }, [watch.loaded, watch.devices.length]);
  const [filter, setFilter] = useState<StatusBucket | "all">("all");
  const file = useRef<HTMLInputElement>(null);
  const active = displayViews.find((v) => v.entry.hotkey === selected);
  const activeDevice = active && agentEvidence.devices?.find((device) =>
    device.bindings.some((binding) => binding.project === "iota" && binding.identifier === active.entry.hotkey),
  );
  const activeAgent = activeDevice && agentEvidence.enabled
    ? agentEvidence.query.data?.find((agent) => agent.deviceId === activeDevice.id)
    : undefined;
  const visible = displayViews
    .filter(
      (view) =>
        (filter === "all" || view.bucket === filter) &&
        `${view.entry.label} ${view.entry.hotkey}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "rewards"
        ? (b.earnings?.todayUnits ?? -1) - (a.earnings?.todayUnits ?? -1)
        : sort === "issues"
          ? Number(b.bucket === "attention" || b.bucket === "pending") -
            Number(a.bucket === "attention" || a.bucket === "pending")
          : 0,
    );

  function openAdd() {
    if (!watch.loaded) return;
    if (atLimit) setMessage(watch.limitMessage);
    else {
      setHotkey("");
      setAdding(true);
    }
  }

  // Arriving from the home page input: prefill and open the add form once.
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !watch.loaded) return;
    const id = new URLSearchParams(window.location.search).get("add");
    prefilled.current = true;
    if (!id) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (watch.devices.some((device) => device.hotkey === id)) return;
    setHotkey(id);
    setAdding(true);
  }, [watch.loaded, watch.devices]);

  function openDevice(hotkey: string, tab: DetailTab = "overview") {
    setDetailTab(tab);
    setSelected(hotkey);
  }
  function exportList() {
    const url = URL.createObjectURL(new Blob([watch.exportJson()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "iota-devices.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <main className="dashboard">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">
            <Monitor size={22} />
          </span>
          <div>
            <h1>{monitorViewCopy(locale).iotaMonitor}</h1>
          </div>
        </div>
        <div className="actions">
          {watch.devices.length ? (
            <button
              onClick={() => void dash.refresh()}
              disabled={dash.manual.running || dash.manual.cooldownRemaining > 0}
            >
              <RefreshCw size={16} className={dash.manual.running ? "spin" : ""} />
              {dash.manual.running
                ? t("刷新中")
                : dash.manual.cooldownRemaining > 0
                  ? `${Math.ceil(dash.manual.cooldownRemaining / 1000)} s`
                  : t("立即刷新")}
            </button>
          ) : null}
          <button
            className="solid"
            disabled={!watch.loaded || importing}
            onClick={() =>
              atLimit ? window.location.assign("/" + locale + "/devices?upgrade=iota") : openAdd()
            }
          >
            <Plus size={17} />
            {atLimit ? fleetCopy(locale).viewPro : t("添加设备")}
          </button>
        </div>
      </header>
      {publicLookup && (
        <div className="iota-project-lookup">
          <IotaPublicLookupForm />
          <a className="text-link" href={projectHelpPath(locale, "iota")}>
            {onboardingCopy.idHelp[locale]} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      )}
      {previewIdleMining ?? (idleMiningPlan && (
        <IdleBntEntry
          key={auth.userId}
          plan={idleMiningPlan}
          userId={auth.userId}
          devices={agentEvidence.devices}
          agents={agentEvidence.query.data}
          agentsError={agentEvidence.query.isError}
          checkoutReturn={idleMiningCheckout}
          onRefreshMembership={() => {
            if (auth.userId) void billing.refetch();
            else void auth.signInWithGoogle();
          }}
        />
      ))}
      {watch.devices.length ? (
        <div className="page-title">
          <p>
            {watch.devices.length} {t("设备")}
          </p>
          <span className="refresh-label">
            {dash.statusLoading ? (
              t("正在获取设备数据…")
            ) : (
              <>
                {t("最近获取")} {formatAgo(dash.fetchedAt, dash.now, locale)}
              </>
            )}
          </span>
        </div>
      ) : null}
      {!dash.online && (
        <div className="notice warning" role="status">
          {localizeValue(
            en
              ? "You are offline. Keeping previous data; updates resume when you reconnect."
              : "当前网络已断开，保留上次数据；连接恢复后会自动更新。",
            locale,
          )}
        </div>
      )}
      {(watch.storageError || auth.error) && (
        <div role="alert" className="notice warning">
          {t(watch.storageError || auth.error || "")}
        </div>
      )}
      {message && (
        <div role="status" className="notice">
          {t(message)}
          <button
            aria-label={t("关闭提示")}
            onClick={() => {
              setMessage("");
              watch.clearSyncMessage();
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {(dash.errors.length > 0 || dash.manual.error || dash.usingCachedOnly) && (
        <div className="notice warning" role="status">
          {dash.manual.error
            ? t(dash.manual.error)
            : dash.errors[0]
              ? t(dash.errors[0])
              : t("正在连接，先显示浏览器保存的旧数据。")}
        </div>
      )}
      {watch.devices.length ? (
        <>
          <DailyRewardsSummary
            today={dash.todayTotal}
            lifetime={dash.lifetimeTotal}
            usdPerIota={dash.usdPerIota}
            now={dash.now}
            priceStale={dash.priceStale}
          />
          {dash.usdPerIota ? (
            <QuietDetails
              title={`${simpleCopy(locale).pricing}${dash.priceStale ? ` · ${t(dash.priceRefreshFailed ? "行情刷新失败" : "报价较早")}` : ""}`}
            >
              <p className="fx-note">
                1 IOTA ≈ {formatUsd(dash.usdPerIota)} · {t("美元按公开市场价格估算")} ·{" "}
                {dash.priceSource === "taostats-sn9" ? (
                  <a href="https://taostats.io/subnets/9" target="_blank" rel="noopener noreferrer">
                    Taostats · SN9 × TAO/USD
                  </a>
                ) : (
                  dash.priceSource
                )}{" "}
                {dash.priceQuotedAt !== null && (
                  <>
                    {" "}
                    · {t("报价")} {formatAgo(dash.priceQuotedAt, dash.now, locale)}
                  </>
                )}
                {" · "}
                {t("获取")} {formatAgo(dash.priceFetchedAt, dash.now, locale)}
                {dash.priceStale
                  ? ` · ${t(dash.priceRefreshFailed ? "行情刷新失败" : "报价较早")}`
                  : ""}
              </p>
            </QuietDetails>
          ) : (
            <p className="fx-note" role="status">
              {dash.priceLoading
                ? t("正在读取美元行情…")
                : t("美元行情暂不可用，收益仍按官方 IOTA 记账。")}
            </p>
          )}
        </>
      ) : null}
      <section>
        <div className="section-heading iota-device-heading">
          <div className="device-heading-status">
            <h2>
              {t("设备")}
              <span>{watch.devices.length}</span>
            </h2>
            <IotaRunLabels runs={dash.views.map(officialRun)} showEmpty={false} />
            <a className="agent-entry" href={`/${locale}/machines`}>
              {agentCopy.settings[locale]} ↗
            </a>
            {watch.devices.length > 0 && (
              <DataHealth
                compact
                now={dash.now}
                sources={[
                  {
                    label: "设备状态",
                    fetchedAt: dash.fetchedAt,
                    error: dash.statusError,
                    partial: dash.statusPartial,
                    loading: dash.fetching,
                  },
                  {
                    label: "收益记账",
                    fetchedAt: dash.earningsFetchedAt,
                    error: dash.views.some((view) => !view.earningsUsable) ? "partial" : null,
                    loading: dash.earningsFetching,
                    maxAgeMs: 15 * 60_000,
                  },
                ]}
                note={localizeValue(
                  en
                    ? "Official cache: status 1 min, rewards 5 min. Sample time is not a device heartbeat."
                    : "官方接口缓存：状态 1 分钟，收益 5 分钟。采样时间不代表设备心跳。",
                  locale,
                )}
              />
            )}
          </div>
          <div className="actions device-transfer-actions">
            <button disabled={!watch.loaded || importing} onClick={() => file.current?.click()}>
              {importing ? <LoaderCircle size={15} className="spin" /> : <Upload size={15} />}
              {importing ? t("导入中…") : t("导入")}
            </button>
            {watch.devices.length ? (
              <button onClick={exportList}>
                <Download size={15} />
                {t("导出备份")}
              </button>
            ) : null}
          </div>
        </div>
        <input
          hidden
          ref={file}
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const input = e.currentTarget;
            setImporting(true);
            try {
              const result = await watch.importJson(await f.text());
              setMessage(
                result.ok
                  ? localizeValue(
                      en
                        ? `Imported ${result.report?.added}; duplicates ${result.report?.duplicates}; invalid ${result.report?.invalid}.`
                        : `已导入 ${result.report?.added} 台，重复 ${result.report?.duplicates} 台，无效 ${result.report?.invalid} 条。`,
                      locale,
                    )
                  : result.error || t("导入失败"),
              );
            } catch {
              setMessage(t("文件读取失败"));
            } finally {
              input.value = "";
              setImporting(false);
            }
          }}
        />
        {!watch.loaded ? (
          <div className="empty" role="status" aria-busy="true">
            <LoaderCircle size={28} className="spin" />
            <p>{t("正在读取设备清单…")}</p>
          </div>
        ) : !watch.devices.length ? (
          <div className="empty">
            <Monitor size={36} />
            <h2>{t("添加第一台设备")}</h2>
            <p>{t("打开 IOTA 应用，复制 Miner 页面里的 Miner ID。")}</p>
            <button className="solid" disabled={importing} onClick={openAdd}>
              <Plus size={16} />
              {t("添加设备")}
            </button>
            <div className="empty-help-links">
              <a className="text-link" href={projectHelpPath(locale, "iota")}>
                {onboardingCopy.idHelp[locale]} <ArrowUpRight size={14} />
              </a>
              <a className="text-link" href={`/${locale}/devices`}>
                {onboardingCopy.devices[locale]} <ArrowUpRight size={14} />
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="device-mix" aria-hidden="true">
              {(Object.keys(BUCKET_LABEL) as StatusBucket[]).map((bucket) => (
                <i
                  key={bucket}
                  data-bucket={bucket}
                  style={{
                    width: `${displayViews.length ? (displayCounts[bucket] / displayViews.length) * 100 : 0}%`,
                  }}
                />
              ))}
            </div>
            <div
              className="device-filters"
              role="group"
              aria-label={localizeValue(en ? "Filter by device status" : "按设备状态筛选", locale)}
            >
              <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
                {t("全部")} <b>{dash.views.length}</b>
              </button>
              {(Object.keys(BUCKET_LABEL) as StatusBucket[]).map((bucket) => (
                <button
                  key={bucket}
                  data-bucket={bucket}
                  aria-pressed={filter === bucket}
                  onClick={() => setFilter(bucket)}
                >
                  {t(BUCKET_LABEL[bucket])} <b>{displayCounts[bucket]}</b>
                </button>
              ))}
            </div>
            {!visible.length && (
              <div className="filter-empty">
                <p>{t("这个状态下暂无设备。")}</p>
                <button
                  onClick={() => {
                    setFilter("all");
                    setSearch("");
                  }}
                >
                  {t("查看全部设备")}
                </button>
              </div>
            )}
            <div className="iota-device-tools">
              <input
                type="search"
                aria-label={iotaAddCopy.search[locale]}
                placeholder={iotaAddCopy.search[locale]}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                aria-label={iotaAddCopy.sort[locale]}
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
              >
                <option value="added">{iotaAddCopy.defaultSort[locale]}</option>
                <option value="rewards">{iotaAddCopy.rewardSort[locale]}</option>
                <option value="issues">{iotaAddCopy.issueSort[locale]}</option>
              </select>
              <div
                className="iota-layout-switch"
                role="group"
                aria-label={iotaAddCopy.layout[locale]}
              >
                {(["cards", "list"] as const).map((value) => (
                  <button
                    key={value}
                    aria-pressed={layout === value}
                    onClick={() => {
                      setLayout(value);
                      try {
                        localStorage.setItem("iota-device-layout", value);
                      } catch {
                        /* Optional preference. */
                      }
                    }}
                  >
                    {iotaAddCopy[value][locale]}
                  </button>
                ))}
              </div>
            </div>
            <ProjectAgentControls miners={visible.map(view=>view.entry.hotkey)} devices={agentEvidence.devices}
              agents={agentEvidence.query.data} userId={auth.userId} now={agentNow} error={agentEvidence.query.isError}/>
            <IotaProjectDeviceViews
              views={visible}
              layout={layout}
              usdPerIota={dash.usdPerIota}
              now={dash.now}
              onOpen={openDevice}
              onRemove={setRemoveTarget}
              idleMiningPlan={previewIdleMining ? undefined : idleMiningPlan}
              idleMiningSettings={idleMiningSettings.isError ? undefined : idleMiningSettings.data}
            />
          </>
        )}
      </section>
      {watch.loaded && <SyncGuidance />}
      {watch.loaded && watch.devices.length > 0 && (!auth.userId || billing.data) && (
        <ReportEntry plan={billing.data?.plan ?? "free"} />
      )}
      {dash.farm ? (
        <FarmLine farm={dash.farm} deviceCount={watch.devices.length} stale={dash.farmStale} />
      ) : null}
      {pairTarget && !adding && <AgentPairing key={pairTarget.id} deviceId={pairTarget.id} deviceLabel={pairTarget.name} autoOpen onDone={()=>setPairAfterAdd(null)} />}
      <Dialog
        open={adding}
        onOpenChange={(open) => {
          if (!saving) setAdding(open);
        }}
      >
        <DialogContent className="dash-dialog iota-add-dialog">
          <DialogTitle>{t("添加设备")}</DialogTitle>
          <DialogDescription>{iotaAddCopy.guide[locale]}</DialogDescription>
          <SyncGuidance compact informational />
          <IotaAddFlow
            limit={watch.limit}
            remaining={Math.max(0, watch.limit - watch.projectCount)}
            initialHotkey={hotkey}
            duplicateIds={watch.devices.map((device) => device.hotkey)}
            onCancel={() => setAdding(false)}
            onBusy={setSaving}
            onSave={async (input)=>{ const result=await watch.add(input); if(result.ok && auth.userId) setPairAfterAdd(input.hotkey); return result; }}
            onComplete={() => {
              setAdding(false);
              setHotkey("");
              setMessage(watch.cloud ? t("设备已绑定到你的账号。") : t("设备已保存到此浏览器。"));
            }}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!removeTarget}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
      >
        <DialogContent className="detail-dialog dash-dialog">
          <DialogTitle>{t("移除设备")}</DialogTitle>
          <DialogDescription>
            {watch.devices.find((d) => d.hotkey === removeTarget)?.label ?? ""}
          </DialogDescription>
          {watch.devices
            .filter((d) => d.hotkey === removeTarget)
            .map((entry) => (
              <DeviceActions
                key={entry.hotkey}
                onCancel={() => setRemoveTarget(null)}
                initialMode="remove"
                entry={entry}
                cloud={watch.cloud}
                onRename={watch.rename}
                onRemove={watch.remove}
                onRemoved={() => {
                  setRemoveTarget(null);
                  setMessage(t("设备已移除"));
                }}
              />
            ))}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!active}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="detail-dialog dash-dialog">
          {active && (
            <>
              <DialogTitle>{active.entry.label}</DialogTitle>
              <DialogDescription>{t(STATUS_META[active.status].label)}</DialogDescription>
              <DeviceDetail
                key={active.entry.hotkey}
                view={active}
                agent={activeAgent}
                officialTraining={officialTraining.data?.[active.entry.hotkey]}
                userId={auth.userId}
                usdPerIota={dash.usdPerIota}
                tab={detailTab}
                onTab={setDetailTab}
                now={dash.now}
              />
              <DeviceActions
                key={`actions-${active.entry.hotkey}`}
                entry={active.entry}
                cloud={watch.cloud}
                onRename={watch.rename}
                onRemove={watch.remove}
                onRemoved={() => {
                  setSelected(null);
                  setMessage(t("设备已移除"));
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
      {guideLinks ? (
        <ProjectAboutSection project="iota" guideLinks={guideLinks} />
      ) : (
        <Suspense fallback={null}><ProjectAbout project="iota" /></Suspense>
      )}
    </main>
  );
}
function DeviceDetail({
  view,
  agent,
  officialTraining,
  userId,
  usdPerIota,
  tab,
  onTab,
  now,
}: {
  view: DeviceView;
  agent: AgentInfo | undefined;
  officialTraining: IotaOfficialTrainingSummary | undefined;
  userId: string | null;
  usdPerIota: number | null;
  tab: DetailTab;
  onTab: (tab: DetailTab) => void;
  now: number;
}) {
  const { t, en, locale } = useLocale();
  const officialHistory = l(["官方训练记录", "官方訓練紀錄", "Official training records", "공식 학습 기록", "公式の学習記録"]);
  const tabs: Array<[DetailTab, string]> = [
    ["diagnose", t("排查")],
    ["overview", t("运行情况")],
    ["history", t("训练记录")],
    ["rewards", t("收益记录")],
  ];
  return (
    <>
      <IotaTodayTraining view={view} now={now} userId={userId} agent={agent} officialTraining={officialTraining} />
      <div className="detail-tabs">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={tab === key}
            data-alert={key === "diagnose" && view.diagnosis.tone === "warn" ? "yes" : undefined}
            onClick={() => onTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="detail-body">
        {tab === "diagnose" ? (
          <DiagnosisBlock diagnosis={view.diagnosis} />
        ) : tab === "overview" ? (
          <>
            <PresenceSignals miner={view.miner} />
            <DataHealth
              now={now}
              sources={[
                {
                  label: "设备状态",
                  fetchedAt: view.statusFetchedAt,
                  error: view.statusStale ? "stale" : null,
                  loading: false,
                },
                {
                  label: "收益记账",
                  fetchedAt: view.earnings?.fetchedAt ?? null,
                  error: view.earnings?.error ?? null,
                  loading: false,
                  maxAgeMs: 15 * 60_000,
                },
              ]}
            />
            <div className="detail-grid">
              <div>
                <span>{t("激活处理量")}</span>
                <b>{formatCount(view.miner?.activation_count, locale)}</b>
              </div>
              <div>
                <span>{t("吞吐量")}</span>
                <b>{formatIotaThroughput(view.miner?.throughput, locale)}</b>
              </div>
              <div>
                <span>{iotaAddCopy.today[locale]}</span>
                <MoneyPair
                  units={view.todayUsable ? view.earnings?.todayUnits : null}
                  usdPerIota={usdPerIota}
                />
              </div>
              <div>
                <span>{t("累计收益")}</span>
                <MoneyPair
                  units={view.lifetimeUsable ? view.earnings?.totalEarnedUnits : null}
                  usdPerIota={usdPerIota}
                />
              </div>
            </div>
            {view.miner && (
              <p>
                {t("训练任务")} · {view.miner.run_id}
                {view.miner.location_country
                  ? ` · ${view.miner.location_name || ""} ${view.miner.location_country}`
                  : ""}
              </p>
            )}
            <p>
              {t("统计采样：")}
              {formatSecondsTimestamp(view.miner?.timestamp, locale)}
            </p>
            <p>{t("依据官方最近一次采样，不是这台电脑的心跳。")}</p>
            <details>
              <summary>{t("技术信息")}</summary>
              <dl>
                <dt>Miner ID</dt>
                <dd>{view.entry.hotkey}</dd>
                <dt>{t("训练任务")}</dt>
                <dd>{view.miner?.run_id || t("尚未找到")}</dd>
                <dt>{t("负责的模型分区")}</dt>
                <dd>
                  {view.miner
                    ? localizeValue(
                        en
                          ? `Partition ${view.miner.layer + 1} (L${view.miner.layer})`
                          : `第 ${view.miner.layer + 1} 段（L${view.miner.layer}）`,
                        locale,
                      )
                    : "—"}
                </dd>
                <dt>Coldkey</dt>
                <dd>{view.miner?.coldkey || "—"}</dd>
              </dl>
            </details>
          </>
        ) : tab === "history" ? (
          agent && userId ? (
            <>
              <p>{timelineCopy.description[locale]}</p>
              <DeviceTimeline deviceId={agent.deviceId} userId={userId} hasIota preview={false} iotaOnly />
              <QuietDetails title={officialHistory[locale]}>
                <Suspense fallback={null}>
                  <DeviceHistory view={view} now={now} agentRun={agent.snapshot.appSelectedRun?.id} />
                </Suspense>
              </QuietDetails>
            </>
          ) : <Suspense fallback={null}><DeviceHistory view={view} now={now} /></Suspense>
        ) : (
          <>
            <DataHealth
              now={now}
              sources={[
                {
                  label: "累计记账",
                  fetchedAt: view.earnings?.totalsFetchedAt ?? null,
                  error: view.earnings?.totalsError ?? null,
                  loading: false,
                  maxAgeMs: 15 * 60_000,
                },
                {
                  label: "收益记录",
                  fetchedAt: view.earnings?.historyFetchedAt ?? null,
                  error: view.earnings?.historyError ?? null,
                  loading: false,
                  maxAgeMs: 15 * 60_000,
                },
              ]}
            />
            <div className="detail-grid reward-balances">
              <div>
                <span>{t("累计收益")}</span>
                <MoneyPair
                  units={view.lifetimeUsable ? view.earnings?.totalEarnedUnits : null}
                  usdPerIota={usdPerIota}
                />
              </div>
              <div>
                <span>{t("已支付")}</span>
                <MoneyPair units={view.earnings?.paidUnits} usdPerIota={usdPerIota} />
              </div>
              <div>
                <span>{t("待结算")}</span>
                <MoneyPair units={view.earnings?.pendingUnits} usdPerIota={usdPerIota} />
              </div>
              <div>
                <span>{t("冻结")}</span>
                <MoneyPair units={view.earnings?.frozenUnits} usdPerIota={usdPerIota} />
              </div>
            </div>
            <p>
              {t("最低支付金额")} ·{" "}
              {formatIota(view.earnings?.minimumPayoutUnits ?? null, 8, locale)} IOTA
            </p>
            <p>{iotaAddCopy.rewardBalancesNote[locale]}</p>
            {view.earnings?.error && <p role="alert">{t("收益刷新失败，以下可能为旧记录。")}</p>}
            {view.earnings?.recent.length ? (
              <table>
                <thead>
                  <tr>
                    <th>{t("记账时间")}</th>
                    <th>{t("金额")}</th>
                    <th>{t("状态")}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.earnings.recent.map((r, i) => (
                    <tr key={i}>
                      <td>{formatSecondsTimestamp(r.timestamp, locale)}</td>
                      <td>
                        <MoneyPair units={r.units} usdPerIota={usdPerIota} />
                      </td>
                      <td>
                        {{ pending: t("待结算"), settled: t("已结算"), frozen: t("冻结") }[
                          r.status
                        ] || r.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>
                {view.earnings?.historyFetchedAt && !view.earnings?.historyError
                  ? t("暂无收益记录。")
                  : localizeValue(
                      en ? "Reward records are not available yet." : "收益记录暂未获取。",
                      locale,
                    )}
              </p>
            )}
            {!!view.earnings?.recent.length && (
              <p>
                {localizeValue(
                  en
                    ? `Showing the latest ${view.earnings.recent.length} of ${view.earnings.historyCount} records. Times use Hong Kong (UTC+8).`
                    : `显示最近 ${view.earnings.recent.length} 条，共 ${view.earnings.historyCount} 条记录。时间按香港时间（UTC+8）显示。`,
                  locale,
                )}
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}

export function Dashboard({
  previewIdleMining,
  showPublicLookup = false,
  guideLinks,
}: {
  previewIdleMining?: React.ReactNode;
  showPublicLookup?: boolean;
  guideLinks?: readonly ProjectGuideLink[];
} = {}) {
  const lookup = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("lookup"),
  });
  const { locale } = useLocale();
  if (lookup !== null)
    return minerIdError(lookup) ? (
      <main className="dashboard">
        <p role="alert">{onboardingCopy.invalid[locale]}</p>
        <a className="text-link" href={`/${locale}`}>
          {onboardingCopy.lookup[locale]}
        </a>
      </main>
    ) : (
      <IotaLookup key={lookup} id={lookup} />
    );
  return (
    <SavedIotaDashboard previewIdleMining={previewIdleMining} showPublicLookup={showPublicLookup} guideLinks={guideLinks} />
  );
}
export function IotaLookup({ id, preview = false }: { id: string; preview?: boolean }) {
  const { locale, t } = useLocale();
  const entries = useMemo(() => [{ hotkey: id, label: shortId(id), addedAt: 0 }], [id]);
  const dash = useIotaDashboard(entries, !preview, { persistTelemetry: false });
  const view = dash.views[0];
  const noRecord = !dash.fetching && !dash.statusError && view?.status === "not_found";
  const noKnownEarnings = !view?.earnings?.totalEarnedUnits && !view?.earnings?.todayUnits;
  const publicUnits = (units: number | null | undefined) =>
    noRecord && noKnownEarnings && units === 0 ? null : units;
  const recorded = useRef<"found" | "not_found" | "failed" | null>(null);
  useEffect(() => {
    if (preview || dash.fetching) return;
    const outcome = dash.statusError ? "failed"
      : !view?.statusStale && view?.statusFetchedAt && (view.miner || noRecord)
        ? noRecord ? "not_found" : "found"
        : null;
    if (!outcome || recorded.current === outcome) return;
    recorded.current = outcome;
    if (outcome === "failed") trackFunnelEvent("query_failed", { project: "iota" });
    else trackFunnelEvent("query_completed", { project: "iota", outcome });
  }, [preview, dash.fetching, dash.statusError, view, noRecord]);
  return (
    <main className="dashboard public-lookup">
      <header className="topbar">
        <h1>{onboardingCopy.lookup[locale]}</h1>
      </header>
      {preview && <p className="lookup-note">{onboardingCopy.sampleNote[locale]}</p>}
      <article className="device">
        <h2>{shortId(id)}</h2>
        <code className="lookup-id">{id}</code>
        {view && (
          <>
            <p>
              {dash.fetching && !view.miner
                ? fleetCopy(locale).loading
                : t(STATUS_META[view.status].label)}
              {view.statusStale ? ` · ${t("状态为旧数据")}` : ""}
              {view.miner ? ` · ${formatIotaThroughput(view.miner.throughput, locale)}` : ""}
            </p>
            <IotaRunLabels runs={[officialRun(view)]} />
            <div className="device-earnings">
              <div>
                <span>{iotaAddCopy.today[locale]}</span>
                <MoneyPair
                  units={publicUnits(view.todayUsable ? view.earnings?.todayUnits : null)}
                  usdPerIota={dash.usdPerIota}
                />
              </div>
              <div>
                <span>{t("累计收益")}</span>
                <MoneyPair
                  units={publicUnits(view.lifetimeUsable ? view.earnings?.totalEarnedUnits : null)}
                  usdPerIota={dash.usdPerIota}
                />
              </div>
            </div>
            {view.earnings && !view.earningsUsable && <p>{t("收益为旧数据")}</p>}
            <p>
              {formatAgo(view.statusFetchedAt, dash.now, locale)}
              {dash.usdPerIota && dash.priceStale ? ` · ${fleetCopy(locale).quoteOlder}` : ""}
            </p>
          </>
        )}
        {dash.statusError && <p role="status">{fleetCopy(locale).refreshFailed}</p>}
        {noRecord && <p>{onboardingCopy.lookupNoRecord[locale]}</p>}
      </article>
      <IotaLookupQueue preview={preview} />
      <IotaLookupSave id={id} preview={preview} retry={!preview && (
        <button
          className="fleet-outline"
          disabled={dash.fetching || dash.manual.running || dash.manual.cooldownRemaining > 0}
          onClick={() => void dash.refresh()}
        >
          {fleetCopy(locale).refreshData}
        </button>
      )} />
    </main>
  );
}

const todayStatus = {
  seen: l(["今日已训练", "今日已訓練", "Trained today", "오늘 학습 확인", "今日の学習あり"]),
  unseen: l(["今日未见训练", "今日未見訓練", "No training seen today", "오늘 학습 기록 없음", "今日の学習記録なし"]),
  unknown: l(["今日训练待确认", "今日訓練待確認", "Today's training unknown", "오늘 학습 미확인", "今日の学習状況は不明"]),
};
function TodayTrainingLink({ at, locale, onClick }: {
  at: number | null | undefined;
  locale: SiteLocale;
  onClick: () => void;
}) {
  if (at === undefined) return null;
  const text = (at ? todayStatus.seen : at === 0 ? todayStatus.unseen : todayStatus.unknown)[locale];
  return (
    <button type="button" className="iota-today-status" data-seen={!!at} onClick={onClick}>
      <ChartNoAxesColumn size={13} aria-hidden="true" />
      <span>{text}</span>
    </button>
  );
}

export function IotaProjectDeviceViews({
  views, layout, usdPerIota, now, onOpen, onRemove, preview = false, previewAgents,
  idleMiningPlan, idleMiningSettings,
}: {
  views: Array<DeviceView & { todayTraining?: number | null }>;
  layout: "cards" | "list";
  usdPerIota: number | null;
  now: number;
  onOpen: (id: string, tab?: DetailTab) => void;
  onRemove: (id: string) => void;
  preview?: boolean;
  previewAgents?: Record<string, AgentInfo>;
  idleMiningPlan?: "free" | "pro" | undefined;
  idleMiningSettings?: IdleBntConfig | undefined;
}) {
 const {locale,t}=useLocale();
 return (layout === "list" ? (
              <div className="iota-table-scroll">
                <table className="iota-device-table">
                  <thead>
                    <tr>
                      {(["name", "state", "rate", "today"] as const).map((key) => (
                        <th key={key}>{iotaAddCopy[key][locale]}</th>
                      ))}
                      <th>
                        Agent
                        {idleMiningPlan === "free" && (
                          <a className="idle-bnt-list-link" href={`#${IDLE_MINING_SOURCE}`}>
                            {idleMiningCopy.listTitle[locale]} · Pro <ArrowUpRight size={12} aria-hidden="true" />
                          </a>
                        )}
                      </th>
                      <th>{iotaAddCopy.action[locale]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {views.map((view) => (
                      <tr key={view.entry.hotkey}>
                        <td>
                          <button onClick={() => onOpen(view.entry.hotkey)}>
                            {view.entry.label}
                          </button>
                          <code>{shortId(view.entry.hotkey)}</code>
                          <IotaDeviceRun preview={preview} previewAgent={previewAgents?.[view.entry.hotkey]} run={officialRun(view)} miner={view.entry.hotkey} />
                        </td>
                        <td>
                          <div className="iota-device-status-stack">
                            <IotaRosterStatus preview={preview} previewAgent={previewAgents?.[view.entry.hotkey]}
                              miner={view.entry.hotkey}
                              status={view.status}
                              onClick={() => onOpen(view.entry.hotkey, "diagnose")}
                            />
                            <TodayTrainingLink at={view.todayTraining} locale={locale} onClick={() => onOpen(view.entry.hotkey, "history")} />
                          </div>
                        </td>
                        <td>
                          {formatIotaThroughput(view.miner?.throughput, locale)}
                        </td>
                        <td>
                          <MoneyPair
                            units={view.todayUsable ? view.earnings?.todayUnits : null}
                            usdPerIota={usdPerIota}
                          />
                        </td>
                        <td>
                          <DeviceAgentSummary preview={preview} previewAgent={previewAgents?.[view.entry.hotkey]}
                            miner={view.entry.hotkey}
                            official={{
                              status: view.statusStale ? "refresh_interrupted" : view.status,
                              fetchedAt: view.statusFetchedAt,
                            }}
                            compact
                            afterStatus={idleMiningPlan === "pro" && idleMiningSettings
                              ? (agent, now) => <IdleBntListStatus agent={agent} now={now} settings={idleMiningSettings} />
                              : undefined}
                          />
                        </td>
                        <td>
                          <button onClick={() => onRemove(view.entry.hotkey)}>
                            {t("移除设备")}
                          </button>
                          <button
                            onClick={() =>
                              onOpen(
                                view.entry.hotkey,
                                view.status === "contributing" || view.status === "waiting"
                                  ? "overview"
                                  : "diagnose",
                              )
                            }
                          >
                            {iotaAddCopy["status"][locale]} <ArrowUpRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="devices">
                {views.map((view) => {
                  return (
                    <article className="device" key={view.entry.hotkey}>
                      <div className="device-top">
                        <span className="device-icon">
                          <Monitor size={22} />
                        </span>
                        <div className="iota-device-status-stack">
                          <IotaRosterStatus preview={preview} previewAgent={previewAgents?.[view.entry.hotkey]}
                            miner={view.entry.hotkey}
                            status={view.status}
                            onClick={() => onOpen(view.entry.hotkey, "diagnose")}
                          />
                          <TodayTrainingLink at={view.todayTraining} locale={locale} onClick={() => onOpen(view.entry.hotkey, "history")} />
                        </div>
                      </div>
                      <h3>
                        <button
                          className="device-name"
                          onClick={() => onOpen(view.entry.hotkey)}
                        >
                          {view.entry.label}
                        </button>
                      </h3>
                      <div className="iota-device-operation">
                        <p className="iota-device-rate">
                          {iotaAddCopy.rate[locale]}{" "}
                          <b>
                            {formatIotaThroughput(view.miner?.throughput, locale)}
                          </b>
                        </p>
                        <IotaDeviceRun preview={preview} previewAgent={previewAgents?.[view.entry.hotkey]}
                          run={officialRun(view)}
                          miner={view.entry.hotkey}
                          layout="row"
                        />
                      </div>
                      <div className="device-earnings">
                        <div>
                          <span>{iotaAddCopy.today[locale]}</span>
                          <MoneyPair
                            units={view.todayUsable ? view.earnings?.todayUnits : null}
                            usdPerIota={usdPerIota}
                          />
                        </div>
                        <div>
                          <span>{t("累计收益")}</span>
                          <MoneyPair
                            units={view.lifetimeUsable ? view.earnings?.totalEarnedUnits : null}
                            usdPerIota={usdPerIota}
                          />
                        </div>
                      </div>
                      <div className="device-foot">
                        <button onClick={() => onRemove(view.entry.hotkey)}>
                          {t("移除设备")}
                        </button>
                        <span>
                          {formatAgo(view.statusFetchedAt, now, locale)}
                          {view.statusStale ? ` · ${t("状态为旧数据")}` : ""}
                          {view.earnings && !view.earningsUsable ? ` · ${t("收益为旧数据")}` : ""}
                        </span>
                        <button
                          onClick={() =>
                            onOpen(
                              view.entry.hotkey,
                              view.status === "not_found" ? "diagnose" : "overview",
                            )
                          }
                        >
                          {t("查看详情")}
                          <ArrowUpRight size={16} />
                        </button>
                      </div>
                      <DeviceAgentSummary preview={preview} previewAgent={previewAgents?.[view.entry.hotkey]}
                        miner={view.entry.hotkey}
                        official={{
                          status: view.statusStale ? "refresh_interrupted" : view.status,
                          fetchedAt: view.statusFetchedAt,
                        }}
                      />
                    </article>
                  );
                })}
              </div>
            ));
}
