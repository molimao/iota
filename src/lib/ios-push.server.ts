import { createPrivateKey, sign } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { watchDb } from "./watch-db";
import type { SiteLocale } from "./site";

export const pushTopic = "site.iotahome.watch";

export function interruptionPush(locale: SiteLocale) {
  const copy: Record<SiteLocale, [string, string]> = {
    zh: ["设备中断提醒", "检测到设备异常。轻点查看设备状态。"],
    "zh-TW": ["裝置中斷提醒", "偵測到裝置異常。點一下查看裝置狀態。"],
    en: ["Device interruption", "A monitored device needs attention. Tap to check device status."],
    ja: ["デバイス中断通知", "監視中のデバイスに異常があります。タップしてデバイスの状態を確認してください。"],
    ko: ["기기 중단 알림", "모니터링 중인 기기에 이상이 있습니다. 탭하여 기기 상태를 확인하세요."],
  };
  const [title, body] = copy[locale];
  return { aps: { alert: { title, body }, sound: "default" }, kind: "iota_interruption" };
}

export function iosPushConfig(env: NodeJS.ProcessEnv) {
  const environment = env["IOTA_APNS_ENVIRONMENT"];
  const team = env["IOTA_APNS_TEAM_ID"];
  const keyID = env["IOTA_APNS_KEY_ID"];
  const pem = env["IOTA_APNS_PRIVATE_KEY"];
  if ((environment !== "sandbox" && environment !== "production") || !team || !keyID || !pem) return null;
  try {
    const key = createPrivateKey(pem.replace(/\\n/g, "\n"));
    return key.asymmetricKeyDetails?.namedCurve === "prime256v1" ? { environment, team, keyID, pem, key } as const : null;
  } catch { return null; }
}

type Config = NonNullable<ReturnType<typeof iosPushConfig>>;
let cached: { team: string; keyID: string; pem: string; issued: number; jwt: string } | undefined;

function providerToken(config: Config) {
  const issued = Math.floor(Date.now() / 1000);
  if (cached && cached.team === config.team && cached.keyID === config.keyID && cached.pem === config.pem &&
    issued - cached.issued < 45 * 60) return cached.jwt;
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = `${encode({ alg: "ES256", kid: config.keyID })}.${encode({ iss: config.team, iat: issued })}`;
  const signature = sign("sha256", Buffer.from(claims), { key: config.key, dsaEncoding: "ieee-p1363" });
  const jwt = `${claims}.${signature.toString("base64url")}`;
  cached = { team: config.team, keyID: config.keyID, pem: config.pem, issued, jwt };
  return jwt;
}

export async function sendInterruptionPush(config: Config, user: string, alertID: string, locale: SiteLocale) {
  const db = watchDb(supabaseAdmin);
  const rows = await db.from("watch_ios_push_devices").select("token").eq("user_id", user).eq("environment", config.environment);
  if (rows.error) throw new Error("ios_push_devices_unavailable");
  if (!rows.data.length) return;

  const { connect, constants } = await import("node:http2");
  const host = config.environment === "production" ? "api.push.apple.com" : "api.sandbox.push.apple.com";
  const session = connect(`https://${host}`);
  session.on("error", () => {});
  const payload = JSON.stringify(interruptionPush(locale));
  const authorization = `bearer ${providerToken(config)}`;
  try {
    const results = await Promise.allSettled(rows.data.map(async ({ token }) => {
      const result = await new Promise<{ status: number; reason?: string }>((resolve, reject) => {
        const stream = session.request({
          ":method": "POST", ":path": `/3/device/${token}`,
          authorization, "apns-topic": pushTopic, "apns-push-type": "alert",
          "apns-collapse-id": alertID, "apns-expiration": "0", "content-type": "application/json",
        });
        let status = 0;
        let reply = "";
        stream.setEncoding("utf8");
        stream.on("response", (headers) => { status = Number(headers[":status"]); });
        stream.on("data", (text: string) => { reply += text; });
        stream.on("error", reject);
        stream.on("end", () => {
          try { resolve({ status, reason: reply ? JSON.parse(reply).reason : undefined }); }
          catch { reject(new Error("ios_push_invalid_reply")); }
        });
        stream.setTimeout(5000, () => {
          stream.close(constants.NGHTTP2_CANCEL);
          reject(new Error("ios_push_timeout"));
        });
        stream.end(payload);
      });
      if (result.status === 410 || (result.status === 400 && result.reason === "BadDeviceToken")) {
        const removed = await db.from("watch_ios_push_devices").delete()
          .eq("user_id", user).eq("environment", config.environment).eq("token", token);
        if (removed.error) throw new Error("ios_push_cleanup_failed");
      } else if (result.status !== 200) throw new Error("ios_push_provider_failed");
    }));
    if (results.some(result => result.status === "rejected")) throw new Error("ios_push_provider_failed");
  } finally {
    session.destroy();
  }
}
