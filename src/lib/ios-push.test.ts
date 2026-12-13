import { generateKeyPairSync, verify } from "node:crypto";
import { EventEmitter } from "node:events";
import { expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ request: vi.fn(), select: vi.fn(), remove: vi.fn(), connect: vi.fn(), destroy: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("./watch-db", () => ({ watchDb: () => ({ from: () => ({ select: state.select, delete: state.remove }) }) }));
vi.mock("node:http2", () => ({ connect: state.connect, constants: { NGHTTP2_CANCEL: 8 } }));

import { interruptionPush, iosPushConfig, sendInterruptionPush } from "./ios-push.server";

it("generates the simulator payload from the same production copy", () => {
  expect(interruptionPush("zh")).toEqual({
    aps: { alert: { title: "设备中断提醒", body: "检测到设备异常。轻点查看设备状态。" }, sound: "default" },
    kind: "iota_interruption",
  });
  expect(iosPushConfig({ IOTA_APNS_ENVIRONMENT: "sandbox" })).toBeNull();
});

it("signs the sandbox push, addresses the opted-in device, and removes an invalid token", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const config = iosPushConfig({
    IOTA_APNS_ENVIRONMENT: "sandbox", IOTA_APNS_KEY_ID: "test-key", IOTA_APNS_TEAM_ID: "test-team",
    IOTA_APNS_PRIVATE_KEY: privateKey.export({ format: "pem", type: "pkcs8" }).toString(),
  })!;
  const token = "a1".repeat(32);
  const env = vi.fn().mockResolvedValue({ error: null, data: [{ token }] });
  const owner = vi.fn().mockReturnValue({ eq: env });
  state.select.mockReturnValue({ eq: owner });
  const deleteToken = vi.fn().mockResolvedValue({ error: null });
  state.remove.mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: deleteToken }) }) });
  state.connect.mockReturnValue({ on: vi.fn(), request: state.request, destroy: state.destroy });
  state.request.mockImplementation(() => {
    const stream = new EventEmitter();
    return Object.assign(stream, {
      setEncoding: vi.fn(), setTimeout: vi.fn(),
      end(content: string) {
        expect(JSON.parse(content)).toEqual(interruptionPush("zh"));
        stream.emit("response", { ":status": 410 });
        stream.emit("data", '{"reason":"Unregistered"}');
        stream.emit("end");
      },
    });
  });
  await sendInterruptionPush(config, "user-a", "alert-1", "zh");
  expect(owner).toHaveBeenCalledWith("user_id", "user-a");
  expect(env).toHaveBeenCalledWith("environment", "sandbox");
  expect(state.connect).toHaveBeenCalledWith("https://api.sandbox.push.apple.com");
  const headers = state.request.mock.calls[0]?.[0];
  expect(headers).toMatchObject({ ":method": "POST", ":path": `/3/device/${token}`, "apns-topic": "site.iotahome.watch",
    "apns-push-type": "alert", "apns-collapse-id": "alert-1" });
  const [header, claims, signature] = headers.authorization.slice(7).split(".");
  expect(JSON.parse(Buffer.from(header, "base64url").toString())).toMatchObject({ alg: "ES256", kid: "test-key" });
  expect(JSON.parse(Buffer.from(claims, "base64url").toString()).iss).toBe("test-team");
  expect(verify("sha256", Buffer.from(`${header}.${claims}`), { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url"))).toBe(true);
  expect(deleteToken).toHaveBeenCalledWith("token", token);
  expect(state.destroy).toHaveBeenCalled();
});
