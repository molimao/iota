import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PoolWorkerCards } from "../components/pool-worker-cards";
import { describe, expect, it } from "vitest";
import { bech32m } from "@scure/base";
import { projectAddressInput } from "./project-address-input";
import {
  poolAccountUrl,
  poolName,
  poolProvider,
  validPoolAddress,
  validPoolProvider,
} from "./pool-projects";
import { parseKryptex, parseVerus } from "./pool-monitor";
import { parseHeroMiners } from "./prl-more-pools";
import { parseFleet, walletIsShared } from "./fleet";

const address = "R" + "a".repeat(33);
const day = Date.UTC(2026, 11, 26);
const neb = bech32m.encode("neb", bech32m.toWords(new Uint8Array(32).fill(8)));
const xtm = "12" + "a".repeat(89);
describe("Verus, Tari RandomX and NEB monitoring", () => {
  it("routes public addresses to the right pool and counts a wallet shared by two workers once", () => {
    for (const [project, identifier, provider, pool] of [
      ["vrsc", address, "luckpool", "LuckPool"],
      ["xtm", xtm, "kryptex", "Kryptex"],
      ["neb", neb, "herominers", "HeroMiners"],
    ] as const) {
      expect(poolProvider(project)).toBe(provider);
      expect(poolName(project)).toBe(pool);
      expect(validPoolProvider(project, "2miners")).toBe(false);
      expect(projectAddressInput(project, identifier, [], 1)).toEqual([identifier]);
      expect(validPoolAddress(project, identifier + ".mini")).toBe(false);
      const devices = parseFleet(
        ["mini", "studio"].map((name) => ({
          id: name,
          name,
          createdAt: day,
          bindings: [{ id: name, project, identifier, worker: name }],
        })),
      );
      expect(walletIsShared(devices, devices[0]!.bindings[0]!)).toBe(true);
    }
    expect(poolAccountUrl("xtm", xtm)).toContain("/xtm-rx/");
    expect(validPoolAddress("neb", neb.slice(0, -1) + (neb.endsWith("a") ? "b" : "a"))).toBe(false);
    expect(
      validPoolAddress("neb", bech32m.encode("neb", bech32m.toWords(new Uint8Array(33).fill(3)))),
    ).toBe(true);
  });
  it("separates LuckPool immature, paid and daily credits and reports truncated history as unknown", () => {
    const row = {
      address,
      balance: 0.2,
      paid: 3,
      immature: 0.03,
      hashrateSols: 123,
      workers: ["rig:123:50:on:na:false:1:26", "idle:0:0:off:eu:false:0:0"],
    };
    const credit = `${day + 1}:123:0.02`;
    const data = parseVerus(row, [credit, `${day - 1}:122:1`], address, day + 1000);
    expect(data).toMatchObject({
      reward: 0.02,
      pendingEstimate: 0.03,
      paid: 3,
      balance: 0.2,
      hashrate: 123,
    });
    expect(data.workers.map((w) => w.online)).toEqual([true, false]);
    expect(parseVerus(row, [credit], address, day + 1000).reward).toBeNull();
    expect(() => parseVerus({ error: "not found" }, [], address)).toThrow("not-found");
    expect(() => parseVerus(row, [], "other")).toThrow("invalid-data");
  });
  it("flags zero hashrate only for workers currently reported online", () => {
    for (const online of [true, false, null]) {
      const account = parseVerus({ address, workers: ["rig:0:50:on:na:false:1:26"] }, [], address);
      account.workers[0]!.online = online;
      const html = renderToStaticMarkup(
        createElement(PoolWorkerCards, {
          project: "vrsc",
          address,
          account,
          locale: "zh",
        }),
      );
      expect(html.includes("在线但算力为零")).toBe(online === true);
    }
  });
  it("keeps Tari units, last share time and zero rate for a stopped worker", () => {
    const data = parseKryptex(
      { total: 12 },
      { results: [{ worker: "mini", status: "offline", avg_hashrate_30m: "0", last_share: day }] },
      [{ timestamp: day, reward: 0.52 }],
      { paid: 23 },
      day + 1000,
    );
    expect(data).toMatchObject({
      balance: 12,
      paid: 23,
      reward: 0.52,
      workers: [{ online: false, lastSeen: day, hashrate: 0 }],
    });
  });
  it("uses NEB native rates and UTC unlocked units without applying Pearl's multiplier", () => {
    const input = {
      stats: { balance: "300964", hashrate: 500, paid: "200000000" },
      daily_end: "2026-12-26",
      unlocked_daily: ["500000000", "293025"],
      unconfirmed: [],
      workers: [{ name: "gpu", hashrate: 500, lastShare: day / 1000 - 30 }],
    };
    expect(parseHeroMiners(input, day, "neb")).toMatchObject({
      hashrate: 500,
      balance: 0.00300964,
      reward: 0.00293025,
      paid: 2,
      workers: [{ hashrate: 500, online: true }],
    });
    const stale = parseHeroMiners(input, day + 86400000, "neb");
    expect(stale.reward).toBeNull();
    expect(stale.workers[0]?.online).toBe(false);
  });
});
