import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { AgentInfo } from "@/lib/device-agent";
import type { FleetDevice } from "@/lib/fleet";
import { OverviewAttention } from "./overview-attention";

const { now } = vi.hoisted(() => ({ now: Date.UTC(2026, 11, 4, 8) }));
vi.mock("@/hooks/use-agent-clock", () => ({ useAgentClock: () => now }));

function device(id: string): FleetDevice {
  return { id, name: id, hardware: "Mac", createdAt: 1,
    bindings: [{ id: `${id}-iota`, project: "iota", identifier: "test", worker: "" }],
  };
}
function agent(deviceId: string, snapshot: AgentInfo["snapshot"], age = 5_000): AgentInfo {
  return { deviceId, snapshot, lastSeen: new Date(now - age).toISOString(),
    logsEnabled: false, recoveryEnabled: false, pending: null, latestCommand: null };
}

it("links problem devices to their own timeline and skips normal queueing", () => {
  const devices = ["offline-mac", "failed-install", "queued-mac"].map(device);
  const html = renderToStaticMarkup(<OverviewAttention locale="en" devices={devices} agents={[
    agent("offline-mac", { idleBnt: { state: "mining", hashrate: 8 } }, 180_000),
    agent("failed-install", { idleBnt: { state: "install_error", hashrate: null }, idleXds: { state: "mining", hashrate: 3 } }),
    agent("queued-mac", { appRunning: true, workerRunning: true, queue: { position: 20, observedAt: new Date(now - 5000).toISOString() } }),
  ]} unavailable={false} preview={false} />);
  expect(html).toContain("/en/devices?timeline=offline-mac");
  expect(html).toContain("/en/devices?timeline=failed-install");
  expect(html).toContain("BNT miner installation failed");
  expect(html).toContain("XDS 3 H/s");
  expect(html).not.toContain("BNT 8 H/s");
  expect(html).not.toContain("queued-mac");
});

it("does not show cached failures or an all-clear when the latest status request failed", () => {
  const html = renderToStaticMarkup(<OverviewAttention locale="en" devices={[device("offline-mac")]}
    agents={[agent("offline-mac", {}, 180_000)]} unavailable={true} preview={false} />);
  expect(html).toContain("Device status is unavailable");
  expect(html).not.toContain("offline-mac");
  expect(html).not.toContain("No issues detected");
});
