import { record, finite } from "./projects";
import type { PoolProject } from "./pool-projects";
export type PoolRateUnit = "PoI/s" | "N/s" | "MAC/s";
export type PoolWorker = {
  rateUnit?: PoolRateUnit;
  name: string;
  hashrate: number | null;
  online: boolean | null;
  lastSeen: number | null;
};
export type PoolAccount = {
  rateUnit?: PoolRateUnit;
  chainBalanceExact?: string;
  sourceUnavailable?: boolean;
  balance: number | null;
  paid: number | null;
  reward: number | null;
  period: "utcDay" | "rolling24h" | "unknown";
  pendingEstimate?: number | null;
  queued?: number | null;
  workers: PoolWorker[];
  workerCount: number;
  partial: boolean;
  hashrate: number | null;
  /** Wallet last-share time, when the source publishes one. */
  lastShare?: number | null;
  acceptedShares?: number | null;
  /** Window used for the wallet rate. */
  hashrateWindow?: "1hr" | "10min";
  payouts?: { at: number; amount: number }[];
};
const number = (v: unknown) =>
  typeof v === "string" && /^\d+(\.\d+)?$/.test(v) ? finite(Number(v)) : finite(v);

export function parsePeryn(input: unknown, address: string): PoolAccount {
  const {
    v,
    address: wallet,
    network,
    unit,
    workers: rows,
    balance: ledger,
    hashrate1h,
    hashrate24h,
    payouts,
  } = record(input);
  if (
    v !== 1 ||
    wallet !== address ||
    network !== "mainnet" ||
    unit !== "MAC/s" ||
    !Array.isArray(rows)
  )
    throw new Error("invalid-data");

  const { owedPrl, pendingPrl, paidPrl } = record(ledger);
  const balance = number(owedPrl);
  const pendingEstimate = number(pendingPrl);
  const paid = number(paidPrl);
  const hashrate = finite(hashrate1h);
  const workers = rows.map(record).map(({ name, hashrate1h, online, lastShare }): PoolWorker => {
    if (typeof name !== "string" || !name.trim()) throw new Error("invalid-data");
    const seen = typeof lastShare === "string" ? Date.parse(lastShare) : NaN;
    return {
      name: name.slice(0, 80),
      hashrate: finite(hashrate1h),
      rateUnit: "MAC/s",
      online: typeof online === "boolean" ? online : null,
      lastSeen: Number.isFinite(seen) ? seen : null,
    };
  });
  // Peryn returns an empty, zero-valued ledger even for addresses it has never seen.
  if (
    !workers.length &&
    hashrate === 0 &&
    hashrate24h === 0 &&
    balance === 0 &&
    pendingEstimate === 0 &&
    paid === 0 &&
    Array.isArray(payouts) &&
    !payouts.length
  )
    throw new Error("not-found");

  return {
    balance,
    pendingEstimate,
    paid,
    hashrate,
    workers,
    workerCount: workers.length,
    rateUnit: "MAC/s",
    hashrateWindow: "1hr",
    reward: null,
    period: "unknown",
    partial: [balance, pendingEstimate, paid, hashrate].some((value) => value === null),
  };
}
const timestamp = (v: unknown) => {
  const n = number(v);
  return n && n > 0 ? (n < 1e12 ? n * 1000 : n) : null;
};
export function quantusKryptexPayouts(input: unknown) {
  const rows = record(input)["results"];
  if (!Array.isArray(rows)) return undefined;
  return rows.flatMap((item) => {
    const row = record(item);
    const at = timestamp(row["date"]);
    const amount = number(row["amount"]);
    return row["status"] === "FINISHED" && at && amount !== null && amount > 0 ? [{ at, amount }] : [];
  }).slice(0, 10);
}
export function parseVerus(input: unknown, earnings: unknown, address: string, now = Date.now()): PoolAccount {
  const miner = record(input);
  if (miner["error"] === "not found") throw new Error("not-found");
  if (miner["address"] !== address || !Array.isArray(miner["workers"])) throw new Error("invalid-data");
  const workers = miner["workers"].map((row): PoolWorker => {
    if (typeof row !== "string") throw new Error("invalid-data");
    const [name, rate, , state] = row.split(":");
    if (!name || !state) throw new Error("invalid-data");
    return {
      name, hashrate: number(rate), lastSeen: null,
      online: state === "on" ? true : state === "off" ? false : null,
    };
  });
  // LuckPool only returns the most recent credits. A truncated day has no reliable total.
  const start = Math.floor(now / 86400000) * 86400000;
  let reward: number | null = null;
  if (Array.isArray(earnings)) {
    let sum = 0;
    for (const row of earnings) {
      if (typeof row !== "string") break;
      const [at, , value] = row.split(":");
      const amount = number(value);
      const timestamp = number(at);
      if (timestamp === null || amount === null) break;
      if (timestamp < start) {
        reward = sum;
        break;
      }
      sum += amount;
    }
  }
  const balance = number(miner["balance"]);
  const paid = number(miner["paid"]);
  return {
    balance, paid, pendingEstimate: number(miner["immature"]), reward, period: "utcDay",
    workers, workerCount: workers.length, hashrate: number(miner["hashrateSols"]),
    partial: reward === null || balance === null || paid === null,
  };
}

