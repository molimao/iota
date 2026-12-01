import { it, expect, vi, beforeEach, afterEach } from "vitest";
const state = vi.hoisted(() => ({
  roster: vi.fn(),
  platform: vi.fn(),
  fetchUpstream: vi.fn(),
  buildEarnings: vi.fn(),
}));
vi.mock("./iota-discovery.server", () => ({ discoverOfficialDevices: state.roster }));
vi.mock("./platforms.server", () => ({ publicPlatform: state.platform }));
vi.mock("./iota-upstream.server", () => ({
  fetchUpstream: state.fetchUpstream,
  TTL: { rewards: 60_000 },
}));
vi.mock("./earnings-data", () => ({ buildDeviceEarnings: state.buildEarnings }));
vi.mock("./fleet", () => ({
  validBinding: () => true,
  bindingIdentity: (b: { project: string; identifier: string }) => b.project + ":" + b.identifier,
}));
import { collectAlertSignal } from "./pro-alerts.server";
import type { AlertAgent } from "./pro-alert-agents.server";
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());

function agentAt(now: number, patch: Partial<AlertAgent> = {}): AlertAgent {
  return {
    deviceId: "owned",
    lastSeen: new Date(now).toISOString(),
    snapshot: { appRunning: true, workerRunning: true },
    logsEnabled: false,
    recoveryEnabled: false,
    pending: null,
    latestCommand: null,
    history: [],
    ...patch,
  };
}
it("never turns partial rosters, stale clocks, missing samples or API failures into device alerts", async () => {
  for (const input of [
    { devices: [], fullCoverage: false, fetchedAt: null },
    {
      devices: [{ miner: null, stale: true, fetchedAt: Date.now() }],
      fullCoverage: true,
      fetchedAt: Date.now(),
    },
    {
      devices: [{ miner: null, stale: false, fetchedAt: Date.now() - 6 * 60000 }],
      fullCoverage: true,
      fetchedAt: Date.now() - 6 * 60000,
    },
  ]) {
    state.roster.mockResolvedValue(input);
    expect(await collectAlertSignal({ project: "iota", identifier: "public" })).toBe("unknown");
  }
  state.roster.mockRejectedValue(new Error("timeout"));
  expect(await collectAlertSignal({ project: "iota", identifier: "public" })).toBe("unknown");
});
it("distinguishes IOTA non-participation from healthy waiting without claiming a machine heartbeat", async () => {
  const miner = { throughput: 0, is_active: true };
  state.roster.mockResolvedValue({
    devices: [{ miner, stale: false, fetchedAt: Date.now() }],
    fullCoverage: true,
    fetchedAt: Date.now(),
  });
  expect(await collectAlertSignal({ project: "iota", identifier: "public" })).toBe("healthy");
  state.roster.mockResolvedValue({
    devices: [{ miner: null, stale: false, fetchedAt: Date.now() }],
    fullCoverage: true,
    fetchedAt: Date.now(),
  });
  expect(await collectAlertSignal({ project: "iota", identifier: "public" })).toBe("bad");
});
it("only uses explicit fresh platform connectivity; account rewards cannot imply offline", async () => {
  state.platform.mockResolvedValue({
    error: null,
    stale: false,
    fetchedAt: Date.now(),
    data: { online: false, sourceUpdatedAt: Date.now() },
  });
  expect(await collectAlertSignal({ project: "akash", identifier: "public" })).toBe("bad");
  state.platform.mockResolvedValue({
    error: null,
    stale: false,
    fetchedAt: Date.now(),
    data: { online: false, sourceUpdatedAt: Date.now() - 16 * 60000 },
  });
  expect(await collectAlertSignal({ project: "golem", identifier: "public" })).toBe("unknown");
  expect(await collectAlertSignal({ project: "vast", identifier: "1" })).toBe("unknown");
  expect(await collectAlertSignal({ project: "xid", identifier: "wallet" })).toBe("unknown");
});

it("retains the specific fresh IOTA reason without changing alert eligibility", async () => {
  const explain = vi.fn();
  for (const [miner, reason] of [[null, "iota_not_found"], [{ throughput: 0, is_active: false }, "iota_idle"]] as const) {
    state.roster.mockResolvedValue({ devices: [{ miner, stale: false, fetchedAt: Date.now() }], fullCoverage: true, fetchedAt: Date.now() });
    expect(await collectAlertSignal({ project: "iota", identifier: "public" }, explain)).toBe("bad");
    expect(explain).toHaveBeenLastCalledWith(reason);
  }
});

it("does not alert on a fresh local queue just because the official roster is empty", async () => {
  const now = Date.now();
  const a = agentAt(now, {
    snapshot: {
      appRunning: true,
      workerRunning: true,
      queue: { position: 235, observedAt: new Date(now - 1000).toISOString() },
    },
  });
  const explain = vi.fn();
  state.roster.mockResolvedValue({devices:[{miner:null,stale:false,fetchedAt:now}],fullCoverage:true,fetchedAt:now});
  expect(await collectAlertSignal({project:"iota",identifier:"public"}, explain, {available:true,agent:a})).toBe("healthy");
  expect(explain).not.toHaveBeenCalled();
  expect(await collectAlertSignal({project:"iota",identifier:"public"}, explain, {
    available:true,
    agent:{...a,lastSeen:new Date(now-100000).toISOString()},
  })).toBe("bad");
  expect(explain).toHaveBeenLastCalledWith("iota_agent_offline");
  for (const agent of [
    {...a,snapshot:{...a.snapshot,queue:null}},
    {...a,snapshot:{...a.snapshot,queue:{position:235,observedAt:new Date(now-301000).toISOString()}}},
    {...a,snapshot:{...a.snapshot,queue:{position:235,observedAt:new Date(now+60000).toISOString()}}},
    {...a,snapshot:{}},
  ]) expect(await collectAlertSignal({project:"iota",identifier:"public"}, explain, {available:true,agent})).toBe("unknown");
  expect(await collectAlertSignal({project:"iota",identifier:"public"}, explain, {available:false,agent:null})).toBe("unknown");
  expect(await collectAlertSignal({project:"iota",identifier:"public"}, explain, {available:true,agent:null})).toBe("bad");
  expect(await collectAlertSignal({project:"iota",identifier:"public"}, explain, {available:true,agent:{...a,snapshot:{appRunning:true,workerRunning:false}}})).toBe("bad");
});

