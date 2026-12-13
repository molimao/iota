import { createPrivateKey, sign } from "node:crypto";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { paidAccess } from "./plans";
import { isAvailableProject, record } from "./projects";
import { discreteAddressKeys } from "./discrete";
import { validBinding, type FleetProject } from "./fleet";
import { validBntAddress } from "./bnt";
import { isPoolProject, poolProvider, validPoolProvider } from "./pool-projects";
import { workerSamplesSchema } from "./bnt-worker-history";
import { watchDb } from "./watch-db";
import { appleRevocationForDeletion, DeletionIdentityMismatch } from "./mobile-apple-identity.server";

export const IOS_BUNDLE = "site.iotahome.watch";
export const IOS_PRODUCTS = [`${IOS_BUNDLE}.pro.monthly`, `${IOS_BUNDLE}.pro.yearly`] as const;
const redirect = "iotawatch://auth/callback";
const uuid = z.string().uuid();
const verifier = z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/);
const transactionID = z.string().regex(/^\d{1,21}$/);
const jwt = z.string().regex(/^[\w-]+\.[\w-]+\.[\w-]+$/).max(50_000);
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
const fail = (status: number) => json({ error: ({ 400: "invalid_request", 401: "sign_in_required", 403: "account_mismatch", 404: "not_found", 405: "method_not_allowed" } as Record<number, string>)[status] ?? "unavailable" }, status);
const appleLoginEnabled = () => process.env["IOTA_APPLE_LOGIN_ENABLED"] === "true";

function authConfig() {
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("auth_not_configured");
  return { url, key };
}

async function authRequest(path: string, token?: string, body?: unknown) {
  const { url, key } = authConfig();
  const headers = new Headers({ apikey: key });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  return fetch(new URL(`/auth/v1/${path}`, url), {
    method: body === undefined ? "GET" : "POST", headers,
    body: body === undefined ? null : JSON.stringify(body),
    redirect: "error", signal: AbortSignal.timeout(12_000),
  });
}

async function exchange(grant: string, payload: Record<string, string>, retry = false) {
  const response = await authRequest(`token?grant_type=${grant}`, undefined, payload);
  if (!response.ok) return fail(response.status >= 500 || response.status === 429 ? 503 : retry ? 401 : 400);
  const { access_token, refresh_token } = z.object({ access_token: jwt, refresh_token: z.string().min(1) }).parse(await response.json());
  return json({ access_token, refresh_token });
}

function storeConfig() {
  const issuer = process.env["IOTA_APP_STORE_ISSUER_ID"];
  const kid = process.env["IOTA_APP_STORE_KEY_ID"];
  const pem = process.env["IOTA_APP_STORE_PRIVATE_KEY"];
  const notifyKey = process.env["IOTA_APP_STORE_NOTIFICATION_KEY"];
  const environment = process.env["IOTA_APP_STORE_ENVIRONMENT"];
  if (!issuer || !kid || !pem || !notifyKey?.match(/^[a-f0-9]{64}$/i) || (environment !== "Production" && environment !== "Sandbox")) return null;
  if (environment === "Sandbox" && process.env["IOTA_APP_STORE_SANDBOX_DATABASE"] !== "true") return null;
  try {
    const key = createPrivateKey(pem.replace(/\\n/g, "\n"));
    return key.asymmetricKeyDetails?.namedCurve === "prime256v1" ? { issuer, kid, key, environment, notifyKey } as const : null;
  } catch { return null; }
}

function payload(signed: string) {
  return record(JSON.parse(Buffer.from(jwt.parse(signed).split(".")[1]!, "base64url").toString("utf8")));
}

const appleTransaction = z.object({
  bundleId: z.literal(IOS_BUNDLE),
  productId: z.enum(IOS_PRODUCTS),
  type: z.literal("Auto-Renewable Subscription"),
  appAccountToken: uuid.transform((v) => v.toLowerCase()),
  inAppOwnershipType: z.literal("PURCHASED"),
  originalTransactionId: transactionID,
  transactionId: transactionID,
  expiresDate: z.number().int().positive(),
  purchaseDate: z.number().int().positive(),
  signedDate: z.number().int().positive(),
  revocationDate: z.number().int().positive().optional(),
});

