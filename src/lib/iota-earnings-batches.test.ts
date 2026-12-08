import { expect, it } from "vitest";
import { buildDeviceEarnings, readIotaEarningsBatches } from "./earnings-data";
import type { DeviceEarnings } from "./iota-types";

it("publishes the first group independently and preserves the other devices until their refresh completes", async () => {
  const hotkeys = ["a", "b", "c", "d", "e", "f", "g"];
  const missing = { data: null, fetchedAt: null, error: null, stale: false };
  const saved = buildDeviceEarnings("f", missing, missing, Date.now());
  let finishSecond!: (values: DeviceEarnings[]) => void;
  let showFirst!: (values: DeviceEarnings[]) => void;
  const second = new Promise<DeviceEarnings[]>((resolve) => { finishSecond = resolve; });
  const partial = new Promise<DeviceEarnings[]>((resolve) => { showFirst = resolve; });
  const groups: string[][] = [];
  const done = readIotaEarningsBatches(
    hotkeys,
    [saved],
    async (keys) => {
      groups.push(keys);
      return keys.includes("f")
        ? second
        : keys.map((key) => buildDeviceEarnings(key, missing, missing, Date.now()));
    },
    showFirst,
    new AbortController().signal,
  );
  expect((await partial).map((device) => device.hotkey).sort()).toEqual(hotkeys.slice(0, 6));
  finishSecond(["f", "g"].map((key) => buildDeviceEarnings(key, missing, missing, Date.now())));
  expect((await done).map((device) => device.hotkey).sort()).toEqual(hotkeys);
  expect(groups).toEqual([hotkeys.slice(0, 5), hotkeys.slice(5)]);
});
