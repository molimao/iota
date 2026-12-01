import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  agentSnapshot,
  deviceTimelinePointSchema,
  type AgentInfo,
  type DeviceTimelinePoint,
} from "./device-agent";
import { watchDb } from "./watch-db";

export type AlertAgent = AgentInfo & { history: DeviceTimelinePoint[] };

/** Service-side lookup: always constrain by both task owner and device IDs.
 * null means lookup failed; an empty map means a successful lookup found no pairing. */
export async function readAlertAgents(client: SupabaseClient<Database>, user: string, devices: string[]) {
  const agents = new Map<string, AlertAgent>();
  if (!devices.length) return agents;
  try {
    const unique = [...new Set(devices)];
    const db = watchDb(client);
    const [result, history] = await Promise.all([
      db.from("watch_device_agents")
        .select("device_id,last_seen,snapshot")
        .eq("user_id", user).in("device_id", unique)
        .abortSignal(AbortSignal.timeout(5000)),
      db.from("watch_agent_history")
        .select("device_id,sampled_at,snapshot")
        .eq("user_id", user).in("device_id", unique)
        .gte("sampled_at", new Date(Date.now() - 30 * 60_000).toISOString())
        .order("sampled_at", { ascending: true })
        .limit(1000)
        .abortSignal(AbortSignal.timeout(5000)),
    ]);
    if (result.error || !result.data) return null;
    const historyByDevice = new Map<string, DeviceTimelinePoint[]>();
    if (!history.error && history.data) {
      for (const row of history.data) {
        const point = deviceTimelinePointSchema.safeParse({
          sampledAt: row.sampled_at,
          snapshot: row.snapshot,
        });
        if (!point.success) continue;
        const list = historyByDevice.get(row.device_id) ?? [];
        list.push(point.data);
        historyByDevice.set(row.device_id, list);
      }
    }
    for (const row of result.data) {
      const snapshot = agentSnapshot
        .pick({
          appRunning: true,
          workerRunning: true,
          queue: true,
          trainingState: true,
          reason: true,
        })
        .partial()
        .strip()
        .safeParse(row.snapshot);
      agents.set(row.device_id, {
        deviceId: row.device_id, lastSeen: row.last_seen,
        snapshot: snapshot.success ? {
          ...(snapshot.data.appRunning !== undefined ? {appRunning: snapshot.data.appRunning} : {}),
          ...(snapshot.data.workerRunning !== undefined ? {workerRunning: snapshot.data.workerRunning} : {}),
          ...(snapshot.data.queue !== undefined ? {queue: snapshot.data.queue} : {}),
          ...(snapshot.data.trainingState !== undefined ? {trainingState: snapshot.data.trainingState} : {}),
          ...(snapshot.data.reason !== undefined ? {reason: snapshot.data.reason} : {}),
        } : {},
        logsEnabled: false, recoveryEnabled: false, pending: null, latestCommand: null,
        history: historyByDevice.get(row.device_id) ?? [],
      });
    }
    return agents;
  } catch {
    return null;
  }
}
