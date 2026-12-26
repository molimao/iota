import { PROJECTS } from "@/lib/projects";
import type { FleetBinding, FleetDevice } from "@/lib/fleet";

export type ProjectReading = {
  poolWorkers?: {
    rateUnit?: import("@/lib/pool-monitor").PoolRateUnit | undefined;
    count: number;
    workers: import("@/lib/pool-monitor").PoolWorker[];
  };
  flyai?: import("@/lib/flyai").FlyaiWalletStats;
  acurastQuote?: import("@/lib/acurast-rewards").AcurastQuote;
  acurastBalances?: import("@/lib/acurast-rewards").AcurastBalance[];
  acurast?: import("@/lib/platforms").PlatformNode["acurast"];
  acurastRewards?: import("@/lib/acurast-rewards").AcurastRewards;
  officialRun?: import("@/lib/iota-run").OfficialRun | null;
  compute?: import("@/lib/compute-summary").ComputeReading;
  cumulativeReward?: number | null;
  cumulativeUsdValue?: number | null;
  rewardAmount?: number | null;
  rolling24hReward?: number | null;
  rolling24hUsdValue?: number | null;
  earningsWindow?: import("@/lib/earnings-board").EarningsWindow;
  officialTraining?: import("@/lib/device-agent").OfficialTrainingEvidence;
  health?: "loading" | "fresh" | "stale" | "unavailable";
  accountSummary?: {
    kind: "month" | "balance";
    amount: string;
    unit: string;
    poolBalance?: { queued: number | null; pending: number | null };
  };
  todaySameDay?: boolean;
  status:
    | "refreshFailed"
    | "staleData"
    | "loading"
    | "notReported"
    | "wallet"
    | "idle"
    | "notFound"
    | "online"
    | "offline"
    | "computing"
    | "participating"
    | "training"
    | "mining"
    | "waiting"
    | "unavailable";
  activity: string;
  today: string | null;
  todayUsd?: string;
  todayUsdValue?: number | null;
  todayUnits?: number | null;
  yesterdayUnits?: number | null;
  lifetimeUnits?: number | null;
  iotaUsdPerUnit?: number | null;
  priceStale?: boolean;
  todayUsable?: boolean;
  earningsPeriod?: "day" | "month";
  lifetime: string | null;
  unit: string;
  scope: "device" | "wallet";
  source: string;
  updated: string;
  note?: string | undefined;
  todayLabel?: string;
  totalLabel?: string;
};
// Illustrative UI data only. Never fed into the real telemetry cache or billing.
const machines = [
  ["studio", "Mac Studio", "Apple M4 Max · 128 GB", ["iota", "xid", "flyai"]],
  ["gpu", "GPU Workstation", "RTX 4090 · 24 GB", ["iota", "quantus"]],
  ["mini", "Mac mini", "Apple M4 Pro · 64 GB", ["xid"]],
  ["laptop", "MacBook Pro", "Apple M2 Max · 32 GB", ["iota"]],
  ["node", "Quantus Node", "Ryzen 9 7950X · 64 GB", ["quantus"]],
  ["browser", "Browser Compute", "Intel i7 · 32 GB", ["flyai"]],
] as const;

export function reviewDevices(): FleetDevice[] {
  return machines.map(([id, name, hardware, projects]) => ({
    id,
    name,
    hardware,
    createdAt: 1,
    bindings: projects.map((project) => ({
      id: `${id}-${project}`,
      project,
      identifier: `sample-${id}-${project}`,
      worker: project === "xid" ? name.toLowerCase().replaceAll(" ", "-") : "",
    })),
  }));
}
export function reviewReading(binding: FleetBinding): ProjectReading {
  if (
    !machines.some(
      ([id, , , projects]) =>
        `${id}-${binding.project}` === binding.id &&
        (projects as readonly string[]).includes(binding.project),
    )
  ) {
    return {
      status: "unavailable",
      activity: "—",
      today: null,
      lifetime: null,
      unit: "",
      scope: "device",
      source: "—",
      updated: "—",
    };
  }
  const idle = binding.id === "laptop-iota";
  switch (binding.project) {
    case "tsc":
      return {
        status: "unavailable",
        activity: "—",
        today: null,
        lifetime: null,
        unit: "TSC",
        scope: "wallet",
        source: "TensorCash Mainnet",
        updated: "—",
      };
    case "prl":
    case "xmr":
    case "etc":
    case "rvn":
    case "zec":
    case "kas":
    case "csd":
    case "bnt":
    case "mds":
    case "erg":
    case "zeph":
    case "btc":
    case "ethw":
    case "vrsc":
    case "xtm":
    case "neb":
      return {
        status: "unavailable",
        activity: "—",
        today: null,
        lifetime: null,
        unit: PROJECTS[binding.project].token,
        scope: "wallet",
        source: "—",
        updated: "—",
      };
    case "iota":
      return {
        officialRun: { id: idle ? "4.13.7.10-tah" : "4.13.7.11-tah", stale: false },
        status: idle ? "waiting" : "training",
        activity: idle ? "—" : "89,280 tokens/h",
        compute: {
          value: idle ? 0 : 24.8,
          unit: "tokens/s",
          scope: "device",
          fresh: true,
          fetchedAt: Date.now(),
        },
        today: idle ? "0.01825000" : "0.24161239",
        todayUsd: idle ? "0.14" : "1.80",
        todayUsdValue: idle ? 0.1363275 : 1.80484455,
        rewardAmount: idle ? 0.01825 : 0.24161239,
        earningsWindow: "yesterday",
        todayUnits: idle ? 1825000 : 24161239,
        yesterdayUnits: idle ? 5300000 : 35600000,
        iotaUsdPerUnit: 7.47,
        lifetime: "12.38251600",
        lifetimeUnits: 1238251600,
        unit: "IOTA",
        scope: "device",
        source: "Macrocosmos · IOTA",
        updated: "20:55:18 UTC+8",
      };
    case "xid":
      return {
        status: "wallet",
        activity: "2 Worker",
        accountSummary: { kind: "balance", amount: "28.16", unit: "XID" },
        today: null,
        lifetime: "28.16",
        unit: "XID",
        scope: "wallet",
        source: "Superknet · xCoin",
        updated: "20:55:10 UTC+8",
      };
    case "quantus":
      return {
        status: "unavailable",
        activity: "—",
        today: "0.31",
        lifetime: "18.92",
        unit: "QTC",
        scope: "wallet",
        source: "Quantus Explorer",
        updated: "20:55:04 UTC+8",
      };
    case "flyai":
      return {
        status: "wallet",
        activity: "624,000",
        today: "624000",
        lifetime: "0.06%",
        unit: "",
        scope: "wallet",
        source: "fly.ai",
        updated: "20:55:04 UTC+8",
        earningsPeriod: "month",
        accountSummary: { kind: "month", amount: "624,000", unit: "" },
      };
    case "akash":
    case "ionet":
    case "vast":
    case "golem":
    case "noid":
    case "acurast":
    case "nosana":
    case "gonka":
      return {
        status: "unavailable",
        activity: "—",
        today: null,
        lifetime: null,
        unit: PROJECTS[binding.project].token,
        scope: "wallet",
        source: PROJECTS[binding.project].name,
        updated: "—",
      };
  }
}
