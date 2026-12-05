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

it("keeps completed work when the worker stops without counting subsequent heartbeats as training", () => {
  const first = midnight + 15_000;
  const last = midnight + 20_000;
  const completed = { firstAt: new Date(first).toISOString(), lastAt: new Date(last).toISOString() };
  const observed = [point(midnight + 240_000, midnight + 239_000, "idle"),
    ...[420_000, 720_000].map(offset => ({
      sampledAt: new Date(midnight + offset).toISOString(),
      snapshot: { appRunning: false, workerRunning: false, iotaTrainingToday: completed },
    })),
  ];
  expect(iotaTodayTraining(observed, undefined, now)).toEqual({
    firstTrainingAt: first, latestTrainingAt: last, latestSampleAt: midnight + 720_000,
    sampledIntervals: 3, trainingIntervals: 1,
  });
  const nextDay = midnight + 86_400_000;
  expect(iotaTodayTraining([
    { ...observed[2]!, sampledAt: new Date(nextDay + 1_000).toISOString() },
  ], undefined, nextDay + 2_000)).toMatchObject({ latestTrainingAt: null, trainingIntervals: 0 });
});
