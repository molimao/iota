import { afterEach, expect, it, vi } from "vitest";
import { AGENT_RELEASE } from "./device-agent";
import { formatMobileAgent, formatMobileFleet, mobileDevices } from "./mobile-devices.server";

const token = `e30.${Buffer.from(JSON.stringify({ sub: "user-1" })).toString("base64url")}.sig`;
const deviceA = "11111111-1111-4111-8111-111111111111";
const deviceB = "22222222-2222-4222-8222-222222222222";
const batchId = "33333333-3333-4333-8333-333333333333";
const minerA = "5Et9PJCGbvKMYufpvgVs5EM13b5gBPhNwNaXCF9XXdL6oLE8";
const bntAddress = "SEiNEceuDyfEY3GKDQAYVuK6382K2Ln2gQSv83ySAFkKhraBxhHnTf2P6PsF8CXtreqywg4T1qwBAjQo3L2VYDYWtsbb9";

const req = (route: "devices" | "devices/batch", body?: unknown, auth?: string) =>
  new Request(`http://localhost/api/mobile/v1/${route}`, {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? null : JSON.stringify(body),
    headers: auth ? { authorization: auth } : {},
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("rejects wrong methods and unauthenticated requests", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect((await mobileDevices(req("devices", {}), "devices")).status).toBe(405);
  expect((await mobileDevices(req("devices/batch"), "devices/batch")).status).toBe(405);
  expect((await mobileDevices(req("devices"), "devices")).status).toBe(401);
  expect((await mobileDevices(req("devices/batch", { id: batchId, deviceIds: [deviceA], action: "restart" }), "devices/batch")).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

it("formats device fleet with distinct agent phases, fresh reasons, and strips raw logs", () => {
  const now = Date.parse("2026-12-10T06:00:00.000Z");
  const recent = new Date(now - 10_000).toISOString();
  const stale = new Date(now - 600_000).toISOString();

  const fleet = formatMobileFleet(
    {
      plan: "free",
      projectDeviceLimit: 5,
      quotaScope: "per_project",
      devices: [
        {
          id: deviceA,
          name: "Mac Studio A",
          hardware: "M2 Ultra",
          createdAt: now - 86_400_000,
          bindings: [{ id: "b1", project: "iota", identifier: minerA, worker: "" }],
        },
        {
          id: deviceB,
          name: "Linux Rig B",
          hardware: "RTX 4090",
          createdAt: now - 86_400_000,
          bindings: [{ id: "b2", project: "bnt", identifier: bntAddress, pool: "bntpool", worker: "rig-b" }],
        },
      ],
    },
    [
      {
        deviceId: deviceA,
        lastSeen: recent,
        snapshotAt: recent,
        snapshot: {
          appRunning: true,
          workerRunning: true,
          appCpu: 185,
          processMemoryMb: 4200,
          load: 3.4,
          version: "1.0.20",
          platform: "darwin",
          recovery: "idle",
          reason: { code: "worker_crashed", observedAt: recent },
          queue: { position: 12, observedAt: stale },
          logs: "SENSITIVE RAW LOG SHOULD NOT BE RETURNED",
        },
        logsEnabled: true,
        recoveryEnabled: true,
        pending: null,
        latestCommand: { action: "restart", status: "done", createdAt: stale },
      },
      {
        deviceId: deviceB,
        lastSeen: recent,
        snapshot: {
          appRunning: true,
          workerRunning: true,
          appCpu: 120,
          processMemoryMb: 8192,
          load: 2.1,
          version: "1.0.16",
          platform: "linux",
          recovery: "idle",
          trainingState: { phase: "training", status: "forward", observedAt: recent },
          gpus: [
            {
              index: 0,
              name: "NVIDIA RTX 4090",
              utilization: 98,
              memoryUsedMb: 18000,
              memoryTotalMb: 24576,
              temperature: 67,
              powerWatts: 340,
              observedAt: recent,
            },
          ],
        },
        logsEnabled: false,
        recoveryEnabled: false,
        pending: null,
        latestCommand: null,
      },
    ],
    [
      {
        id: batchId,
        action: "restart",
        createdAt: recent,
        items: [
          {
            deviceId: deviceA,
            name: "Mac Studio A",
            disposition: "queued",
            commandId: "44444444-4444-4444-8444-444444444444",
            status: "done",
            finishedAt: new Date(now - 20_000).toISOString(),
            lastSeen: recent,
            snapshot: { appRunning: true, workerRunning: true },
          },
        ],
      },
    ],
    now,
  );

  expect(fleet.plan).toBe("free");
  expect(fleet.devices).toHaveLength(2);

  const mac = fleet.devices[0]!;
  expect(mac.agent?.online).toBe(true);
  expect(mac.agent?.phase).toBe("blocked");
  expect(mac.agent?.needsAttention).toBe(true);
  expect(mac.agent?.reasonCode).toBe("worker_crashed");
  expect(mac.agent?.reasonText).toBe("训练进程崩溃");
  expect(mac.agent?.queuePosition).toBeNull();
  expect(mac.agent?.canControl).toBe(true);
  expect(mac.agent?.canUpdate).toBe(true);
  expect(mac.agent?.updateAvailable).toBe(true);
  expect("logs" in (mac.agent ?? {})).toBe(false);

  const linux = fleet.devices[1]!;
  expect(linux.agent?.phase).toBe("working");
  expect(linux.agent?.needsAttention).toBe(false);
  expect(linux.agent?.canControl).toBe(false);
  expect(linux.agent?.gpus).toHaveLength(1);
  expect(linux.agent?.gpus[0]?.utilization).toBe(98);

  expect(fleet.batches[0]?.items[0]?.state).toBe("running");
});

it("marks offline and stopped agents as needing attention", () => {
  const now = Date.parse("2026-12-10T06:00:00.000Z");
  const offline = formatMobileAgent(
    {
      deviceId: deviceA,
      lastSeen: new Date(now - 120_000).toISOString(),
      snapshot: { appRunning: true, workerRunning: true },
      logsEnabled: false,
      recoveryEnabled: false,
      pending: null,
      latestCommand: null,
    },
    true,
    now,
  );
  expect(offline.online).toBe(false);
  expect(offline.phase).toBe("offline");
  expect(offline.needsAttention).toBe(true);
});

it("fetches devices, agents with watching=true, and batches using the user JWT", async () => {
  vi.stubEnv("SUPABASE_URL", "https://db.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "anon-key");
  const calls: { path: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL | string, init?: RequestInit) => {
      const parsed = new URL(String(url));
      expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${token}`);
      calls.push({ path: parsed.pathname, body: JSON.parse(String(init?.body ?? "{}")) });
      if (parsed.pathname === "/rest/v1/rpc/watch_list_devices") {
        return Response.json({ plan: "pro", projectDeviceLimit: 50, quotaScope: "per_project", devices: [] });
      }
      return Response.json([]);
    }),
  );

  const response = await mobileDevices(req("devices", undefined, `Bearer ${token}`), "devices");
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(calls).toContainEqual({
    path: "/rest/v1/rpc/watch_agent_owner",
    body: { p_action: "list", p_payload: { watching: true } },
  });
  expect(await response.json()).toMatchObject({ plan: "pro", devices: [], batches: [] });
});

it("submits single and batch actions and maps pro_required to 403", async () => {
  vi.stubEnv("SUPABASE_URL", "https://db.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "anon-key");

  let nextReply: () => Response = () =>
    Response.json({ message: "pro_required" }, { status: 400 });
  const receivedBodies: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: URL | string, init?: RequestInit) => {
      receivedBodies.push(JSON.parse(String(init?.body ?? "{}")));
      return nextReply();
    }),
  );

  const forbidden = await mobileDevices(
    req("devices/batch", { id: batchId, deviceIds: [deviceA, deviceB], action: "restart" }, `Bearer ${token}`),
    "devices/batch",
  );
  expect(forbidden.status).toBe(403);
  expect(await forbidden.json()).toEqual({ error: "pro_required" });

  nextReply = () =>
    Response.json([
      {
        id: batchId,
        action: "update",
        createdAt: new Date().toISOString(),
        items: [
          {
            deviceId: deviceA,
            name: "Mac Studio A",
            disposition: "queued",
            commandId: "44444444-4444-4444-8444-444444444444",
            status: "queued",
            finishedAt: null,
            lastSeen: new Date().toISOString(),
            snapshot: { appRunning: true, workerRunning: true },
          },
        ],
      },
    ]);

  const ok = await mobileDevices(
    req("devices/batch", { id: batchId, deviceIds: [deviceA], action: "update" }, `Bearer ${token}`),
    "devices/batch",
  );
  expect(ok.status).toBe(200);
  expect(receivedBodies[1]).toEqual({
    p_action: "update",
    p_id: batchId,
    p_devices: [deviceA],
    p_target_version: AGENT_RELEASE,
  });
  const body = await ok.json();
  expect(body.batches[0].items[0].state).toBe("queued");
});

it("rejects malformed batch payloads before calling PostgREST", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const bad = await mobileDevices(
    req("devices/batch", { id: "not-uuid", deviceIds: [], action: "shell" }, `Bearer ${token}`),
    "devices/batch",
  );
  expect(bad.status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
