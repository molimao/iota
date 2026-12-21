import { z } from "zod";
import type { FleetDevice } from "./fleet";

const summary = z.object({
  count: z.number().int().nonnegative(),
  updatedAt: z.number().positive(),
});

// Keep the previous count separate from live devices and their control actions.
export function saveFleetSummary(userId: string, devices: FleetDevice[], updatedAt: number) {
  try {
    sessionStorage.setItem(
      "watch:fleet-summary:" + userId,
      JSON.stringify({ count: devices.length, updatedAt }),
    );
  } catch {
    // Browser storage is optional.
  }
}

export function readFleetSummary(userId: string) {
  try {
    const raw = sessionStorage.getItem("watch:fleet-summary:" + userId);
    return raw ? summary.parse(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
