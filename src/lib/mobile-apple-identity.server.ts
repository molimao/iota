import { createHash, createPublicKey, verify } from "node:crypto";
import { z } from "zod";

const appleOrigin = "https://appleid.apple.com";
const segment = /^[A-Za-z0-9_-]+$/;

export class DeletionIdentityMismatch extends Error {}

export async function appleRevocationForDeletion(bundle: string, subject: string, authorizationCode: string, nonce: string) {
  const secret = process.env["IOTA_APPLE_LOGIN_SECRET"];
  if (!secret) throw new Error("apple_identity_not_configured");
  const base = { client_id: bundle, client_secret: secret };
  const request = (path: string, fields: Record<string, string>) => fetch(appleOrigin + path, {
    method: "POST", body: new URLSearchParams({ ...base, ...fields }),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    redirect: "error", signal: AbortSignal.timeout(12_000),
  });
  const response = await request("/auth/token", { grant_type: "authorization_code", code: authorizationCode });
  if (!response.ok) {
    if (response.status === 400 && (await response.json().catch(() => null))?.error === "invalid_grant") {
      throw new DeletionIdentityMismatch();
    }
    throw new Error("apple_identity_exchange_failed");
  }
  const tokens = z.object({ id_token: z.string(), refresh_token: z.string().min(1).max(4096) }).parse(await response.json());
  const [header, claims, signature] = tokens.id_token.split(".");
  if (!header || !claims || !signature || ![header, claims, signature].every(part => segment.test(part))) {
    throw new Error("apple_identity_invalid");
  }
  const { kid } = z.object({ alg: z.literal("RS256"), kid: z.string() })
    .parse(JSON.parse(Buffer.from(header, "base64url").toString()));
  const identity = z.object({
    iss: z.literal(appleOrigin), aud: z.literal(bundle), sub: z.string(), nonce: z.string(), exp: z.number().int(),
  }).parse(JSON.parse(Buffer.from(claims, "base64url").toString()));
  const keysResponse = await fetch(appleOrigin + "/auth/keys", { redirect: "error", signal: AbortSignal.timeout(12_000) });
  if (!keysResponse.ok) throw new Error("apple_identity_keys_failed");
  const { keys } = z.object({ keys: z.array(z.object({ kid: z.string(), kty: z.string(),
    n: z.string().optional(), e: z.string().optional() })) }).parse(await keysResponse.json());
  const key = keys.find(k => k.kid === kid && k.kty === "RSA" && k.n && k.e);
  if (!key || !verify("RSA-SHA256", Buffer.from(`${header}.${claims}`),
    createPublicKey({ key: { kty: "RSA", n: key.n!, e: key.e! }, format: "jwk" }),
    Buffer.from(signature, "base64url"))) throw new Error("apple_identity_signature_failed");
  const expectedNonce = createHash("sha256").update(nonce).digest("hex");
  if (identity.exp <= Math.floor(Date.now() / 1000) || identity.sub !== subject || identity.nonce !== expectedNonce) {
    throw new DeletionIdentityMismatch();
  }
  return async () => {
    const revoked = await request("/auth/revoke", { token: tokens.refresh_token, token_type_hint: "refresh_token" });
    if (!revoked.ok) throw new Error("apple_identity_revoke_failed");
  };
}
