import { ReadCache } from "./read-cache";
import { upstreamJson } from "./upstream-json.server";
import {
  parseHardwareYield,
  type HardwareModel,
  type HardwareYield,
  GPU_MODELS,
  bntNetworkSchema,
} from "./hardware-yield";
import { HARDWARE_CATALOG } from "./hardware-catalog";
import { blocknetHardwareRows } from "./blocknet-hardware";
import { fetchIotaUsdPrice } from "./iota-price.server";
import { readXmrHardwareMarket } from "./xmr-hardware.server";
import { xmrigStoredBenchmarkSchema, xmrHardwareRows } from "./xmr-hardware";
import rawBenchmarks from "./xmr-benchmarks.json";

type Row = HardwareYield["rows"][number];
const xmrBenchmarks = xmrigStoredBenchmarkSchema.array().parse(rawBenchmarks);
const cache = new ReadCache(64);
async function loadRows(key: string, fetchRows: () => Promise<Row[]>, seed: Row[]): Promise<Row[]> {
  const result = await cache.read(key, fetchRows, { ttl: 1800000 });
  const snapshots = result.data && (result.error || result.stale);
  const rows = result.data ?? seed;
  return rows.map((row) => ({
    ...row,
    referenceStatus: !result.data || snapshots ? "snapshot" : "latest",
  }));
}
export async function hardwareYield(model: HardwareModel) {
  const seed = HARDWARE_CATALOG.find((s) => s.model === model)!;
  const jobs: Promise<Row[]>[] = [];
  if (GPU_MODELS.includes(model as (typeof GPU_MODELS)[number])) {
    const gpuSeed = seed.rows.filter((row) => row.project !== "bnt");
    jobs.push(
      loadRows(
        "gpu:" + model,
        async () => {
          const html = await upstreamJson(
            `https://pool.kryptex.com/device/gpu/nvidia/nvidia-geforce-rtx-${model}`,
            { responseType: "text", maxBytes: 1000000 },
          );
          const live = parseHardwareYield(html as string, model as (typeof GPU_MODELS)[number]);
          return live.rows.map((row) => ({
            ...row,
            source: live.source,
            fetchedAt: live.fetchedAt,
          }));
        },
        gpuSeed,
      ).then((rows) => {
        // A source can omit individual algorithms. Preserve their dated reference as snapshots.
        const seen = new Set(rows.map((row) => row.project));
        return [...rows, ...gpuSeed.filter((row) => !seen.has(row.project))];
      }),
    );
  }
  for (const row of seed.rows) {
    if (row.project === "bnt") {
      jobs.push(
        loadRows(
          "bnt:" + model,
          async () => {
            const stats = bntNetworkSchema.parse(
              await upstreamJson("https://bntpool.com/api/stats"),
            );
            const live = blocknetHardwareRows(
              stats.chain.current_job_height,
              stats.chain.network_hashrate,
            ).find((s) => s.model === model);
            if (!live) throw Error("bnt_hardware_unavailable");
            return live.rows.map((r) => ({ ...r, fetchedAt: live.fetchedAt }));
          },
          [row],
        ),
      );
    } else if (row.project === "iota") {
      jobs.push(
        loadRows(
          "iota:" + model,
          async () => {
            const price = await fetchIotaUsdPrice();
            if (
              price.usdPerIota === null ||
              price.fetchedAt === null ||
              price.stale ||
              !price.quotedAt ||
              Date.now() - price.quotedAt > 30 * 60_000 ||
              price.quotedAt - Date.now() > 60_000
            )
              throw Error("iota_quote_unavailable");
            // A fresh quote never makes old device reward observations fresh.
            return [
              {
                ...row,
                usdPerDay: row.coinsPerDay * price.usdPerIota,
                valuationAt: price.fetchedAt,
                ...(price.quotedAt !== undefined ? { quoteAt: price.quotedAt } : {}),
                ...(price.source ? { valuationSource: price.source } : {}),
              },
            ];
          },
          [row],
        ),
      );
    } else if (row.project === "xmr") {
      jobs.push(
        loadRows(
          "xmr:" + model,
          async () => {
            const market = await readXmrHardwareMarket();
            const live = xmrHardwareRows(
              xmrBenchmarks.filter((b) => b.model === model),
              market.network,
              market.usd,
              market.fetchedAt,
            )[0];
            if (!live) throw Error("xmr_hardware_unavailable");
            return live.rows;
          },
          [row],
        ),
      );
    }
  }
  const rows = (await Promise.all(jobs)).flat();
  return {
    // Never set the aggregate retrieval timestamp to now on partial/fallback results.
    data: {
      ...seed,
      fetchedAt: Math.min(...rows.map((row) => row.fetchedAt ?? seed.fetchedAt)),
      rows,
    },
    snapshot: rows.some((row) => row.referenceStatus === "snapshot"),
  };
}