it("uses specific local evidence before a failed roster fetch", async () => {
  const now = Date.now();
  const explain = vi.fn();
  const agent = agentAt(now, {
    snapshot: {
      appRunning: true,
      workerRunning: true,
      reason: {
        code: "registration_failed",
        observedAt: new Date(now - 30_000).toISOString(),
      },
    },
  });
  state.roster.mockRejectedValue(new Error("timeout"));
  expect(
    await collectAlertSignal({ project: "iota", identifier: "public" }, explain, {
      available: true,
      agent,
    }),
  ).toBe("bad");
  expect(explain).toHaveBeenLastCalledWith("iota_registration_failed");
  expect(state.roster).not.toHaveBeenCalled();
});

it("distinguishes stopped and offline Agents from ordinary queuing", async () => {
  const now = Date.now();
  const explain = vi.fn();
  const stopped = agentAt(now, {
    snapshot: { appRunning: true, workerRunning: false },
  });
  expect(
    await collectAlertSignal({ project: "iota", identifier: "public" }, explain, {
      available: true,
      agent: stopped,
    }),
  ).toBe("bad");
  expect(explain).toHaveBeenLastCalledWith("iota_worker_stopped");

  const offline = agentAt(now, { lastSeen: new Date(now - 90_000).toISOString() });
  expect(
    await collectAlertSignal({ project: "iota", identifier: "public" }, explain, {
      available: true,
      agent: offline,
    }),
  ).toBe("bad");
  expect(explain).toHaveBeenLastCalledWith("iota_agent_offline");
});

it("raises a stale queue only after the rank stays unchanged for 20 minutes", async () => {
  const now = Date.now();
  const explain = vi.fn();
  const history = [-24, -20, -10, -1].map((minutes) => ({
    sampledAt: new Date(now + minutes * 60_000).toISOString(),
    snapshot: {
      appRunning: true,
      workerRunning: true,
      queue: { position: 235, observedAt: new Date(now + minutes * 60_000).toISOString() },
    },
  }));
  const agent = agentAt(now, {
    snapshot: {
      appRunning: true,
      workerRunning: true,
      queue: { position: 235, observedAt: new Date(now - 60_000).toISOString() },
    },
    history,
  });
  expect(
    await collectAlertSignal({ project: "iota", identifier: "public" }, explain, {
      available: true,
      agent,
    }),
  ).toBe("bad");
  expect(explain).toHaveBeenLastCalledWith("iota_queue_stalled");
});

it("alerts when an active official sample has no new reward for six hours", async () => {
  vi.useFakeTimers();
  const now = Date.parse("2026-12-01T04:00:00Z");
  vi.setSystemTime(now);
  const explain = vi.fn();
  const agent = agentAt(now, {
    snapshot: {
      appRunning: true,
      workerRunning: true,
      trainingState: {
        phase: "training",
        status: "forward",
        observedAt: new Date(now - 60_000).toISOString(),
      },
    },
  });
  state.roster.mockResolvedValue({
    devices: [
      {
        miner: { throughput: 1, is_active: true },
        stale: false,
        fetchedAt: now,
      },
    ],
    fullCoverage: true,
    fetchedAt: now,
  });
  state.fetchUpstream.mockResolvedValue({ data: null, stale: false, fetchedAt: now, error: null });
  state.buildEarnings.mockReturnValue({
    totalEarnedUnits: 100,
    todayUnits: 0,
    recent: [{ timestamp: (now - 7 * 3600_000) / 1000 }],
  });
  expect(
    await collectAlertSignal({ project: "iota", identifier: "public" }, explain, {
      available: true,
      agent,
    }),
  ).toBe("bad");
  expect(explain).toHaveBeenLastCalledWith("iota_online_no_rewards");
});

it("does not turn missing reward history into an online-without-rewards alert", async () => {
  vi.useFakeTimers();
  const now = Date.parse("2026-12-01T04:00:00Z");
  vi.setSystemTime(now);
  const explain = vi.fn();
  const agent = agentAt(now, {
    snapshot: {
      appRunning: true,
      workerRunning: true,
      trainingState: {
        phase: "training",
        status: "forward",
        observedAt: new Date(now - 60_000).toISOString(),
      },
    },
  });
  state.roster.mockResolvedValue({
    devices: [
      {
        miner: { throughput: 1, is_active: true },
        stale: false,
        fetchedAt: now,
      },
    ],
    fullCoverage: true,
    fetchedAt: now,
  });
  state.fetchUpstream.mockRejectedValue(new Error("unavailable"));
  expect(
    await collectAlertSignal({ project: "iota", identifier: "public" }, explain, {
      available: true,
      agent,
    }),
  ).toBe("healthy");
  expect(explain).not.toHaveBeenCalled();
});
