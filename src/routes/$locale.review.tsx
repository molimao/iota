import { Dashboard, IotaLookup } from "@/components/dashboard";
import { IdleBntEntry } from "@/components/idle-bnt";
import { reviewDevices } from "@/components/fleet-review-data";
import { IotaTodayTraining } from "@/components/iota-today-training";
import type { AgentInfo, DeviceTimelinePoint } from "@/lib/device-agent";
import { OverviewReview } from "@/components/overview-review";
import { ProjectRequest } from "@/components/project-request";
import { PlatformPage } from "@/components/platform-page";
import { isPlatform } from "@/lib/platforms";
import { createFileRoute, notFound, useRouterState } from "@tanstack/react-router";
import { isLocale } from "@/lib/site";
import { DeviceAgentPage } from "@/components/device-agent-page";
import { FleetReview } from "@/components/fleet-review";
import { BntReview } from "@/components/bnt-review";
import { DiscretePage } from "@/components/discrete-page";
import { discreteReviewData } from "@/components/discrete-review-data";
import { useAgentClock } from "@/hooks/use-agent-clock";
import { useLocale } from "@/components/site/locale";
import { fleetCopy } from "@/components/fleet-copy";

/** Local review only: the production build never exposes sample account data. */
export const Route = createFileRoute("/$locale/review")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  head: ({ params }) => ({
    meta: [
      {
        title:
          {
            zh: "设备与付费版设计预览",
            en: "Devices and membership preview",
            "zh-TW": "設備與會員設計預覽",
            ko: "기기 및 멤버십 미리보기",
            ja: "デバイスとメンバーシップのプレビュー",
          }[isLocale(params.locale) ? params.locale : "zh"] + " · IOTA Watch",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Review,
});

function Review() {
  const training = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("training") === "1",
  });
  const overview = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("overview") === "1",
  });
  const request = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("request") === "1",
  });
  const p = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("platform"),
  });
  const machines = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("machines") === "1",
  });
  const bnt = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("bnt") === "1",
  });
  const xds = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("xds") === "1",
  });
  const idleMining = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("idleMining"),
  });
  const lookup = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("lookup") === "1",
  });
  if (training) return <TodayTrainingReview />;
  if (lookup) return <IotaLookup preview id="5C9yEy27yLNG5BDMxVwS8RyGBneZB1ouShazFhGZVP8thK5z" />;
  if (xds) return <DiscreteReview />;
  if (bnt) return <BntReview />;
  if (overview) return <OverviewReview />;
  if (idleMining) return <IdleMiningReview scene={idleMining} />;
  if (machines) return <DeviceAgentPage preview />;
  if (request) return <ProjectRequest preview defaultOpen />;
  return isPlatform(p) ? <PlatformPage key={p} project={p} demo /> : <FleetReview />;
}

function TodayTrainingReview() {
  const start = Date.parse("2026-12-04T00:00:00+08:00");
  const now = start + 11 * 3_600_000;
  const points = Array.from({ length: 108 }, (_, i): DeviceTimelinePoint => {
    const sampledAt = new Date(start + (i + 24) * 300_000).toISOString();
    const training = (i >= 24 && i < 48) || (i >= 66 && i < 84);
    return {
      sampledAt,
      snapshot: {
        appRunning: true,
        workerRunning: true,
        trainingState: training ? { phase: "training", status: "forward", observedAt: sampledAt } : null,
      },
    };
  });
  const view = { miner: null, status: "not_found" as const };
  return (
    <main className="fleet-workspace" style={{ maxWidth: 760 }}>
      <ReviewLabel />
      <h1>IOTA · 今日训练数据</h1>
      <h2>Mac Studio</h2>
      <IotaTodayTraining view={view} now={now} userId={null} agent={undefined} previewPoints={points} />
      <h2>Mac mini</h2>
      <IotaTodayTraining view={view} now={now} userId={null} agent={undefined} previewPoints={points.map((p) =>
        ({ ...p, snapshot: { ...p.snapshot, trainingState: null } })
      )} />
      <h2>未安装 Agent · 官方已采到训练</h2>
      <IotaTodayTraining view={view} now={now} userId={null} agent={undefined} officialTraining={{
        firstAt: new Date(start + 8 * 3_600_000).toISOString(),
        lastAt: new Date(start + 9 * 3_600_000 + 36 * 60_000).toISOString(),
      }} />
      <h2>未安装 Agent · 尚未采到</h2>
      <IotaTodayTraining view={view} now={now} userId={null} agent={undefined} />
    </main>
  );
}

function DiscreteReview() {
  const now = useAgentClock();
  const { locale } = useLocale();
  return (
    <>
      <p className="overview-preview-label">{fleetCopy(locale).preview}</p>
      <DiscretePage preview={discreteReviewData(now)} />
    </>
  );
}

function ReviewLabel() {
  const { locale } = useLocale();
  return <p className="overview-preview-label">{fleetCopy(locale).preview}</p>;
}

function IdleMiningReview({ scene }: { scene: string }) {
  const now = useAgentClock();
  const devices = reviewDevices()
    .filter((d) => d.hardware.startsWith("Apple") && d.bindings.some((b) => b.project === "iota"))
    .map((d, index) => ({ ...d, id: `00000000-0000-4000-8000-00000000000${index + 1}` }));
  const agents: AgentInfo[] = devices.map((d, index) => ({
    deviceId: d.id,
    lastSeen: new Date(now).toISOString(),
    snapshot: {
      appRunning: true,
      workerRunning: true,
      idleXds: index === 0 ? { state: "off", hashrate: null } : { state: "setup", hashrate: null },
      idleBnt: scene==="recovery" ? (index===0 ? {state:"mining",hashrate:2.82,recovery:"restored"} : {state:"starting",hashrate:null,recovery:"checking"}) : {
        state: scene === "setup" ? "install_needed" : index === 0 ? "mining" : "off",
        hashrate: scene !== "setup" && index === 0 ? 2.82 : null,
      },
    },
    recoveryEnabled: false,
    logsEnabled: false,
    pending: null,
    latestCommand: null,
  }));
  return (
    <>
      <ReviewLabel />
      <Dashboard
        previewIdleMining={
          <IdleBntEntry
            plan={scene === "free" ? "free" : "pro"}
            initialProject={scene === "xds" ? "xds" : "bnt"}
            userId={null}
            devices={devices}
            agents={agents}
            preview={{
              address:
                "2BZVmXsZqZJNdRouv8wipYe9pxYhCK1mx8kyz8Hauz58ueCLxEvaCkdmu8pWnHZiXa3ASPGnT9VsUcqJKx5az3Yq5HDNe",
              recoverHashrate: scene==="recovery",
              devices: scene==="recovery" ? devices.map(d=>({deviceId:d.id,threads:2})) : scene === "setup" ? [] : [{ deviceId: devices[0]!.id, threads: 2 }],
            }}
          />
        }
      />
    </>
  );
}
