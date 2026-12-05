import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { mapConcurrent } from "./concurrent";
import { authenticateReportCron } from "./daily-report-cron-auth.server";
import { officialIotaTrainingAt } from "./iota-official-training";
import type { MinerRecord, RunInfo } from "./iota-types";
import { fetchUpstream, TTL } from "./iota-upstream.server";
import { watchDb } from "./watch-db";

export async function collectOfficialIotaTraining(
  hotkeys: readonly string[],
  request: typeof fetchUpstream = fetchUpstream,
  clock = Date.now,
) {
  if (!hotkeys.length) return { samples: [], failed: 0 };
  const runs = await request<{ runs: RunInfo[] }>("/runs", TTL.runs, false);
  if (!runs.data || runs.stale || runs.error) return { samples: [], failed: 1 };
  const active = runs.data.runs.filter((run) => run.state === "active");
  const rosters = await mapConcurrent(active, 3, (run) =>
    request<{ miners: MinerRecord[] }>(`/miners?run_id=${encodeURIComponent(run.run_id)}`, TTL.miners, false),
  );
  const now = clock();
  const wanted = new Set(hotkeys);
  const samples = rosters.flatMap((roster) => {
    if (!roster.data || roster.stale || roster.error) return [];
    return roster.data.miners.flatMap((miner) => {
      const at = wanted.has(miner.hotkey) ? officialIotaTrainingAt(miner, now) : null;
      return at === null ? [] : [{ hotkey: miner.hotkey, observed_at: new Date(at).toISOString() }];
    });
  });
  return { samples, failed: rosters.filter((list) => !list.data || list.stale || list.error).length };
}

export async function iotaOfficialTrainingCron(request: Request) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const denied = await authenticateReportCron(request);
  if (denied) return denied;
  try {
    const db = watchDb(supabaseAdmin);
    const targets = await db.rpc("watch_iota_official_training_targets");
    if (targets.error) throw targets.error;
    const { samples, failed } = await collectOfficialIotaTraining(targets.data);
    const result = await db.rpc("watch_iota_official_training_record", { p_samples: samples });
    if (result.error) throw result.error;
    return Response.json({ targets: targets.data.length, observations: samples.length, failed }, { status: failed ? 502 : 200 });
  } catch {
    return Response.json({ error: "iota_official_training_unavailable" }, { status: 503 });
  }
}
