import { z } from "zod";
import { MAX_IDLE_MINING_THREADS } from "./idle-mining-threads";
import { validBntAddress } from "./bnt";

const address = z.string().trim().refine(validBntAddress);
const threadCount = z.number().int().max(MAX_IDLE_MINING_THREADS);
const device = z.object({ deviceId: z.string().uuid(), threads: threadCount.min(0) }).strict();

export const idleBntConfig = z
  .object({
    address,
    devices: z.array(device),
    whenClosed: z.boolean().optional(),
    recoverHashrate: z.boolean().optional(),
  })
  .strict();
export const savedIdleBntConfig = idleBntConfig.extend({
  address: z.union([address, z.literal("")]),
});
export type IdleBntConfig = z.infer<typeof savedIdleBntConfig>;

// Keep memoryMb in the lease for Mac Agents before 1.0.19.
export const idleBntLeaseSettings = z
  .object({
    address,
    threads: threadCount.min(1),
    memoryMb: z.number().int(),
    whenQueued: z.literal(true),
    whenPaused: z.literal(true),
    whenClosed: z.boolean().optional(),
    recoverHashrate: z.boolean().optional(),
  })
  .strict();

export const idleBntStatus = z
  .object({
    state: z.enum([
      "setup",
      "install_needed",
      "installing",
      "install_error",
      "off",
      "waiting",
      "priority",
      "mining",
      "starting",
      "memory",
      "busy",
      "error",
    ]),
    hashrate: z.number().finite().min(0).max(1e15).nullable(),
    recovery: z.enum(["low", "checking", "restored", "pool_check", "pool"]).optional(),
    waitReason: z.enum(["iota_closed", "iota_not_training", "iota_recovery"]).optional(),
  })
  .strict();
