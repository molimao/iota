import { normalizeBtcAddress } from "./btc-address";
import { parseCsd, normalizeCsdAddress } from "./csd";
import { parseBnt } from "./bnt";
import {
  poolProvider,
  validPoolProvider,
  type PoolProvider,
  twoMinersAccountUrl,
  validPoolAddress,
  type PoolProject,
} from "./pool-projects";
import {
  parseCkPool,
  parseKryptex,
  parseVerus,
  parseTwoMiners,
  parseMidstate,
  parsePeryn,
  quantusKryptexPayouts,
} from "./pool-monitor";
import { ReadCache } from "./read-cache";
import { upstreamJson } from "./upstream-json.server";
import { record } from "./projects";
import { luckyPoolDayUnits, parsePrlLuckyPool } from "./prl-luckypool";
import {
  parseAlphaPool,
  parseHeroMiners,
  parsePearlFortune,
  parsePearlHash,
  parsePearlski,
} from "./prl-more-pools";

const cache = new ReadCache(300);
async function luckyPoolSource(address: string, coin: "pearl" | "nock") {
  const origin = `https://${coin}.luckypool.io`;
  const [config, account] = await Promise.all([
    cache.read(`${coin}:luckypool:units`, () =>
      upstreamJson(`${origin}/api/stats?v=2`),
    ),
    upstreamJson(
      `${origin}/api/stats_address?address=${encodeURIComponent(address)}`,
      // LuckyPool includes several thousand Worker rows for large NOCK wallets.
      coin === "nock" ? { maxBytes: 4_000_000 } : undefined,
    ),
  ]);
  if (!config.data || config.error || config.stale) throw new Error("invalid-data");
  return { config: record(config.data)["config"], account };
}

export function readLuckyPoolNock(address: string) {
  return cache.read(`nock:luckypool:${address}`, async () => {
    const { config, account } = await luckyPoolSource(address, "nock");
    const { balance, paid, reward, pendingEstimate } = parsePrlLuckyPool(config, account, address, Date.now(), "NOCK");
    return { balance, paid, reward, pendingEstimate };
  });
}

export function readLuckyPoolPrlDay(address: string, window: { start: number; end: number }) {
  return cache.read(`prl:luckypool:day:${address}:${window.start}`, async () => {
    const { config, account } = await luckyPoolSource(address, "pearl");
    return { units: luckyPoolDayUnits(config, account, address, window) };
  });
}

