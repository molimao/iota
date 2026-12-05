import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import { iotaOfficialTrainingSummary } from "./iota-official-training";

it("remembers official work without an Agent, scopes it to saved IDs and drops yesterday at Hong Kong midnight", async () => {
  const db = new PGlite();
  const owner = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('request.jwt.claim.sub',true)::uuid $$;
      CREATE TABLE watch_bindings(user_id uuid,project text,identifier text);`);
    await db.exec(readFileSync("supabase/migrations/20261205150000_iota_official_training.sql", "utf8"));
    await db.query(`INSERT INTO watch_bindings VALUES ($1,'iota','shared'),($2,'iota','shared'),
     ($1,'iota','mine'),($2,'iota','theirs'),($2,'bnt','untracked')`, [owner, other]);
    await db.exec(`INSERT INTO watch_iota_official_training
      SELECT (now() AT TIME ZONE 'Asia/Hong_Kong')::date-1,'mine',now()-interval '1 day',now()-interval '1 day'`);
    await db.exec("SET ROLE service_role");
    const targets = await db.query<{ ids: string[] }>("SELECT watch_iota_official_training_targets() AS ids");
    expect(targets.rows[0]?.ids.sort()).toEqual(["mine", "shared", "theirs"]);
    await db.exec(`SELECT watch_iota_official_training_record((
      SELECT jsonb_agg(jsonb_build_object('hotkey',hotkey,'observed_at',observed_at))
      FROM (VALUES
        ('mine',now()),('mine',date_trunc('day',now() AT TIME ZONE 'Asia/Hong_Kong') AT TIME ZONE 'Asia/Hong_Kong'),
        ('shared',now()),('theirs',now()),('untracked',now()),('mine',now()-interval '1 day'),
        ('mine',now()+interval '1 minute')
      ) AS entries(hotkey,observed_at)
    ));`);
    // Queued devices and failed reads don't emit any positive samples on later polls.
    await db.exec("SELECT watch_iota_official_training_record('[]'::jsonb)");
    await db.exec("RESET ROLE");
    const stale = await db.query<{ count: number }>(`
      SELECT count(*)::integer AS count FROM watch_iota_official_training
      WHERE day <> (now() AT TIME ZONE 'Asia/Hong_Kong')::date OR hotkey='untracked'`);
    expect(stale.rows[0]?.count).toBe(0);
    const read = async (userId: string) => {
      await db.exec("RESET ROLE");
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [userId]);
      await db.exec("SET ROLE authenticated");
      return (await db.query<{ today: Record<string, unknown> }>(
        "SELECT watch_iota_official_training_today() AS today",
      )).rows[0]!.today;
    };
    const today = await read(owner);
    expect(Object.keys(today).sort()).toEqual(["mine", "shared"]);
    const mine = iotaOfficialTrainingSummary.parse(today["mine"]);
    const first = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Hong_Kong", timeStyle: "medium", hourCycle: "h23" })
      .format(new Date(mine.firstAt));
    expect(first).toBe("00:00:00");
    expect(Date.parse(mine.lastAt)).toBeGreaterThanOrEqual(Date.parse(mine.firstAt));
    expect(Object.keys(await read(other)).sort()).toEqual(["shared", "theirs"]);
    await expect(db.exec("SELECT watch_iota_official_training_record('[]'::jsonb)")).rejects.toThrow("permission denied");
    await db.exec("RESET ROLE; SET ROLE anon");
    await expect(db.exec("SELECT watch_iota_official_training_today()")).rejects.toThrow("permission denied");
  } finally {
    await db.close();
  }
}, 20_000);
