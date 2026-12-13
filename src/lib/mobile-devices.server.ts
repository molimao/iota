import { z } from "zod";
import { agentBatchSchema, batchItemState, type AgentBatch } from "./agent-batch";
import { agentReasonCopy } from "./agent-reason";
import {
  AGENT_RELEASE,
  agentAction,
  agentCanUpdate,
  agentOnline,
  agentPhase,
  agentSnapshot,
  agentUpdateAvailable,
  currentAgentReason,
  type AgentInfo,
  type AgentPhase,
  type AgentSnapshot,
} from "./device-agent";
import { fleetSnapshot } from "./fleet-policy";
import { record } from "./projects";

const uuid = z.string().uuid();
const jwt = z.string().regex(/^[\w-]+\.[\w-]+\.[\w-]+$/).max(50_000);
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
const fail = (status: number, error?: string) =>
  json(
    {
      error:
        error ??
        ({
          400: "invalid_request",
          401: "sign_in_required",
          403: "forbidden",
          404: "not_found",
          405: "method_not_allowed",
          409: "conflict",
        } as Record<number, string>)[status] ??
        "unavailable",
    },
    status,
  );

function authConfig() {
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("auth_not_configured");
  return { url, key };
}

async function rpc(name: string, token: string, payload: Record<string, unknown> = {}) {
  const { url, key } = authConfig();
  return fetch(new URL(`/rest/v1/rpc/${name}`, url), {
    method: "POST",
    body: JSON.stringify(payload),
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
  });
}

const partialSnapshot = agentSnapshot.partial().strip();
const rawAgentSchema = z.object({
  deviceId: uuid,
  lastSeen: z.string().nullable().default(null),
  snapshotAt: z.string().nullable().optional(),
  snapshot: z.unknown().default({}),
  logsEnabled: z.boolean().default(false),
  recoveryEnabled: z.boolean().default(false),
  pending: z
    .object({ id: uuid, action: z.string(), status: z.string() })
    .nullable()
    .default(null),
  latestCommand: z
    .object({ action: z.string(), status: z.string(), createdAt: z.string() })
    .nullable()
    .default(null),
});

function parseAgents(input: unknown): Map<string, AgentInfo> {
  const rows = z.array(rawAgentSchema).parse(input);
  const map = new Map<string, AgentInfo>();
  for (const row of rows) {
    const snap = partialSnapshot.safeParse(record(row.snapshot));
    const snapshot = snap.success
      ? (Object.fromEntries(
          Object.entries(snap.data).filter(([, value]) => value !== undefined),
        ) as Partial<AgentSnapshot>)
      : {};
    map.set(row.deviceId, {
      deviceId: row.deviceId,
      lastSeen: row.lastSeen,
      snapshotAt: row.snapshotAt ?? null,
      snapshot,
      logsEnabled: row.logsEnabled,
      recoveryEnabled: row.recoveryEnabled,
      pending: row.pending,
      latestCommand: row.latestCommand,
    });
  }
  return map;
}

const ATTENTION_PHASES = new Set<AgentPhase>(["offline", "stopped", "workerStopped", "blocked"]);

export function formatMobileAgent(
  agent: AgentInfo,
  hasIotaBinding: boolean,
  now = Date.now(),
) {
  const online = agentOnline(agent.lastSeen, now);
  const phase = agentPhase(agent, now);
  const s = agent.snapshot;
  const reason = currentAgentReason(agent, now);
  const queueAge = s.queue ? now - Date.parse(s.queue.observedAt) : Infinity;
  const queuePosition =
    online && s.queue && s.queue.position > 0 && queueAge >= 0 && queueAge <= 300_000
      ? s.queue.position
      : null;
  const stateAge = s.trainingState ? now - Date.parse(s.trainingState.observedAt) : Infinity;
  const freshState =
    online && s.trainingState && stateAge >= 0 && stateAge <= 300_000 ? s.trainingState : null;
  const monitorOnly = s.monitorOnly === true;
  const platform = s.platform ?? null;
  const macManaged = !monitorOnly && platform !== "linux" && platform !== "win32";
  const version = s.version ?? null;
  const updateAvailable = macManaged && agentUpdateAvailable(version ?? undefined, AGENT_RELEASE);
  const canUpdate = updateAvailable && agentCanUpdate(version ?? undefined);

  return {
    online,
    lastSeen: agent.lastSeen,
    snapshotAt: agent.snapshotAt ?? agent.lastSeen,
    phase,
    needsAttention: ATTENTION_PHASES.has(phase),
    reasonCode: reason?.code ?? null,
    reasonText: reason ? agentReasonCopy[reason.code].zh : null,
    appRunning: s.appRunning ?? null,
    workerRunning: s.workerRunning ?? null,
    queuePosition,
    trainingPhase: freshState?.phase ?? null,
    trainingStatus: freshState?.status ?? null,
    iotaTrainingToday: s.iotaTrainingToday ?? null,
    appCpu: s.appCpu ?? null,
    processMemoryMb: s.processMemoryMb ?? null,
    load: s.load ?? null,
    version,
    platform,
    monitorOnly,
    canControl: macManaged && hasIotaBinding,
    canUpdate,
    updateAvailable,
    latestVersion: AGENT_RELEASE,
    recovery: s.recovery ?? "idle",
    recoveryEnabled: agent.recoveryEnabled,
    pending: agent.pending,
    latestCommand: agent.latestCommand,
    gpus: (s.gpus ?? []).map((gpu) => ({
      index: gpu.index,
      name: gpu.name,
      utilization: gpu.utilization,
      memoryUsedMb: gpu.memoryUsedMb,
      memoryTotalMb: gpu.memoryTotalMb,
      temperature: gpu.temperature,
      powerWatts: gpu.powerWatts,
    })),
    idleBnt: s.idleBnt ? { state: s.idleBnt.state, hashrate: s.idleBnt.hashrate } : null,
    idleXds: s.idleXds ? { state: s.idleXds.state, hashrate: s.idleXds.hashrate } : null,
    miners: (s.miners ?? []).map((miner) => ({
      project: miner.project,
      software: miner.software,
      status: miner.status,
      hashrate:
        miner.hashrateCurrent ?? miner.hashrate60s ?? miner.hashrate10s ?? miner.hashrateSession ?? null,
      rateUnit: miner.rateUnit ?? "H/s",
      accepted: miner.accepted,
      rejected: miner.rejected,
    })),
  };
}

