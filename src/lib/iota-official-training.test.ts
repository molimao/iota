import { expect, it, vi } from "vitest";
import { collectOfficialIotaTraining, iotaOfficialTrainingCron } from "./iota-official-training.server";
import type { MinerRecord, RunInfo } from "./iota-types";
import type { UpstreamResult } from "./iota-upstream.server";

const midnight = Date.parse("2026-12-04T16:00:00Z");
const now = midnight + 3_600_000;
const miner = (hotkey: string, throughput: number, at: number): MinerRecord => ({
  hotkey, throughput, timestamp: at / 1000, is_active: true,
  layer: 0, coldkey: "", activation_count: 0, registration_time: 0, run_id: "",
});
const run = (run_id: string, state = "active"): RunInfo => ({ run_id, state, name: run_id });

it("uses one roster per active run and keeps only today's positive official samples for saved IDs", async () => {
  const responses: Record<string, UpstreamResult<unknown>> = {
    "/runs": { data: { runs: [run("a"), run("b"), run("c"), run("archive", "finished")] }, fetchedAt: now, stale: false, error: null },
    "/miners?run_id=a": { data: { miners: [
      miner("saved", 2, midnight + 1000), miner("waiting", 0, now), miner("yesterday", 3, midnight - 1000),
      miner("other", 4, now), miner("future", 3, now + 1000),
    ] }, fetchedAt: now, stale: false, error: null },
    "/miners?run_id=b": { data: { miners: [
      miner("saved", 3, midnight + 5000), miner("saved", 0, now),
    ] }, fetchedAt: now, stale: false, error: null },
    "/miners?run_id=c": { data: { miners: [miner("stale", 9, now)] }, fetchedAt: now, stale: true, error: "timeout" },
  };
  const requested: string[] = [];
  const fetch = async <T>(path: string): Promise<UpstreamResult<T>> => {
    requested.push(path);
    return responses[path] as UpstreamResult<T>;
  };
  expect(await collectOfficialIotaTraining(
    ["saved", "waiting", "yesterday", "future", "stale"], fetch, () => now,
  )).toEqual({
    samples: [
      { hotkey: "saved", observed_at: "2026-12-04T16:00:01.000Z" },
      { hotkey: "saved", observed_at: "2026-12-04T16:00:05.000Z" },
    ],
    failed: 1,
  });
  expect(requested).toEqual(["/runs", "/miners?run_id=a", "/miners?run_id=b", "/miners?run_id=c"]);
  requested.length = 0;
  expect(await collectOfficialIotaTraining([], fetch)).toEqual({ samples: [], failed: 0 });
  expect(requested).toEqual([]);
});

it("does not expose the sampling job to unauthenticated callers", async () => {
  const url = "https://iotahome.site/api/iota/official-training/cron";
  vi.stubEnv("DAILY_REPORTS_CRON_SECRET", "test-only-cron-secret-".repeat(2));
  try {
    expect((await iotaOfficialTrainingCron(new Request(url))).status).toBe(405);
    expect((await iotaOfficialTrainingCron(new Request(url, { method: "POST" }))).status).toBe(401);
  } finally {
    vi.unstubAllEnvs();
  }
});
