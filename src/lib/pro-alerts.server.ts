import { agentDisplayPhase, agentOnline, agentPhase, currentAgentReason } from "./device-agent";
import { discoverOfficialDevices } from "./iota-discovery.server";
import { computeStatus } from "./device-status";
import { publicPlatform } from "./platforms.server";
import { validBinding, bindingIdentity } from "./fleet";
import type { ReportBinding } from "./daily-report-collect.server";
import type { AlertAgent } from "./pro-alert-agents.server";
import type { AlertReason } from "./pro-alert-reasons";
import type { EntitlementHistory, EntitlementTotals } from "./iota-types";
export type AlertSignal = "healthy" | "bad" | "unknown";
export type AlertAgentContext = { available: boolean; agent: AlertAgent | null };

const reasonByAgentError: Partial<Record<NonNullable<AlertAgent["snapshot"]["reason"]>["code"], AlertReason>> =
  {
    registration_expired: "iota_registration_expired",
    registration_failed: "iota_registration_failed",
    reset_loop: "iota_reset_loop",
    api_dns: "iota_api_unreachable",
    api_unreachable: "iota_api_unreachable",
    worker_crashed: "iota_worker_crashed",
  };

function localAgentSignal(
  agent: AlertAgent,
  now: number,
  explain?: (reason: AlertReason) => void,
): AlertSignal | null {
  if (!agentOnline(agent.lastSeen, now)) {
    explain?.("iota_agent_offline");
    return "bad";
  }
  const reason = currentAgentReason(agent, now);
  const specific = reason ? reasonByAgentError[reason.code] : undefined;
  if (specific) {
    explain?.(specific);
    return "bad";
  }
  const phase = agentPhase(agent, now);
  if (phase === "stopped" || phase === "workerStopped") {
    explain?.("iota_worker_stopped");
    return "bad";
  }
  if (phase === "blocked") {
    explain?.("iota_training_blocked");
    return "bad";
  }
  if (phase === "queued") {
    if (stalledQueue(agent, now)) {
      explain?.("iota_queue_stalled");
      return "bad";
    }
    return "healthy";
  }
  return null;
}

export function stalledQueue(agent: AlertAgent, now = Date.now()) {
  const queues = (agent.history ?? [])
    .flatMap((point) => {
      const queue = point.snapshot.queue;
      if (!queue || queue.position <= 0) return [];
      const at = Date.parse(point.sampledAt);
      return Number.isFinite(at) && at >= now - 30 * 60_000 ? [{ at, position: queue.position }] : [];
    })
    .sort((a, b) => a.at - b.at);
  const latest = queues.at(-1);
  if (!latest || now - latest.at > 10 * 60_000) return false;
  const unchanged = queues.filter((row) => row.position === latest.position);
  return (
    unchanged.length >= 4 &&
    unchanged.at(-1)!.at - unchanged[0]!.at >= 20 * 60_000
  );
}

async function onlineWithoutRecentRewards(identifier: string, now = Date.now()) {
  const hongKongHour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Hong_Kong",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date(now)),
  );
  if (hongKongHour < 6) return false;
  try {
    const { fetchUpstream, TTL } = await import("./iota-upstream.server");
    const { buildDeviceEarnings } = await import("./earnings-data");
    const encoded = encodeURIComponent(identifier);
    const [totals, history] = await Promise.all([
      fetchUpstream<EntitlementTotals>(`/v1/entitlements/totals/hotkey/${encoded}`, TTL.rewards),
      fetchUpstream<EntitlementHistory>(`/v1/entitlements/history/hotkey/${encoded}`, TTL.rewards),
    ]);
    const earnings = buildDeviceEarnings(identifier, totals, history, now);
    if (
      earnings.totalEarnedUnits === null ||
      earnings.totalEarnedUnits <= 0 ||
      earnings.todayUnits !== 0
    )
      return false;
    const latest = earnings.recent[0];
    return !latest || now - latest.timestamp * 1000 >= 6 * 3600_000;
  } catch {
    return false;
  }
}

export async function collectAlertSignal(b: ReportBinding, explain?: (reason: AlertReason) => void, context?: AlertAgentContext): Promise<AlertSignal> {
  if (!validBinding(b.project, b.identifier)) return "unknown";
  try {
    if (b.project === "iota") {
      const now = Date.now();
      if (context && !context.available) return "unknown";
      const agent = context?.agent ?? null;
      if (agent) {
        const local = localAgentSignal(agent, now, explain);
        if (local) return local;
      }
      const roster = await discoverOfficialDevices([b.identifier], false, []);
      const d = roster.devices[0];
      if (!d || d.stale) return "unknown";
      const successfulFetchAt = d.fetchedAt ?? roster.fetchedAt;
      const status = computeStatus({
        miner: d.miner,
        fullCoverage: roster.fullCoverage,
        lastSuccessfulFetchAt: successfulFetchAt,
        now,
      });
      if (status === "not_found" || status === "idle") {
        if (context?.available) {
          if (!agent) {
            explain?.(status === "not_found" ? "iota_not_found" : "iota_idle");
            return "bad";
          }
          return "unknown";
        }
        explain?.(status === "not_found" ? "iota_not_found" : "iota_idle");
        return "bad";
      }
      const phase = agent
        ? agentDisplayPhase(
            agent,
            { status, fetchedAt: successfulFetchAt },
            now,
          )
        : null;
      if (
        ["contributing", "waiting"].includes(status) &&
        phase &&
        ["working", "training", "uploading", "merging"].includes(phase) &&
        (await onlineWithoutRecentRewards(b.identifier, now))
      ) {
        explain?.("iota_online_no_rewards");
        return "bad";
      }
      return ["contributing", "waiting"].includes(status) ? "healthy" : "unknown";
    }
    if (b.project === "akash" || b.project === "golem") {
      const r = await publicPlatform(b.project, b.identifier);
      const n = r.data;
      const now = Date.now();
      if (
        r.error ||
        r.stale ||
        !r.fetchedAt ||
        now - r.fetchedAt > 5 * 60000 ||
        r.fetchedAt > now + 60000 ||
        !n?.sourceUpdatedAt ||
        now - n.sourceUpdatedAt > 15 * 60000 ||
        n.sourceUpdatedAt > now + 60000
      )
        return "unknown";
      if (n.online === false) explain?.("provider_offline");
      return n.online === true ? "healthy" : n.online === false ? "bad" : "unknown";
    }
  } catch {
    /* A transport error is never evidence that a machine is offline. */
  }
  return "unknown";
}
export const alertResource = (b: ReportBinding) =>
  bindingIdentity({ ...b, worker: b.worker ?? "" });