export function readPoolAccount(
  project: PoolProject,
  address: string,
  provider: PoolProvider = poolProvider(project),
) {
  if (!validPoolProvider(project, provider)) throw new Error("invalid-pool");
  if (!validPoolAddress(project, address)) throw new Error("invalid-address");
  if (project === "csd") address = normalizeCsdAddress(address);
  if (project === "btc") address = normalizeBtcAddress(address);
  return cache.read(
    `pool:${project}:${provider}:${address}`,
    async () => {
      if (project === "tsc") {
        const { readTscPool } = await import("./tensorcash-pools.server");
        return readTscPool(address, provider);
      }
      const id = encodeURIComponent(address);
      if (project === "vrsc") {
        const [miner, earnings] = await Promise.all([
          upstreamJson(`https://luckpool.net/verus/miner/${id}`),
          upstreamJson(`https://luckpool.net/verus/earnings/${id}`).catch(() => null),
        ]);
        return parseVerus(miner, earnings, address);
      }
      if (project === "prl" && provider === "peryn")
        return parsePeryn(await upstreamJson(`https://app.peryn.ai/api/v1/miner/${id}`), address);
      if (provider === "pearlhash")
        return parsePearlHash(await upstreamJson(`https://pearlhash.xyz/api/account/${id}`));
      if (provider === "herominers")
        return parseHeroMiners(
          await upstreamJson(`https://${project === "neb" ? "neb" : "pearl"}.herominers.com/api/stats_address?address=${id}`),
          Date.now(),
          project === "neb" ? "neb" : "prl",
        );
      if (provider === "alphapool")
        return parseAlphaPool(
          await upstreamJson(`https://pearl.alphapool.tech/api/miner/${id}`),
          address,
        );
      if (provider === "pearlski")
        return parsePearlski(
          await upstreamJson(`https://pearl.jetskipool.ai/api/stats/${id}`),
          address,
        );
      if (provider === "pearlfortune") {
        const base = `https://pearlfortune.org/api/v1/miners/${id}`;
        const [summary, connections, ledger] = await Promise.all([
          upstreamJson(`${base}?hours=24`),
          upstreamJson(`${base}/connections`).catch(() => null),
          upstreamJson(`${base}/ledger?page=1&page_size=20`).catch(() => null),
        ]);
        return parsePearlFortune(summary, connections, ledger);
      }
      if (project === "prl" && provider === "luckypool") {
        const { config, account } = await luckyPoolSource(address, "pearl");
        return parsePrlLuckyPool(config, account, address);
      }
      if (project === "csd") {
        const [account, rates] = await Promise.all([
          upstreamJson(`https://csd.yamaduo.no/api/miner/${id}`),
          cache.read("csd:rates", () =>
            upstreamJson("https://csd.yamaduo.no/miners.json", { maxBytes: 1000000 }),
          ),
        ]);
        return parseCsd(
          account,
          rates.data && !rates.error && !rates.stale ? rates.data : null,
          address,
        );
      }
      if (project === "bnt") {
        const [miner, balance] = await Promise.all([
          upstreamJson(`https://bntpool.com/api/miner/${id}`),
          upstreamJson(
            `https://bntpool.com/api/miner/${id}/balance?include_pending_estimate=true`,
          ).catch(() => null),
        ]);
        return parseBnt(miner, balance, address);
      }
      if (project === "mds") {
        const [config, account] = await Promise.all([
          cache.read("mds:units", async () => {
            const data = record(await upstreamJson("https://midstate.luckypool.io/api/stats?v=2"));
            const units = record(data["config"]);
            if (
              units["symbol"] !== "MDS" ||
              units["coinUnits"] !== 1 ||
              units["binaryUnits"] !== true
            )
              throw new Error("invalid-data");
            return true;
          }),
          upstreamJson(`https://midstate.luckypool.io/api/stats_address?address=${id}`),
        ]);
        if (!config.data || config.error || config.stale) throw new Error("invalid-data");
        return parseMidstate(account, address);
      }
      if (project === "btc") {
        return parseCkPool(
          await upstreamJson(`https://raw.stats.ckpool.org/users/${encodeURIComponent(address)}`, {
            maxBytes: 1000000,
          }),
          address,
        );
      }
      if (provider === "2miners") {
        const url = twoMinersAccountUrl(project, address);
        if (!url) throw new Error("invalid-address");
        return parseTwoMiners(project, await upstreamJson(url));
      }
      const base = `https://pool.kryptex.com/${project === "quantus" ? "qtc" : project === "xtm" ? "xtm-rx" : project}/api`;
      const [balance, first, rewards, paid, history] = await Promise.all([
        upstreamJson(`${base}/v1/miner/balance/${id}`),
        upstreamJson(`${base}/v3/miner/workers/${id}`),
        upstreamJson(`${base}/v1/miner/reward-chart/${id}`).catch(() => null),
        upstreamJson(`${base}/v1/miner/payouts/${id}/stats`).catch(() => null),
        project === "quantus" ? upstreamJson(`${base}/v1/miner/payouts/${id}`).catch(() => null) : null,
      ]);
      const w = record(first);
      // Bound pagination and request volume; incomplete lists are visibly marked.
      if (
        Array.isArray(w["results"]) &&
        typeof w["count"] === "number" &&
        w["results"].length > 0
      ) {
        const size = w["results"].length;
        const rows = [...w["results"]];
        for (let page = 2; rows.length < w["count"] && page <= 5; page++) {
          const next = await upstreamJson(`${base}/v3/miner/workers/${id}?page=${page}`).catch(
            () => null,
          );
          const more = record(next)["results"];
          if (!Array.isArray(more) || more.length === 0) break;
          rows.push(...more);
          if (more.length < size) break;
        }
        w["results"] = rows;
      }
      const account = parseKryptex(balance, w, rewards, paid);
      const payouts = quantusKryptexPayouts(history);
      return payouts ? { ...account, payouts } : account;
    },
    {
      classify: (e) =>
        e instanceof Error && ["not-found", "invalid-data", "pool-paused"].includes(e.message)
          ? e.message
          : "unavailable",
    },
  );
}
