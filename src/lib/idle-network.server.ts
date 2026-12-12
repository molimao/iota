import { bntNetworkSchema } from "./hardware-yield";
import { ReadCache } from "./read-cache";
import { upstreamJson } from "./upstream-json.server";
const network = new ReadCache(1);
export async function idleNetwork() {
  const result = await network.read(
    "bnt",
    async () => bntNetworkSchema.parse(await upstreamJson("https://bntpool.com/api/stats")).chain,
    { ttl: 300000 },
  );
  return result.error || result.stale ? null : result.data;
}
