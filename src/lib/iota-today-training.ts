import type { AgentInfo, DeviceTimelinePoint } from "./device-agent";
import { hongKongDayStartSeconds } from "./earnings";

export function iotaTodayTraining(
  points: readonly DeviceTimelinePoint[],
  agent: AgentInfo | undefined,
  now: number,
) {
  const start = hongKongDayStartSeconds(now) * 1000;
  const sampledBuckets = new Set<number>();
  const trainedBuckets = new Set<number>();
  let firstTrainingAt: number | null = null;
  let latestTrainingAt: number | null = null;
  let latestSampleAt: number | null = null;
  const snapshots = agent?.lastSeen
    ? [...points, { sampledAt: agent.lastSeen, snapshot: agent.snapshot }]
    : points;
  for (const { sampledAt, snapshot } of snapshots) {
    const at = Date.parse(sampledAt);
    if (!Number.isFinite(at) || at < start || at > now) continue;
    const bucket = Math.floor(at / 300_000);
    sampledBuckets.add(bucket);
    latestSampleAt = Math.max(latestSampleAt ?? 0, at);
    const training = snapshot.trainingState;
    if (!snapshot.workerRunning || training?.phase !== "training" ||
      (training.status !== "forward" && training.status !== "backward")) continue;
    const observedAt = Date.parse(training.observedAt);
    // A heartbeat after midnight can still carry yesterday's last training step.
    if (!Number.isFinite(observedAt) || observedAt < start || observedAt > at) continue;
    trainedBuckets.add(bucket);
    firstTrainingAt = Math.min(firstTrainingAt ?? observedAt, observedAt);
    latestTrainingAt = Math.max(latestTrainingAt ?? 0, observedAt);
  }
  return {
    firstTrainingAt,
    latestTrainingAt,
    latestSampleAt,
    sampledIntervals: sampledBuckets.size,
    trainingIntervals: trainedBuckets.size,
  };
}
