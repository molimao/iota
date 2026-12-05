import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

it("returns only the owner's IOTA samples and ignores yesterday's training in a new heartbeat", async () => {
  const db = new PGlite();
  const owner = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('request.jwt.claim.sub',true)::uuid $$;
      CREATE TABLE watch_device_agents(device_id uuid,user_id uuid);
      CREATE TABLE watch_bindings(device_id uuid,user_id uuid,project text);
      CREATE TABLE watch_agent_history(device_id uuid,user_id uuid,sampled_at timestamptz,snapshot jsonb);`);
    await db.exec(readFileSync("supabase/migrations/20261205120000_iota_today_training.sql", "utf8"));
    await db.query("INSERT INTO watch_device_agents VALUES ($1,$1),($2,$2)", [owner, other]);
    await db.query("INSERT INTO watch_bindings VALUES ($1,$1,'iota'),($2,$2,'iota')", [owner, other]);
    const insert = (id: string, when: "now()" | "now()-interval '1 day'") => db.query(`
      INSERT INTO watch_agent_history SELECT $1,$1,now(),jsonb_build_object(
        'workerRunning',true,'trainingState',jsonb_build_object('phase','training','status','forward','observedAt',${when}))
    `, [id]);
    await insert(owner, "now()-interval '1 day'");
    await insert(other, "now()");
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [owner]);
    await db.exec("SET ROLE authenticated");
    const read = async () => (await db.query<{ data: unknown }>("SELECT watch_iota_today_training() AS data")).rows[0]?.data;
    expect(await read()).toEqual({ [owner]: { sampledAt: expect.any(Number), trainedAt: null } });
    await db.exec("RESET ROLE");
    await insert(owner, "now()");
    await db.exec("SET ROLE authenticated");
    expect(await read()).toEqual({ [owner]: { sampledAt: expect.any(Number), trainedAt: expect.any(Number) } });
  } finally {
    await db.close();
  }
}, 20000);
