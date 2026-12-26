import { createHash } from "node:crypto";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { feishuSender } from "./feishu-sender.server";
import { watchDb } from "./watch-db";

const pending = z.array(
  z.object({
    incident: z.string().uuid(),
    user_id: z.string().uuid(),
    affected: z.number().int().min(3),
    paired: z.number().int().positive(),
    started_at: z.string().datetime({ offset: true }),
  }),
);

export async function processFleetOutages(env: Record<string, string | undefined> = process.env) {
  const db = watchDb(supabaseAdmin);
  const enabled = env["FEISHU_FLEET_NOTIFICATIONS_ENABLED"] === "true";
  const result = await db.rpc("watch_fleet_tick", {
    p_now: new Date().toISOString(),
    p_ops: enabled,
  });
  if (result.error) throw new Error("fleet_check_failed");
  if (!enabled) return;
  const send = feishuSender(env, "FLEET");
  for (const item of pending.parse(result.data)) {
    const ref = createHash("sha256")
      .update("iota-watch-notify:" + item.user_id)
      .digest("hex")
      .slice(0, 12);
    const time = new Date(item.started_at).toLocaleString("zh-CN", {
      timeZone: "Asia/Hong_Kong",
      hour12: false,
    });
    await send({
      msg_type: "text",
      content: {
        text: [
          "IOTA Watch · 多台设备停止上报",
          `账号 ${ref}，共配对 ${item.paired} 台，其中 ${item.affected} 台已停报至少 10 分钟。`,
          `首台最后上报时间 ${time}（香港时间）`,
          "请先检查平台上报服务和其他账号，确认影响范围。",
        ].join("\n"),
      },
    });
    const sent = await db.rpc("watch_fleet_sent", { p_incident: item.incident });
    if (sent.error) throw new Error("fleet_delivery_unconfirmed");
  }
}