export function parseKryptex(
  balance: unknown,
  workers: unknown,
  rewards: unknown,
  payouts: unknown,
  now = Date.now(),
): PoolAccount {
  const b = record(balance),
    w = record(workers),
    p = record(payouts);
  if (number(b["total"]) === null || !Array.isArray(w["results"])) throw new Error("invalid-data");
  const rows = w["results"].map(record).map((r): PoolWorker => ({
    name: String(r["worker"] ?? "").slice(0, 80),
    hashrate: number(r["avg_hashrate_30m"] ?? r["hashrate"]),
    online: r["status"] === "online" ? true : r["status"] === "offline" ? false : null,
    lastSeen: timestamp(r["last_share"]),
  }));
  if (
    b["last_active"] === 0 &&
    rows.length === 0 &&
    number(b["total"]) === 0 &&
    number(p["paid"]) === 0 &&
    Array.isArray(rewards) &&
    rewards.length === 0
  )
    throw new Error("not-found");
  const day = Math.floor(now / 86400000) * 86400000;
  const point = Array.isArray(rewards)
    ? rewards.map(record).find((r) => timestamp(r["timestamp"] ?? r["date"]) === day)
    : undefined;
  return {
    balance: number(b["total"]),
    paid: number(p["paid"]),
    reward: point ? number(point["reward"]) : null,
    period: "utcDay",
    workers: rows,
    workerCount: number(w["count"]) ?? rows.length,
    partial:
      (number(w["count"]) ?? rows.length) > rows.length ||
      !Array.isArray(rewards) ||
      number(p["paid"]) === null,
    hashrate:
      rows.length && rows.every((r) => r.hashrate !== null)
        ? rows.reduce((n, r) => n + r.hashrate!, 0)
        : null,
  };
}
// Account.js getPaymentsMultiplier. ERG matches Ergo (1e-9). ZEPH matches RandomX (1e-12).
// ETC stays on its existing DH payment divisor. There is no 1e-8 fallback.
// Public ethw.2miners.com account.js: type "DH", getPaymentsMultiplier returns 1e-9.
// getRewardsMultiplier 1e-18 is the block-reward display, not balance, paid or 24hreward.
const TWO_MINERS_PAYMENT_DIVISOR: Partial<Record<PoolProject, number>> = {
  quantus: 1e12,
  etc: 1e9,
  rvn: 1e8,
  zec: 1e8,
  kas: 1e8,
  erg: 1e9,
  zeph: 1e12,
  ethw: 1e9,
};
export function twoMinersPaymentDivisor(project: PoolProject) {
  return TWO_MINERS_PAYMENT_DIVISOR[project] ?? null;
}
export function parseTwoMiners(project: PoolProject, input: unknown): PoolAccount {
  const a = record(input),
    s = record(a["stats"]);
  if (
    a["apiVersion"] !== 200 ||
    number(a["workersTotal"]) === null ||
    number(s["balance"]) === null ||
    !a["workers"] ||
    typeof a["workers"] !== "object" ||
    Array.isArray(a["workers"])
  )
    throw new Error("invalid-data");
  const divisor = twoMinersPaymentDivisor(project);
  if (!divisor) throw new Error("invalid-data");
  const amount = (v: unknown) => {
    const n = number(v);
    return n !== null && Number.isSafeInteger(n) ? n / divisor : null;
  };
  return {
    balance: amount(s["balance"]),
    paid: amount(s["paid"]),
    reward: amount(a["24hreward"]),
    period: "rolling24h",
    workerCount: number(a["workersTotal"])!,
    partial: false,
    hashrate: number(a["currentHashrate"]),
    ...(project === "quantus" && Array.isArray(a["payments"]) ? {
      payouts: a["payments"].flatMap((item) => {
        const row = record(item);
        const at = timestamp(row["timestamp"]);
        const paid = amount(row["amount"]);
        return at && paid !== null && paid > 0 ? [{ at, amount: paid }] : [];
      }).slice(0, 10),
    } : {}),
    workers: Object.entries(record(a["workers"])).map(([name, v]) => {
      const r = record(v);
      return {
        name: name.slice(0, 80),
        hashrate: number(r["hr"]),
        online: typeof r["offline"] === "boolean" ? !r["offline"] : null,
        lastSeen: timestamp(r["lastBeat"]),
      };
    }),
  };
}
/** LuckyPool MDS amounts are base units (coinUnits=1), not 1e8 or 1e9 decimals.
 * rewardStats is earned block allocation; payment transfers are a separate total.
 */
