import { createHmac } from "node:crypto";
export function feishuSender(
  env: Record<string, string | undefined>,
  channel: "PAYMENT" | "FLEET",
) {
  const webhook = env[`FEISHU_${channel}_WEBHOOK`];
  let url: URL;
  try {
    url = new URL(webhook ?? "");
  } catch {
    throw new Error("feishu_config_invalid");
  }
  if (
    url.origin !== "https://open.feishu.cn" ||
    !/^\/open-apis\/bot\/v2\/hook\/[0-9a-f-]{36}$/.test(url.pathname) ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    throw new Error("feishu_config_invalid");
  const secret = env[`FEISHU_${channel}_SIGNING_SECRET`];
  const keyword = env[`FEISHU_${channel}_KEYWORD`];
  if (
    (secret && (secret.length < 16 || secret.length > 256)) ||
    (keyword && (keyword.length > 40 || /[\r\n]/.test(keyword)))
  )
    throw new Error("feishu_config_invalid");
  return async (body: { msg_type: "text"; content: { text: string } }) => {
    if (keyword) body.content.text = keyword + "\n" + body.content.text;
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signed = secret
      ? {
          timestamp,
          sign: createHmac("sha256", timestamp + "\n" + secret)
            .update("")
            .digest("base64"),
        }
      : {};
    const response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, ...signed }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status >= 300 && response.status < 400) throw new Error("redirect");
    const text = await response.text();
    if (!response.ok || text.length > 8192 || JSON.parse(text)?.code !== 0)
      throw new Error("delivery");
  };
}
