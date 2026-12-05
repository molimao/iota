import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

it("keeps the owner's local completions after the worker stops and ignores yesterday's evidence", async () => {
  const db = new PGlite();
  const owner = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('request.jwt.claim.sub',true)::uuid $$;
      CREATE TABLE watch_device_agents(device_id uuid,user_id uuid,last_seen timestamptz,snapshot jsonb);
      CREATE TABLE watch_bindings(device_id uuid,user_id uuid,project text);
      CREATE TABLE watch_agent_history(device_id uuid,user_id uuid,sampled_at timestamptz,snapshot jsonb,
        bucket timestamptz,PRIMARY KEY(device_id,bucket));`);
    await db.exec(readFileSync("supabase/migrations/20261205120000_iota_today_training.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/20261205130000_iota_local_training_completion.sql", "utf8"));
    await db.exec(`CREATE TRIGGER watch_agent_history_capture AFTER INSERT OR UPDATE OF last_seen,snapshot ON watch_device_agents
      FOR EACH ROW EXECUTE FUNCTION watch_capture_agent_history();`);
    await db.query("INSERT INTO watch_device_agents(device_id,user_id) VALUES ($1,$1),($2,$2)", [owner, other]);
    await db.query("INSERT INTO watch_bindings VALUES ($1,$1,'iota'),($2,$2,'iota')", [owner, other]);
    const insert = (id: string, when: "now()" | "now()-interval '1 day'") => db.query(`
      UPDATE watch_device_agents SET last_seen=now(),snapshot=jsonb_build_object(
        'appRunning',true,'workerRunning',true,
        'iotaTrainingToday',jsonb_build_object('firstAt',${when},'lastAt',${when}),
        'trainingState',jsonb_build_object('phase','training','status','forward','observedAt',${when}))
      WHERE device_id=$1
    `, [id]);
    await insert(owner, "now()-interval '1 day'");
    await insert(other, "now()");
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [owner]);
    await db.exec("SET ROLE authenticated");
    const read = async () => (await db.query<{ data: unknown }>("SELECT watch_iota_today_training() AS data")).rows[0]?.data;
    expect(await read()).toEqual({ [owner]: { sampledAt: expect.any(Number), trainedAt: null } });
    await db.exec("RESET ROLE");
    const local = await db.query<{ completed: number }>(`
      UPDATE watch_device_agents SET last_seen=now(),snapshot=jsonb_build_object(
        'appRunning',false,'workerRunning',false,
        'iotaTrainingToday',jsonb_build_object('firstAt',now(),'lastAt',now()))
      WHERE device_id=$1 RETURNING floor(extract(epoch FROM last_seen)*1000)::bigint AS completed
    `, [owner]);
    const completed = local.rows[0]!.completed;
    const sample = await db.query<{ snapshot: { iotaTrainingToday: { lastAt: string } } }>(
      "SELECT snapshot FROM watch_agent_history WHERE device_id=$1 ORDER BY sampled_at DESC LIMIT 1", [owner]);
    expect(Date.parse(sample.rows[0]!.snapshot.iotaTrainingToday.lastAt)).toBe(completed);
    await db.exec("SET ROLE authenticated");
    expect(await read()).toEqual({ [owner]: { sampledAt: expect.any(Number), trainedAt: completed } });
  } finally {
    await db.close();
  }
}, 20000);
