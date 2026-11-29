import { withDeadline } from "./deadline";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { agentBeat, agentBindingManifest, agentCanUpdate, agentUpdateAvailable, redactAgentLog } from "./device-agent";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { watchDb } from "./watch-db";
import { idleXdsLease, xdsWalletAgentMessage } from "./idle-xds";
import { idleBntLeaseSettings } from "./idle-bnt";
const idleBntLease = z.object({
  settings: idleBntLeaseSettings,
  worker: z.string().regex(/^iota-[a-f0-9]{12}$/),
  seconds: z.number().int().min(1).max(45),
}).strict();
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });
async function body(request: Request, limit = 20000) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new Error("invalid");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid");
  const deadline = Date.now() + 12000;
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const v = await withDeadline(reader.read(), Math.max(0, deadline - Date.now()), "timeout");
      if (v.done) break;
      size += v.value.length;
      if (size > limit) throw new Error("invalid");
      chunks.push(v.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const bytes = new Uint8Array(size);
  let pos = 0;
  for (const c of chunks) {
    bytes.set(c, pos);
    pos += c.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}
/** Device credentials never appear in URLs or errors. No browser session can impersonate an agent. */
export async function deviceAgentHttp(request: Request) {
  if (request.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
  try {
    const path = new URL(request.url).pathname;
    if (path === "/api/device-agent/pair") {
      const { token } = z
        .object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })
        .strict()
        .parse(await body(request));
      const credential = randomBytes(32).toString("base64url");
      const r = await watchDb(supabaseAdmin).rpc("watch_agent_exchange", {
        p_action: "pair",
        p_hash: hash(token),
        p_payload: { credentialHash: hash(credential) },
      });
      if (r.error) return reply({ error: "pairing_expired_or_used" }, 401);
      return reply({ credential, interval: 15 });
    }
    if (path === "/api/device-agent/probe") {
      const auth = request.headers.get("authorization") ?? "";
      if (!/^Bearer [A-Za-z0-9_-]{43}$/.test(auth)) return reply({ error: "unauthorized" }, 401);
      z.object({}).strict().parse(await body(request));
      const r = await watchDb(supabaseAdmin).rpc("watch_agent_probe", { p_hash: hash(auth.slice(7)) });
      if (r.error) return r.error.message.includes("unauthorized")
        ? reply({ error: "unauthorized" }, 401)
        : reply({ error: "probe_unavailable" }, 503);
      return reply(r.data);
    }
    if (path === "/api/device-agent/xds-wallet") {
      const auth = request.headers.get("authorization") ?? "";
      if (!/^Bearer [A-Za-z0-9_-]{43}$/.test(auth)) return reply({ error: "unauthorized" }, 401);
      const data = xdsWalletAgentMessage.parse(await body(request, 131072));
      const result = await watchDb(supabaseAdmin).rpc("watch_xds_wallet_agent", { p_hash: hash(auth.slice(7)), p_payload: data });
      return result.error ? reply({ error: "wallet_sync_unavailable" }, 400) : reply(result.data);
    }
    if (path !== "/api/device-agent/heartbeat") return reply({ error: "not_found" }, 404);
    const auth = request.headers.get("authorization") ?? "";
    if (!/^Bearer [A-Za-z0-9_-]{43}$/.test(auth)) return reply({ error: "unauthorized" }, 401);
    const data = agentBeat.parse(await body(request));
    if (data.snapshot.platform === "win32" &&
        (data.snapshot.monitorOnly !== true || data.snapshot.idleBnt || data.snapshot.idleXds || data.snapshot.logs !== undefined))
      return reply({ error: "invalid_request" }, 400);
    if (data.snapshot.logs) data.snapshot.logs = redactAgentLog(data.snapshot.logs);
    const db = watchDb(supabaseAdmin);
    const credentialHash = hash(auth.slice(7));
    const r = await db.rpc("watch_agent_exchange", {
      p_action: "heartbeat",
      p_hash: credentialHash,
      p_payload: data,
    });
    if (r.error)
      return reply(
        { error: r.error.message.includes("rate_limited") ? "rate_limited" : "unauthorized" },
        r.error.message.includes("rate_limited") ? 429 : 401,
      );
    // Python 3.9 (shipped with macOS) accepts 3 or 6 fractional digits,
    // while Postgres omits trailing zeroes. Keep the existing agent wire format compatible.
    const result = r.data;
    if (result && typeof result === "object" && !Array.isArray(result)) {
      if (data.snapshot.idleBnt && data.snapshot.idleBnt.state !== "setup") {
        try {
          const lease = await withDeadline(
            Promise.resolve(db.rpc("watch_idle_bnt_lease", { p_hash: credentialHash })),
            1500,
            "idle_bnt_timeout",
          );
          const parsed = lease.error ? undefined : idleBntLease.safeParse(lease.data).data;
          if (parsed?.settings.whenClosed &&
              (data.snapshot.platform !== "darwin" || !agentCanUpdate(data.snapshot.version) ||
                agentUpdateAvailable(data.snapshot.version, "1.0.23"))) {
            delete parsed.settings.whenClosed;
          }
          result["idleBnt"] = parsed ?? null;
        } catch {
          result["idleBnt"] = null;
        }
      }
      if (data.snapshot.platform === "darwin" && data.snapshot.idleXds && data.snapshot.idleXds.state !== "setup") {
        try {
          const lease = await withDeadline(
            Promise.resolve(db.rpc("watch_idle_xds_lease", { p_hash: credentialHash })),
            1500, "idle_xds_timeout",
          );
          result["idleXds"] = lease.error ? null : (idleXdsLease.safeParse(lease.data).data ?? null);
        } catch {
          result["idleXds"] = null;
        }
      }
      if (data.snapshot.platform === "darwin" && data.snapshot.idleXds?.publicKey) {
        try {
          const task = await withDeadline(Promise.resolve(db.rpc("watch_xds_wallet_agent", {
            p_hash: credentialHash, p_payload: { action: "available", publicKey: data.snapshot.idleXds.publicKey },
          })), 1500, "xds_wallet_timeout");
          result["xdsWalletTask"] = !task.error && task.data === true;
        } catch { result["xdsWalletTask"] = false; }
      }
      if (data.adaptive) {
        try {
          const mode = await withDeadline(Promise.resolve(db.rpc("watch_agent_probe", { p_hash: credentialHash })), 1500, "probe_timeout");
          const parsed = z.object({ active: z.boolean() }).safeParse(mode.data);
          result["interval"] = !mode.error && parsed.success ? (parsed.data.active ? 10 : 60) : 15;
        } catch { result["interval"] = 15; }
      }
      if (data.requestBindings) {
        // Optional: a missing migration must not block an IOTA heartbeat/command.
        try {
          const manifest = await withDeadline(
            Promise.resolve(
              watchDb(supabaseAdmin).rpc("watch_agent_binding_manifest", {
                p_hash: hash(auth.slice(7)),
              }),
            ),
            1500,
            "manifest_timeout",
          );
          const parsed = agentBindingManifest.safeParse(manifest.data);
          result["bindings"] = !manifest.error && parsed.success ? parsed.data : [];
        } catch {
          result["bindings"] = [];
        }
      }
      const command = result["command"];
      if (
        command &&
        typeof command === "object" &&
        !Array.isArray(command) &&
        typeof command["expiresAt"] === "string"
      ) {
        command["expiresAt"] = new Date(command["expiresAt"]).toISOString();
      }
    }
    return reply(result);
  } catch {
    return reply({ error: "invalid_request" }, 400);
  }
}