export function formatMobileBatches(batches: AgentBatch[], now = Date.now()) {
  return batches.map((batch) => ({
    id: batch.id,
    action: batch.action,
    createdAt: batch.createdAt,
    items: batch.items.map((item) => ({
      deviceId: item.deviceId,
      name: item.name,
      disposition: item.disposition,
      status: item.status,
      state: batchItemState(item, now, batch.action),
      finishedAt: item.finishedAt,
    })),
  }));
}

export function formatMobileFleet(
  fleetInput: unknown,
  agentsInput: unknown,
  batchesInput: unknown,
  now = Date.now(),
) {
  const fleet = fleetSnapshot(fleetInput);
  const agents = parseAgents(agentsInput);
  const batches = agentBatchSchema.parse(batchesInput);
  return {
    plan: fleet.plan,
    projectDeviceLimit: fleet.projectDeviceLimit,
    serverTime: now,
    devices: fleet.devices.map((device) => {
      const agent = agents.get(device.id);
      const hasIotaBinding = device.bindings.some((binding) => binding.project === "iota");
      return {
        id: device.id,
        name: device.name,
        hardware: device.hardware,
        bindings: device.bindings.map((binding) => ({
          id: binding.id,
          project: binding.project,
          identifier: binding.identifier,
          ...(binding.pool ? { pool: binding.pool } : {}),
          worker: binding.worker,
        })),
        agent: agent ? formatMobileAgent(agent, hasIotaBinding, now) : null,
      };
    }),
    batches: formatMobileBatches(batches, now),
  };
}

const batchInputSchema = z
  .object({
    id: uuid,
    deviceIds: z.array(uuid).min(1).max(50),
    action: agentAction,
  })
  .strict();

function mapBatchRpcError(message: string) {
  if (message.includes("pro_required")) return fail(403, "pro_required");
  if (message.includes("device_not_found")) return fail(404, "device_not_found");
  if (message.includes("batch_conflict")) return fail(409, "batch_conflict");
  if (
    message.includes("invalid_targets") ||
    message.includes("invalid_action") ||
    message.includes("invalid_target_version")
  ) {
    return fail(400, "invalid_request");
  }
  return fail(503);
}

export async function mobileDevices(request: Request, route: "devices" | "devices/batch") {
  const expectedMethod = route === "devices" ? "GET" : "POST";
  if (request.method !== expectedMethod) return fail(405);

  const token = jwt.safeParse(request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1]);
  if (!token.success) return fail(401);

  try {
    if (route === "devices") {
      const [fleetRes, agentsRes, batchesRes] = await Promise.all([
        rpc("watch_list_devices", token.data, {}),
        rpc("watch_agent_owner", token.data, { p_action: "list", p_payload: { watching: true } }),
        rpc("watch_agent_batch", token.data, { p_action: "list" }),
      ]);
      if (fleetRes.status === 401 || agentsRes.status === 401 || batchesRes.status === 401) {
        return fail(401);
      }
      if (!fleetRes.ok || !agentsRes.ok || !batchesRes.ok) return fail(503);
      const [fleetData, agentsData, batchesData] = await Promise.all([
        fleetRes.json(),
        agentsRes.json(),
        batchesRes.json(),
      ]);
      return json(formatMobileFleet(fleetData, agentsData, batchesData));
    }

    const raw = await request.text();
    if (raw.length > 95_000) return fail(400);
    const input = batchInputSchema.parse(JSON.parse(raw));
    const reply = await rpc("watch_agent_batch", token.data, {
      p_action: input.action,
      p_id: input.id,
      p_devices: input.deviceIds,
      ...(input.action === "update" ? { p_target_version: AGENT_RELEASE } : {}),
    });
    if (reply.status === 401) return fail(401);
    if (!reply.ok) {
      const err = record(await reply.json().catch(() => ({})));
      const msg = typeof err["message"] === "string" ? err["message"] : "";
      return mapBatchRpcError(msg);
    }
    const now = Date.now();
    const batches = agentBatchSchema.parse(await reply.json());
    return json({ serverTime: now, batches: formatMobileBatches(batches, now) });
  } catch (error) {
    return fail(error instanceof SyntaxError || error instanceof z.ZodError ? 400 : 503);
  }
}