export function parseMidstate(input: unknown, address: string, now = Date.now()): PoolAccount {
  const r = record(input),
    s = record(r["stats"]);
  if (r["error"] === "Address not found" || r["error"] === "not found")
    throw new Error("not-found");
  if (s["wallet"] !== address || !Array.isArray(r["workers"]) || r["workers"].length > 5000)
    throw new Error("invalid-data");
  const atomic = (v: unknown) => {
    const n = number(v);
    return n !== null && Number.isSafeInteger(n) && n >= 0 ? n : null;
  };
  const rows = r["workers"].map(record).map((w): PoolWorker => {
    const last = timestamp(w["lastShare"]);
    const seen = last !== null && last <= now ? last : null;
    const hr = number(w["hashrate"]);
    return {
      name: typeof w["name"] === "string" ? w["name"].slice(0, 80) : "",
      hashrate: hr !== null && hr >= 0 ? hr : null,
      lastSeen: seen,
      online: seen === null ? null : now - seen <= 900000,
    };
  });
  const reward = Array.isArray(r["rewardStats"])
    ? record(r["rewardStats"].find((v) => record(v)["period"] === "24h"))
    : {};
  const start = timestamp(reward["startTime"]),
    end = timestamp(reward["endTime"]);
  const earned =
    start !== null && end !== null && end - start === 86400000 ? atomic(reward["amount"]) : null;
  const unlocked = atomic(s["unlocked"]),
    locked = atomic(s["locked"]);
  const balance = unlocked !== null && locked !== null ? atomic(unlocked + locked) : null;
  const paid = atomic(s["paid"]),
    rate = number(s["hashrate"]);
  return {
    balance,
    paid,
    reward: earned,
    period: "rolling24h",
    workers: rows,
    workerCount: rows.length,
    hashrate: rate !== null && rate >= 0 ? rate : null,
    partial: balance === null || paid === null || earned === null,
  };
}
const CK_SCALE: Record<string, number> = {
  "": 1,
  K: 1e3,
  M: 1e6,
  G: 1e9,
  T: 1e12,
  P: 1e15,
  E: 1e18,
};
/** CKPool prints a decimal and at most one SI letter, such as "954G" or "0". No letter means H/s. */
export function ckHashrate(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !/^(\d+(?:\.\d+)?)([KMGTPE])?$/.test(value))
    throw new Error("invalid-data");
  const match = /^(\d+(?:\.\d+)?)([KMGTPE])?$/.exec(value)!;
  const n = Number(match[1]) * CK_SCALE[match[2] ?? ""]!;
  if (!Number.isFinite(n) || n < 0 || n > 1e24) throw new Error("invalid-data");
  return n;
}
function ckTime(value: unknown): number | null {
  if (value == null || value === 0 || value === "0") return null;
  const seen = timestamp(value);
  if (seen == null) throw new Error("invalid-data");
  return seen;
}
/**
 * CKPool user JSON has no online flag. A last share older than 10 minutes is not live.
 * This is an activity heuristic, not a device heartbeat. Missing or future times stay unknown.
 */
export const CKPOOL_LAST_SHARE_FRESH_MS = 10 * 60 * 1000;
const CK_CLOCK_SKEW_MS = 2 * 60 * 1000;
function ckOnline(lastSeen: number | null, now: number): boolean | null {
  if (lastSeen == null) return null;
  if (lastSeen > now + CK_CLOCK_SKEW_MS) return null;
  return now - lastSeen <= CKPOOL_LAST_SHARE_FRESH_MS;
}
export function parseCkPool(input: unknown, address: string, now = Date.now()): PoolAccount {
  const row = record(input);
  if ("runtime" in row || "Users" in row || "Disconnected" in row) throw new Error("invalid-data");
  if (!Array.isArray(row["worker"])) {
    if (row["hashrate1hr"] == null && row["workers"] == null) throw new Error("not-found");
    throw new Error("invalid-data");
  }
  if (row["worker"].length > 5000) throw new Error("invalid-data");
  const reported = number(row["workers"]);
  if (reported !== null && (!Number.isSafeInteger(reported) || reported < 0))
    throw new Error("invalid-data");
  const workers = row["worker"].map((item) => {
    const worker = record(item);
    const raw = typeof worker["workername"] === "string" ? worker["workername"] : "";
    const prefix = `${address}.`;
    const name = (
      raw === address ? "" : raw.startsWith(prefix) ? raw.slice(prefix.length) : raw
    ).slice(0, 80);
    const lastSeen = ckTime(worker["lastshare"]);
    return {
      name,
      hashrate: ckHashrate(worker["hashrate1hr"]),
      lastSeen,
      online: ckOnline(lastSeen, now),
    };
  });
  const lastShare = ckTime(row["lastshare"]);
  return {
    balance: null,
    paid: null,
    reward: null,
    period: "unknown",
    workers,
    workerCount: Math.max(reported ?? 0, workers.length),
    partial: reported !== null && reported > workers.length,
    hashrate: ckHashrate(row["hashrate1hr"]),
    lastShare,
    hashrateWindow: "1hr",
  };
}
export function poolHashrate(project: PoolProject, n: number | null, rateUnit?: PoolRateUnit) {
  if (n === null) return "—";
  const i = n > 0 ? Math.min(6, Math.max(0, Math.floor(Math.log10(n) / 3))) : 0;
  return `${Number((n / 1000 ** i).toFixed(2))} ${["", "K", "M", "G", "T", "P", "E"][i]}${rateUnit ?? (project === "tsc" ? "PoI/s" : project === "mds" ? "nonces/s" : project === "zec" ? "S/s" : "H/s")}`;
}
