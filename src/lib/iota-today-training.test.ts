import { expect, it } from "vitest";
import type { DeviceTimelinePoint } from "./device-agent";
import { iotaTodayTraining } from "./iota-today-training";

const midnight = Date.parse("2026-12-04T16:00:00Z");
const now = midnight + 900_000;
function point(at: number, observed: number, status: "forward" | "backward" | "idle" = "forward"): DeviceTimelinePoint {
  return {
    sampledAt: new Date(at).toISOString(),
    snapshot: {
      appRunning: true,
      workerRunning: true,
      trainingState: { phase: "training", status, observedAt: new Date(observed).toISOString() },
    },
  };
}
it("uses Hong Kong midnight and excludes yesterday's state carried by a newer heartbeat", () => {
  expect(iotaTodayTraining([
    point(midnight - 1000, midnight - 1000),
    point(midnight + 1000, midnight - 1000),
    point(midnight + 5000, midnight + 3000, "idle"),
  ], undefined, now)).toEqual({ firstTrainingAt: null, latestTrainingAt: null, latestSampleAt: midnight + 5000, sampledIntervals: 1, trainingIntervals: 0 });
});
it("reports the latest actual training step, not the last heartbeat", () => {
  expect(iotaTodayTraining([
    point(midnight + 10_000, midnight + 8_000),
    point(midnight + 80_000, midnight + 75_000, "backward"),
    point(midnight + 85_000, midnight + 82_000, "idle"),
    point(now + 1000, now + 500),
  ], undefined, now)).toEqual({ firstTrainingAt: midnight + 8_000, latestTrainingAt: midnight + 75_000, latestSampleAt: midnight + 85_000, sampledIntervals: 1, trainingIntervals: 1 });
});
