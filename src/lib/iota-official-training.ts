import { z } from "zod";
import { hongKongDayStartSeconds } from "./earnings";
import type { MinerRecord } from "./iota-types";

export const iotaOfficialTrainingSummary = z.object({
  firstAt: z.string().datetime({ offset: true }),
  lastAt: z.string().datetime({ offset: true }),
});
export type IotaOfficialTrainingSummary = z.infer<typeof iotaOfficialTrainingSummary>;

export function officialIotaTrainingAt(miner: MinerRecord | null, now: number) {
  if (!miner || !(miner.throughput > 0)) return null;
  const at = miner.timestamp * 1000;
  return at >= hongKongDayStartSeconds(now) * 1000 && at <= now ? at : null;
}