// Client and notification JWS values provide an ID only. Entitlement fields must come from Apple's HTTPS response.
async function appleStatus(id: string, config: NonNullable<ReturnType<typeof storeConfig>>) {
  const timestamp = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: config.kid, typ: "JWT" })).toString("base64url");
  const claims = Buffer.from(JSON.stringify({ iss: config.issuer, iat: timestamp, exp: timestamp + 240, aud: "appstoreconnect-v1", bid: IOS_BUNDLE })).toString("base64url");
  const encoded = `${header}.${claims}`;
  const signature = sign("sha256", Buffer.from(encoded), { key: config.key, dsaEncoding: "ieee-p1363" });
  const host = config.environment === "Production" ? "api.storekit.apple.com" : "api.storekit-sandbox.apple.com";
  const response = await fetch(`https://${host}/inApps/v1/subscriptions/${id}`, {
    headers: { Authorization: `Bearer ${encoded}.${signature.toString("base64url")}` },
    redirect: "error", signal: AbortSignal.timeout(12_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("apple_unavailable");
  const data = z.object({ bundleId: z.literal(IOS_BUNDLE), environment: z.literal(config.environment), data: z.array(z.object({
    lastTransactions: z.array(z.object({ originalTransactionId: transactionID, status: z.number().int(),
      signedTransactionInfo: jwt, signedRenewalInfo: jwt.optional() })),
  })) }).parse(await response.json());
  return data.data.flatMap((group) => group.lastTransactions);
}

export function appleEntitlement(entry: { originalTransactionId: string; status: number; signedTransactionInfo: string; signedRenewalInfo?: string | undefined }) {
  const t = appleTransaction.parse(payload(entry.signedTransactionInfo));
  if (t.originalTransactionId !== entry.originalTransactionId) throw new Error("apple_transaction_mismatch");
  const renewal = entry.signedRenewalInfo ? payload(entry.signedRenewalInfo) : {};
  const grace = z.number().int().positive().safeParse(renewal["gracePeriodExpiresDate"]);
  const signed = z.number().int().positive().safeParse(renewal["signedDate"]);
  const active = t.revocationDate === undefined && (entry.status === 1 || (entry.status === 4 && grace.success));
  return {
    user: t.appAccountToken, original: t.originalTransactionId, purchaseDate: t.purchaseDate,
    signedDate: Math.max(t.signedDate, signed.success ? signed.data : 0),
    end: active ? new Date(entry.status === 4 && grace.success ? grace.data : t.expiresDate).toISOString() : null,
  };
}

async function persistApple(row: ReturnType<typeof appleEntitlement>) {
  const { error } = await watchDb(supabaseAdmin).rpc("watch_apply_apple_subscription", {
    p_user: row.user, p_original: row.original, p_purchased: row.purchaseDate, p_signed: row.signedDate, p_end: row.end,
  });
  if (error) throw new Error("apple_sync_failed");
}

const userIdentity = z.object({
  id: uuid,
  email: z.string().nullish(),
  app_metadata: z.object({ provider: z.string().optional() }).optional(),
  identities: z.array(z.object({ provider: z.string(), identity_data: z.object({ sub: z.string().optional() }).nullish() })).optional(),
});
type MobileUser = z.infer<typeof userIdentity>;

function usesApple(user: MobileUser) {
  return user.app_metadata?.provider === "apple" || user.identities?.some(identity => identity.provider === "apple") === true;
}

const deletionProof = z.discriminatedUnion("provider", [
  z.object({ confirm: z.literal("delete"), provider: z.literal("google"), code: uuid, verifier }),
  z.object({ confirm: z.literal("delete"), provider: z.literal("apple"), code: z.string().min(8).max(4096), nonce: verifier }),
]);

async function deleteAccount(user: MobileUser, body: unknown) {
  const proof = deletionProof.parse(body);
  let revokeApple: (() => Promise<void>) | undefined;
  if (usesApple(user)) {
    const subject = user.identities?.find(identity => identity.provider === "apple")?.identity_data?.sub;
    if (proof.provider !== "apple") return fail(403);
    if (!subject) return fail(503);
    try {
      revokeApple = await appleRevocationForDeletion(IOS_BUNDLE, subject, proof.code, proof.nonce);
    } catch (error) {
      if (error instanceof DeletionIdentityMismatch) return fail(403);
      return fail(503);
    }
  } else {
    if (proof.provider !== "google") return fail(403);
    const fresh = await authRequest("token?grant_type=pkce", undefined, { auth_code: proof.code, code_verifier: proof.verifier });
    if (!fresh.ok) return fail(fresh.status === 400 || fresh.status === 401 ? 403 : 503);
    const credentials = z.object({ access_token: jwt }).parse(await fresh.json());
    const who = await authRequest("user", credentials.access_token);
    if (!who.ok) return fail(503);
    if (userIdentity.parse(await who.json()).id !== user.id) return fail(403);
  }
  const { cancelWebBillingForAccountDeletion } = await import("./billing.server");
  await cancelWebBillingForAccountDeletion(user.id);
  await revokeApple?.();
  const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id, false);
  if (error) return fail(503);
  return json({});
}

async function profile(user: MobileUser) {
  const { data, error } = await watchDb(supabaseAdmin).from("watch_billing").select("status,period_end,subscription_source")
    .eq("user_id", user.id).maybeSingle();
  if (error) throw new Error("account_read_failed");
  const periodEnd = data?.period_end ? Date.parse(data.period_end) : null;
  const pro = paidAccess(data?.status ?? null, periodEnd);
  return json({ id: user.id, email: user.email ?? null, pro, source: pro ? data?.subscription_source ?? "web" : null,
    periodEnd, purchaseReady: !!storeConfig(), deletionProvider: usesApple(user) ? "apple" : "google" });
}

export function mobileAddressList(input: unknown) {
  const rows = z.array(z.object({ project: z.string(), address: z.string(), provider: z.string().nullable(), name: z.string() })).parse(input);
  const unique = new Map<string, { watch: { project: string; address: string; provider?: string }; name: string }>();
  for (const row of rows) {
    const { project, address, name } = row;
    if (!isAvailableProject(project) || project === "ionet" || project === "vast" ||
        !(project === "xds" ? discreteAddressKeys(address) : validBinding(project as FleetProject, address))) continue;
    let provider: string | undefined;
    if (project === "prl" || project === "tsc" || (project === "quantus" && row.provider !== null)) {
      provider = row.provider ?? poolProvider(project);
      if (!validPoolProvider(project, provider)) continue;
    } else if (row.provider && (!isPoolProject(project) || !validPoolProvider(project, row.provider))) continue;
    const key = `${project}:${provider ?? ""}:${address}`;
    if (!unique.has(key)) unique.set(key, { watch: { project, address, ...(provider ? { provider } : {}) }, name });
  }
  return [...unique.values()];
}

export async function mobileAccount(request: Request, route: string) {
  if (request.method !== (route === "account" || route === "addresses" || route === "auth/options" ? "GET" : "POST")) return fail(405);
  try {
    let body: Record<string, unknown> = {};
    if (request.method === "POST") {
      const raw = await request.text();
      if (raw.length > 95_000) return fail(400);
      try { body = record(JSON.parse(raw)); } catch { return fail(400); }
    }
    switch (route) {
      case "auth/options":
        return json({ apple: appleLoginEnabled() });
      case "auth/google": {
        const challenge = z.string().regex(/^[\w-]{43}$/).parse(body["challenge"]);
        const publicOrigin = process.env["IOTA_MOBILE_AUTH_PUBLIC_ORIGIN"] || process.env["VITE_SUPABASE_URL"] || authConfig().url;
        const url = new URL("/auth/v1/authorize", publicOrigin);
        const isolatedLoopback = process.env["IOTA_MOBILE_QA_LOOPBACK"] === "true"
          && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
        if ((url.protocol !== "https:" && !isolatedLoopback) || url.username || url.password) throw new Error("mobile_auth_public_origin_not_configured");
        url.search = new URLSearchParams({ provider: "google", redirect_to: redirect, code_challenge: challenge, code_challenge_method: "s256" }).toString();
        if (body["intent"] === "delete") url.searchParams.set("prompt", "select_account");
        return json({ url: url.href });
      }
      case "auth/exchange":
        return await exchange("pkce", { auth_code: uuid.parse(body["code"]), code_verifier: verifier.parse(body["verifier"]) });
      case "auth/apple":
        if (!appleLoginEnabled()) return fail(503);
        return await exchange("id_token", { provider: "apple", id_token: jwt.parse(body["token"]), nonce: verifier.parse(body["nonce"]) });
      case "auth/refresh":
        return await exchange("refresh_token", { refresh_token: z.string().min(1).max(4096).parse(body["refreshToken"]) }, true);
    }
    if (route.startsWith("apple/notify/")) {
      const config = storeConfig();
      if (!config || route !== `apple/notify/${config.notifyKey}`) return fail(404);
      const envelope = payload(jwt.parse(body["signedPayload"]));
      if (envelope["notificationType"] === "TEST") return json({});
      const data = record(envelope["data"]);
      const hint = payload(jwt.parse(data["signedTransactionInfo"]));
      const original = transactionID.parse(hint["originalTransactionId"]);
      const latest = (await appleStatus(original, config))?.find((entry) => entry.originalTransactionId === original);
      if (!latest) return fail(503);
      await persistApple(appleEntitlement(latest));
      return json({});
    }
    const token = jwt.safeParse(request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1]);
    if (!token.success) return fail(401);
    if (route === "auth/logout") {
      const response = await authRequest("logout?scope=local", token.data, {});
      return response.ok ? json({}) : fail(response.status >= 500 ? 503 : 401);
    }
    if (route === "addresses") {
      const { url, key } = authConfig();
      const reply = await fetch(new URL("/rest/v1/rpc/watch_mobile_addresses", url), {
        method: "POST", body: "{}", headers: { apikey: key, Authorization: `Bearer ${token.data}`, "Content-Type": "application/json" },
        redirect: "error", signal: AbortSignal.timeout(12_000),
      });
      if (!reply.ok) return fail(reply.status === 401 ? 401 : 503);
      return json({ addresses: mobileAddressList(await reply.json()) });
    }
    if (route === "bnt/worker-history") {
      const address = z.object({ address: z.string() }).parse(body).address;
      if (!validBntAddress(address)) return fail(400);
      const { url, key } = authConfig();
      const reply = await fetch(new URL("/rest/v1/rpc/watch_bnt_worker_history_read", url), {
        method: "POST",
        body: JSON.stringify({ p_address: address }),
        headers: { apikey: key, Authorization: `Bearer ${token.data}`, "Content-Type": "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(12_000),
      });
      if (!reply.ok) return fail(reply.status === 401 ? 401 : 503);
      return json({ samples: workerSamplesSchema.parse(await reply.json()) });
    }
    const me = await authRequest("user", token.data);
    if (!me.ok) return fail(me.status >= 500 || me.status === 429 ? 503 : 401);
    const user = userIdentity.parse(await me.json());
    if (route === "account") return await profile(user);
    if (route === "account/delete") return await deleteAccount(user, body);
    if (route === "push/register" || route === "push/unregister") {
      const device = z.object({
        token: z.string().regex(/^(?:[0-9a-f]{2}){16,128}$/),
        environment: z.enum(["sandbox", "production"]),
      }).parse(body);
      const devices = watchDb(supabaseAdmin).from("watch_ios_push_devices");
      const write = route === "push/register"
        ? await devices.upsert({ ...device, user_id: user.id }, { onConflict: "token,environment" })
        : await devices.delete().eq("token", device.token).eq("environment", device.environment).eq("user_id", user.id);
      if (write.error) {
        console.error("iOS push registration unavailable", write.error.code);
        return fail(503);
      }
      if (route === "push/register") {
        // Directly enable interruption monitoring in the App without requiring the user to visit the website first.
        try {
          const { url, key } = authConfig();
          const rpcHeaders = { apikey: key, Authorization: `Bearer ${token.data}`, "Content-Type": "application/json" };
          const statusRes = await fetch(new URL("/rest/v1/rpc/watch_pro_status", url), {
            method: "POST", body: "{}", headers: rpcHeaders, redirect: "error", signal: AbortSignal.timeout(8_000),
          });
          if (statusRes.ok) {
            const current = record(await statusRes.json().catch(() => ({})));
            if (current["eligible"] === true && current["alerts"] !== true) {
              await fetch(new URL("/rest/v1/rpc/watch_set_pro_preferences", url), {
                method: "POST",
                body: JSON.stringify({
                  p_alerts: true,
                  p_monthly: current["monthly"] === true,
                  p_locale: typeof current["locale"] === "string" ? current["locale"] : "zh",
                }),
                headers: rpcHeaders,
                redirect: "error",
                signal: AbortSignal.timeout(8_000),
              });
            }
          }
        } catch {
          // Non-fatal: APNs token is registered; pro-tools RPC may be absent in minimal QA fixtures.
        }
      }
      return json({});
    }

    if (route === "subscription") {
      const config = storeConfig();
      if (!config) return fail(503);
      const hint = payload(jwt.parse(body["signedTransaction"]));
      const id = transactionID.parse(hint["transactionId"]);
      const original = transactionID.parse(hint["originalTransactionId"]);
      const latest = (await appleStatus(id, config))?.find((entry) => entry.originalTransactionId === original);
      if (!latest) return fail(400);
      const row = appleEntitlement(latest);
      if (row.user !== user.id.toLowerCase()) return fail(403);
      await persistApple(row);
      return await profile(user);
    }
    return fail(404);
  } catch (error) {
    return fail(error instanceof SyntaxError || error instanceof z.ZodError ? 400 : 503);
  }
}
