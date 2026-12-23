import { expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  upstream: vi.fn(),
  price: vi.fn(),
  xmr: vi.fn(),
}));
vi.mock("./upstream-json.server", () => ({ upstreamJson: mock.upstream }));
vi.mock("./iota-price.server", () => ({ fetchIotaUsdPrice: mock.price }));
vi.mock("./xmr-hardware.server", () => ({ readXmrHardwareMarket: mock.xmr }));
import { hardwareYield } from "./hardware-yield.server";
import { HARDWARE_CATALOG } from "./hardware-catalog";
import { hardwareReferenceUsable } from "./hardware-yield";
const now = Date.now();

it("does not replace a good XMR row with snapshots when the SN9 quote fails", async () => {
  mock.price.mockResolvedValue({ usdPerIota: null, stale: true });
  mock.xmr.mockResolvedValue({
    network: {
      height: 3333,
      difficulty: 600000000000,
      target: 120,
      reward: 600000000000,
      units: 1000000000000,
      ts: now,
    },
    usd: 350,
    fetchedAt: now,
  });
  const result = await hardwareYield("m1-pro-32");
  const xmr = result.data.rows.find((r) => r.project === "xmr")!;
  const iota = result.data.rows.find((r) => r.project === "iota")!;
  expect(result.snapshot).toBe(true);
  expect(xmr.referenceStatus).toBe("latest");
  expect(hardwareReferenceUsable(xmr, now)).toBe(true);
  expect(iota.referenceStatus).toBe("snapshot");
  expect(iota.fetchedAt).toBe(
    HARDWARE_CATALOG.find((s) => s.model === "m1-pro-32")!.rows.find((r) => r.project === "iota")!
      .fetchedAt,
  );
  expect(hardwareReferenceUsable(iota, now)).toBe(false);
});

it("never promotes old realized reward samples when only the SN9 price refreshes", async () => {
  mock.price.mockResolvedValue({
    usdPerIota: 4.2,
    fetchedAt: now,
    quotedAt: now,
    stale: false,
    source: "coingecko-simple",
  });
  mock.xmr.mockRejectedValue(Error("offline"));
  const result = await hardwareYield("m4-16");
  const seed = HARDWARE_CATALOG.find((s) => s.model === "m4-16")!.rows.find(
    (r) => r.project === "iota",
  )!;
  const iota = result.data.rows.find((r) => r.project === "iota")!;
  expect(iota.sample).toEqual(seed.sample);
  expect(iota.fetchedAt).toBe(seed.fetchedAt);
  expect(iota.valuationAt).toBe(now);
  expect(iota.coinsPerDay).toBe(seed.coinsPerDay);
  expect(iota.usdPerDay).toBeCloseTo(seed.coinsPerDay * 4.2);
  expect(iota.referenceStatus).toBe("latest");
  expect(hardwareReferenceUsable(iota, now)).toBe(true);
  expect(hardwareReferenceUsable(iota, now + 31 * 60000)).toBe(false);
});

it("keeps BNT live while Kryptex fails, preserving the individual GPU dates", async () => {
  mock.upstream.mockImplementation((url: string) =>
    url.includes("bntpool.com")
      ? Promise.resolve({ chain: { current_job_height: 85680, network_hashrate: 41092 } })
      : Promise.reject(Error("offline")),
  );
  const { data, snapshot } = await hardwareYield("5090");
  const bnt = data.rows.find((r) => r.project === "bnt")!;
  expect(snapshot).toBe(true);
  expect(bnt.referenceStatus).toBe("latest");
  expect(bnt.network?.height).toBe(85680);
  expect(bnt.watts).toBeNull();
  expect(
    data.rows.filter((r) => r.project !== "bnt").every((r) => r.referenceStatus === "snapshot"),
  ).toBe(true);
});

it("marks individually omitted Kryptex algorithms as dated snapshots", async () => {
  mock.upstream.mockResolvedValue(
    '<script id="__NUXT_DATA__">' +
      JSON.stringify([
        { ticker: 1, algo: 2, hashrate: 3, power: 4, revenue: 5, revenue_usd: 6 },
        "PRL",
        "PearlHash",
        10000,
        250,
        0.1,
        0.05,
      ]) +
      "</script>",
  );
  const { data, snapshot } = await hardwareYield("4090");
  expect(snapshot).toBe(true);
  expect(data.rows.find((r) => r.project === "prl")!.referenceStatus).toBe("latest");
  expect(data.rows.find((r) => r.project === "rvn")!.referenceStatus).toBe("snapshot");
});
