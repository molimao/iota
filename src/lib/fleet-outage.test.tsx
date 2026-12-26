import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { FleetOutageNotice } from "../components/fleet-outage-notice";
import { stoppedTogether } from "./fleet-outage";
import { renderFleetOutage } from "./pro-email";
import { LOCALES, ORIGIN } from "./site";

const now = Date.parse("2026-12-26T03:00:00Z");
const time = (minutesAgo: number) => new Date(now - minutesAgo * 60000).toISOString();
const users = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];

it("lists the affected devices and drops the warning on recovery, missing samples or unrelated outages", () => {
  const devices = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: "Mac " + i }));
  const agents = new Map(
    devices.map(({ id }, i) => [
      id,
      { lastSeen: [time(25), time(20), time(10), time(9), null, time(500)][i]! },
    ]),
  );
  const props = { devices, agents, now, locale: "zh" as const };
  const html = renderToStaticMarkup(<FleetOutageNotice {...props} />);
  expect(html).toContain("3 台设备集中停止上报");
  expect(html).toContain("Mac 2");
  expect(html).not.toContain("Mac 5");
  expect(stoppedTogether(devices, agents, now - 1)).toHaveLength(0);
  agents.set("2", { lastSeen: time(0) });
  expect(renderToStaticMarkup(<FleetOutageNotice {...props} />)).toBe("");
  expect(stoppedTogether(devices, new Map(), now)).toEqual([]);
});

it("renders the fleet count, time, device link and unsubscribe action in every language", () => {
  for (const locale of LOCALES) {
    const url = ORIGIN + "/api/pro/unsubscribe?token=example";
    const mail = renderFleetOutage(12, time(22), locale, url);
    expect(mail.subject).toContain("12");
    expect(mail.text).toContain("UTC+8");
    expect(mail.html).toContain("/" + locale + "/devices");
    expect(mail.html).toContain(url);
  }
});

it("groups by owner, respects consent, retries ops delivery, and checks for recovery before sending", async () => {
  const db = new PGlite();
  const scalar = async (sql: string, args: unknown[] = []) =>
    (await db.query<{ v: any }>(sql, args)).rows[0]!.v;
  const tick = (at: number) => scalar("select watch_fleet_tick($1,true) as v", [time(at)]);
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,deleted_at timestamptz);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT null::uuid$$;
 GRANT USAGE ON SCHEMA public,auth TO authenticated,service_role,anon;`);
    for (const file of [
      "20260912082005_6a930f9e-e1ba-4207-ab6f-856139f2ec92.sql",
      "20261005130000_fleet_and_billing.sql",
      "20261006190000_compute_projects.sql",
      "20261006200000_platform_connections.sql",
      "20261010180000_daily_reports.sql",
      "20261011120000_pro_tools.sql",
      "20261014210000_device_agents.sql",
      "20261027170000_pro_hundred_devices.sql",
      "20261226150000_fleet_outage.sql",
      "20261226151000_fleet_outage_active_only.sql",
    ])
      await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
    for (const [i, u] of users.entries()) {
      await db.query("insert into auth.users values($1,$2,now(),null)", [
        u,
        i + "@example.invalid",
      ]);
      await db.query(
        "insert into watch_billing(user_id,status,period_end) values ($1,'active',now()+interval '90 days')",
        [u],
      );
      await db.query(
        "insert into watch_pro_preferences(user_id,alerts,locale,recipient) values($1,$2,'zh',$3)",
        [u, i === 0, i + "@example.invalid"],
      );
      for (const age of [26, 20, 15, 10, 3, 500]) {
        const device = crypto.randomUUID();
        await db.query("insert into watch_devices(id,user_id,name) values($1,$2,$3)", [
          device,
          u,
          "mac" + age,
        ]);
        await db.query(
          "insert into watch_device_agents(user_id,device_id,credential_hash,last_seen) values($1,$2,$3,$4)",
          [u, device, device.padEnd(64, "0"), time(age)],
        );
      }
    }
    await db.exec("SET ROLE authenticated");
    await expect(tick(0)).rejects.toThrow(/permission denied/);
    await db.exec("RESET ROLE; SET ROLE service_role");
    expect(await tick(0)).toHaveLength(2);
    expect(await tick(-1)).toEqual([]);
    const retry = await tick(-2);
    expect(retry).toHaveLength(2);
    for (const item of retry) {
      expect(item.affected).toBe(3);
      await db.query("select watch_fleet_sent($1)", [item.incident]);
    }
    expect(await tick(-7)).toEqual([]);
    await db.exec("RESET ROLE");
    expect(await scalar("select count(*)::int as v from watch_pro_tasks where kind='alert'")).toBe(
      1,
    );
    const job = await scalar("select watch_pro_worker('claim',$1) as v", [
      JSON.stringify({ now: time(-7) }),
    ]);
    expect(job.user_id).toBe(users[0]);
    const canSend = () =>
      scalar("select watch_pro_worker('can_send',$1) as v", [
        JSON.stringify({ id: job.id, lease: job.lease, now: time(-7) }),
      ]);
    expect(await canSend()).toBe(true);
    await db.query("update watch_pro_preferences set alerts=false where user_id=$1", [users[0]]);
    expect(await canSend()).toBe(false);
    await db.query("update watch_pro_preferences set alerts=true where user_id=$1", [users[0]]);
    await db.query("update watch_device_agents set last_seen=$1 where user_id=$2", [
      time(-7),
      users[0],
    ]);
    expect(await canSend()).toBe(false);
    expect(await tick(-8)).toEqual([]);
    expect(await tick(-17)).toHaveLength(1);
  } finally {
    await db.close();
  }
}, 90000);
