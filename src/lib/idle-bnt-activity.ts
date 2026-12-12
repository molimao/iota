import { z } from "zod";
export const idleActivitySamples = z.array(
  z.object({
    deviceId: z.string().uuid(),
    at: z.string().datetime({ offset: true }),
    state: z.string(),
    rate: z.number().nonnegative().nullish(),
    xds: z.string().nullish(),
    xdsRate: z.number().nonnegative().nullish(),
    queueAt: z.string().nullish(),
    trainedAt: z.string().nullish(),
  }),
);
export type IdleActivitySample = z.infer<typeof idleActivitySamples>[number];
/** Only adjacent mining observations count; gaps never imply continuous mining. */
export function idleMiningActivity(samples: IdleActivitySample[], now: number) {
  const start = Math.floor((now + 8 * 3600000) / 86400000) * 86400000 - 8 * 3600000;
  const devices = new Map<string, IdleActivitySample[]>();
  for (const sample of samples) {
    const list = devices.get(sample.deviceId) ?? [];
    list.push(sample);
    devices.set(sample.deviceId, list);
  }
  const report = [];
  for (const [deviceId, list] of devices) {
    let bntIntervals = 0,
      xdsIntervals = 0;
    let milliseconds = 0,
      intervals = 0,
      hashes = 0,
      measured = 0,
      xdsMs = 0,
      queueMs = 0,
      failedMs = 0,
      streak = 0;
    const queued = (point: IdleActivitySample) => {
      const age = Date.parse(point.at) - Date.parse(point.queueAt ?? "");
      return age >= 0 && age <= 120000;
    };
    list.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    for (let i = 0; i < list.length; i++) {
      const current = list[i]!,
        at = Date.parse(current.at);
      const previous = list[i - 1];
      if (!previous) continue;
      const before = Date.parse(previous.at),
        gap = at - before;
      if (gap > 360000) streak = 0;
      if (gap <= 0 || gap > 360000 || at <= start || at > now) continue;
      intervals++;
      const duration = at - Math.max(start, before);
      if (queued(previous) && queued(current)) queueMs += duration;
      if (previous.state !== "unknown" && current.state !== "unknown") bntIntervals++;
      if (previous.xds != null && current.xds != null) xdsIntervals++;
      if (
        previous.xds === "mining" &&
        current.xds === "mining" &&
        previous.xdsRate &&
        current.xdsRate
      )
        xdsMs += duration;
      if (previous.state === "mining" && current.state === "mining") {
        milliseconds += duration;
        if (previous.rate != null && current.rate != null) {
          measured += duration;
          hashes += ((previous.rate + current.rate) * duration) / 2000;
        }
      }
      const failed = (s: IdleActivitySample) =>
        ["error", "install_error", "memory"].includes(s.state) ||
        (s.state === "mining" && s.rate === 0);
      if (failed(previous) && failed(current)) failedMs += duration;
      streak =
        previous.state === "mining" && current.state === "mining" && previous.rate && current.rate
          ? streak + duration
          : 0;
    }
    if (!intervals) continue;
    const last = list[list.length - 1]!;
    const trained = list.some((s) => {
      const time = Date.parse(s.trainedAt ?? "");
      return time >= start && time <= now;
    });
    report.push({
      deviceId,
      minutes: bntIntervals ? milliseconds / 60000 : null,
      queueMinutes: queueMs / 60000,
      xdsMinutes: xdsIntervals ? xdsMs / 60000 : null,
      failedMinutes: failedMs / 60000,
      trained,
      hashes: measured ? hashes : null,
      sustained: streak >= 1800000 && now - Date.parse(last.at) <= 360000,
    });
  }
  return {
    minutes: report.some((r) => r.minutes != null)
      ? report.reduce((sum, r) => sum + (r.minutes ?? 0), 0)
      : null,
    report,
  };
}
