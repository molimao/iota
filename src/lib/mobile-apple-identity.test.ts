import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { appleRevocationForDeletion, DeletionIdentityMismatch } from "./mobile-apple-identity.server";

const bundle = "site.iotahome.watch";
const nonce = "a".repeat(64);
const apple = "https://appleid.apple.com";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function wire(subject = "owner", validSignature = true) {
  const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = b64({ alg: "RS256", kid: "test-key" });
  const body = b64({ iss: apple, aud: bundle, sub: subject, exp: Math.floor(Date.now() / 1000) + 60,
    nonce: createHash("sha256").update(nonce).digest("hex") });
  const signature = validSignature ? sign("RSA-SHA256", Buffer.from(`${head}.${body}`), keys.privateKey).toString("base64url") : "AAAA";
  vi.stubEnv("IOTA_APPLE_LOGIN_SECRET", "fixture-secret");
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === apple + "/auth/token") {
      expect(Object.fromEntries(init?.body as URLSearchParams)).toEqual({
        client_id: bundle, client_secret: "fixture-secret", grant_type: "authorization_code", code: "fixture-code",
      });
      return Response.json({ id_token: `${head}.${body}.${signature}`, refresh_token: "fixture-refresh" });
    }
    if (url === apple + "/auth/keys") return Response.json({ keys: [{ ...keys.publicKey.export({ format: "jwk" }), kid: "test-key" }] });
    if (url === apple + "/auth/revoke") {
      expect(Object.fromEntries(init?.body as URLSearchParams)).toMatchObject({
        client_id: bundle, token: "fixture-refresh", token_type_hint: "refresh_token",
      });
      return new Response();
    }
    throw new Error("unexpected provider destination");
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

it("exchanges the fresh Apple authorization first and revokes only the verified owner's refresh token", async () => {
  const fetch = wire();
  const revoke = await appleRevocationForDeletion(bundle, "owner", "fixture-code", nonce);
  expect(fetch).toHaveBeenCalledTimes(2);
  await revoke();
  expect(fetch).toHaveBeenLastCalledWith(apple + "/auth/revoke", expect.anything());
});

it("does not revoke an unmatched Apple identity or accept an invalid signature", async () => {
  const wrong = wire("other");
  await expect(appleRevocationForDeletion(bundle, "owner", "fixture-code", nonce)).rejects.toBeInstanceOf(DeletionIdentityMismatch);
  expect(wrong).not.toHaveBeenCalledWith(apple + "/auth/revoke", expect.anything());
  const badSignature = wire("owner", false);
  await expect(appleRevocationForDeletion(bundle, "owner", "fixture-code", nonce)).rejects.toThrow("apple_identity_signature_failed");
  expect(badSignature).not.toHaveBeenCalledWith(apple + "/auth/revoke", expect.anything());
});
