import { generateKeyPairSync } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { appleEntitlement, IOS_BUNDLE, IOS_PRODUCTS, mobileAccount, mobileAddressList } from "./mobile-account.server";

const user = "5c6ef85f-91c2-41d2-8b6d-2387d24dee14";
const other = "40a1081a-4b80-4c42-b738-077a0e7bceab";
const exp = 1_900_000_000_000;
const jws = (value: unknown) => `e30.${Buffer.from(JSON.stringify(value)).toString("base64url")}.test`;
const tx = (patch: Record<string, unknown> = {}) => jws({ bundleId: IOS_BUNDLE, productId: IOS_PRODUCTS[0],
  type: "Auto-Renewable Subscription", inAppOwnershipType: "PURCHASED", appAccountToken: user, originalTransactionId: "1000",
  transactionId: "2000", expiresDate: exp, purchaseDate: exp - 100_000, signedDate: exp - 10_000, ...patch });
const input = (route: string, body?: unknown, authorization?: string) => new Request(`http://localhost/api/mobile/v1/${route}`, {
  method: body === undefined ? "GET" : "POST", body: body === undefined ? null : JSON.stringify(body),
  headers: authorization ? { authorization } : {},
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("starts Google sign-in with PKCE and the fixed app callback", async () => {
  vi.stubEnv("SUPABASE_URL", "http://gateway:8000");
  vi.stubEnv("IOTA_MOBILE_AUTH_PUBLIC_ORIGIN", "https://login.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
  const response = await mobileAccount(input("auth/google", { challenge: "x".repeat(43), redirect: "https://wrong.example" }), "auth/google");
  expect(response.status).toBe(200);
  const authorize = new URL((await response.json()).url);
  expect(authorize.origin).toBe("https://login.example.test");
  expect(Object.fromEntries(authorize.searchParams)).toEqual({ provider: "google", redirect_to: "iotawatch://auth/callback", code_challenge: "x".repeat(43), code_challenge_method: "s256" });
  expect(response.headers.get("cache-control")).toBe("no-store");
});

it("does not send the phone to the internal Auth gateway", async () => {
  vi.stubEnv("SUPABASE_URL", "http://gateway:8000");
  vi.stubEnv("VITE_SUPABASE_URL", "");
  vi.stubEnv("IOTA_MOBILE_AUTH_PUBLIC_ORIGIN", "");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
  const response = await mobileAccount(input("auth/google", { challenge: "x".repeat(43) }), "auth/google");
  expect(response.status).toBe(503);
});

it("allows HTTP only for an explicitly enabled loopback test environment", async () => {
  const start = () => mobileAccount(input("auth/google", { challenge: "a".repeat(43) }), "auth/google");
  vi.stubEnv("IOTA_MOBILE_AUTH_PUBLIC_ORIGIN", "http://127.0.0.1:4188");
  vi.stubEnv("IOTA_MOBILE_QA_LOOPBACK", "false");
  expect((await start()).status).toBe(503);
  vi.stubEnv("IOTA_MOBILE_QA_LOOPBACK", "true");
  expect(new URL((await (await start()).json()).url).origin).toBe("http://127.0.0.1:4188");
  vi.stubEnv("IOTA_MOBILE_AUTH_PUBLIC_ORIGIN", "http://192.0.2.50:4188");
  expect((await start()).status).toBe(503);
});

it("does not exchange a malformed authorization code or accept a missing session", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect((await mobileAccount(input("auth/exchange", { code: "not-code", verifier: "a".repeat(64) }), "auth/exchange")).status).toBe(400);
  expect((await mobileAccount(input("subscription", { signedTransaction: tx() }), "subscription")).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

it("advertises and accepts Apple sign-in only when the environment enables it", async () => {
  vi.stubEnv("IOTA_APPLE_LOGIN_ENABLED", "false");
  vi.stubEnv("SUPABASE_URL", "https://login.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
  const fetch = vi.fn(async (url: URL, init: RequestInit) => {
    expect(url.href).toBe("https://login.example.test/auth/v1/token?grant_type=id_token");
    expect(JSON.parse(String(init.body))).toEqual({ provider: "apple", id_token: jws({ sub: user }), nonce: "a".repeat(64) });
    return Response.json({ access_token: jws({ sub: user }), refresh_token: "fixture" });
  });
  vi.stubGlobal("fetch", fetch);
  const apple = () => mobileAccount(input("auth/apple", { token: jws({ sub: user }), nonce: "a".repeat(64) }), "auth/apple");
  expect(await (await mobileAccount(input("auth/options"), "auth/options")).json()).toEqual({ apple: false });
  expect((await apple()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();

  vi.stubEnv("IOTA_APPLE_LOGIN_ENABLED", "true");
  expect(await (await mobileAccount(input("auth/options"), "auth/options")).json()).toEqual({ apple: true });
  expect((await apple()).status).toBe(200);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("applies expiry, grace and refund separately and rejects other apps/products", () => {
  const row = { originalTransactionId: "1000", status: 1, signedTransactionInfo: tx() };
  expect(appleEntitlement(row).end).toBe(new Date(exp).toISOString());
  expect(appleEntitlement({ ...row, status: 2 }).end).toBeNull();
  expect(appleEntitlement({ ...row, status: 4 }).end).toBeNull();
  expect(appleEntitlement({ ...row, status: 4, signedRenewalInfo: jws({ gracePeriodExpiresDate: exp + 3600, signedDate: exp - 5 }) }).end).toBe(new Date(exp + 3600).toISOString());
  expect(appleEntitlement({ ...row, signedTransactionInfo: tx({ revocationDate: exp - 1 }) }).end).toBeNull();
  expect(() => appleEntitlement({ ...row, signedTransactionInfo: tx({ bundleId: "different.app" }) })).toThrow();
  expect(() => appleEntitlement({ ...row, signedTransactionInfo: tx({ productId: "wrong" }) })).toThrow();
});

it("checks Apple directly and cannot grant a second account a purchase", async () => {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  vi.stubEnv("IOTA_APP_STORE_ISSUER_ID", user);
  vi.stubEnv("IOTA_APP_STORE_KEY_ID", "KEY001");
  vi.stubEnv("IOTA_APP_STORE_PRIVATE_KEY", privateKey.export({ format: "pem", type: "pkcs8" }).toString());
  vi.stubEnv("IOTA_APP_STORE_ENVIRONMENT", "Production");
  vi.stubEnv("IOTA_APP_STORE_NOTIFICATION_KEY", "b".repeat(64));
  vi.stubEnv("SUPABASE_URL", "https://login.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
  const fetch = vi.fn(async (url: URL | string) => {
    if (String(url) === "https://login.example.test/auth/v1/user") return Response.json({ id: other });
    if (String(url) === "https://api.storekit.apple.com/inApps/v1/subscriptions/2000")
      return Response.json({ bundleId: IOS_BUNDLE, environment: "Production", data: [{ lastTransactions: [
        { originalTransactionId: "1000", status: 1, signedTransactionInfo: tx() },
      ] }] });
    throw new Error(`Unexpected host: ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  const response = await mobileAccount(input("subscription", { signedTransaction: tx({ appAccountToken: other }) }, `Bearer ${jws({ sub: other })}`), "subscription");
  expect(response.status).toBe(403);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect((await mobileAccount(input("apple/notify/wrong-key", {}), "apple/notify/wrong-key")).status).toBe(404);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("imports one card per payout address and pool, never private connections", () => {
  const address = "SEiNEceuDyfEY3GKDQAYVuK6382K2Ln2gQSv83ySAFkKhraBxhHnTf2P6PsF8CXtreqywg4T1qwBAjQo3L2VYDYWtsbb9";
  const miner = "5Et9PJCGbvKMYufpvgVs5EM13b5gBPhNwNaXCF9XXdL6oLE8";
  expect(mobileAddressList([
    { project: "bnt", address, provider: "bntpool", name: "机一" },
    { project: "bnt", address, provider: null, name: "机二" },
    { project: "iota", address: miner, provider: null, name: "训练" },
    { project: "vast", address: "12345", provider: null, name: "私有" },
    { project: "xds", address: "不是地址", provider: null, name: "无效" },
  ])).toEqual([
    { watch: { project: "bnt", address }, name: "机一" },
    { watch: { project: "iota", address: miner }, name: "训练" },
  ]);
});

it("uses the signed-in user's token for website addresses, without accepting a user ID from the phone", async () => {
  vi.stubEnv("SUPABASE_URL", "https://login.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key");
  const token = jws({ sub: user });
  const fetch = vi.fn(async (url: URL, opts: RequestInit) => {
    expect(url.href).toBe("https://login.example.test/rest/v1/rpc/watch_mobile_addresses");
    expect(opts.body).toBe("{}");
    expect(new Headers(opts.headers).get("authorization")).toBe(`Bearer ${token}`);
    expect(new Headers(opts.headers).get("apikey")).toBe("test-publishable-key");
    return Response.json([]);
  });
  vi.stubGlobal("fetch", fetch);
  expect((await mobileAccount(input("addresses"), "addresses")).status).toBe(401);
  const response = await mobileAccount(input("addresses", undefined, `Bearer ${token}`), "addresses");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ addresses: [] });
  expect(fetch).toHaveBeenCalledTimes(1);
});
