import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { readAlertAgents } from "./pro-alert-agents.server";

function query(result: object) {
  const value = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    gte: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    abortSignal: vi.fn().mockResolvedValue(result),
  };
  value.select.mockReturnValue(value);
  value.eq.mockReturnValue(value);
  value.in.mockReturnValue(value);
  value.gte.mockReturnValue(value);
  value.order.mockReturnValue(value);
  value.limit.mockReturnValue(value);
  return value;
}

function fixture(result: object, history: object = { error: null, data: [] as object[] }) {
  const queries = [query(result), query(history)];
  let call = 0;
  const from = vi.fn().mockImplementation(() => queries[call++]);
  return { queries, from, client: { from } as unknown as SupabaseClient<Database> };
}
it("reads only task-owned devices, without requesting control credentials", async () => {
  const f = fixture({
    error: null,
    data: [
      { device_id: "owned", last_seen: null, snapshot: { appRunning: true, workerRunning: false } },
    ],
  });
  const agents = await readAlertAgents(f.client,"owner",["owned","owned"]);
  expect(f.queries[0]!.eq).toHaveBeenCalledWith("user_id","owner");
  expect(f.queries[0]!.in).toHaveBeenCalledWith("device_id",["owned"]);
  expect(f.queries[0]!.select).toHaveBeenCalledWith("device_id,last_seen,snapshot");
  expect(f.queries[1]!.gte).toHaveBeenCalled();
  expect(agents?.get("owned")?.snapshot.workerRunning).toBe(false);
});
it("distinguishes failed reads from unpaired devices and keeps malformed pairing evidence unknown", async () => {
  expect(await readAlertAgents(fixture({error:{message:"unavailable"},data:null}).client,"owner",["x"])).toBeNull();
  expect((await readAlertAgents(fixture({error:null,data:[]}).client,"owner",["x"]))?.size).toBe(0);
  const f = fixture({error:null,data:[{device_id:"x",last_seen:null,snapshot:{appRunning:"invalid"}}]});
  expect((await readAlertAgents(f.client,"owner",["x"]))?.get("x")?.snapshot).toEqual({});
  const empty = fixture({});
  expect((await readAlertAgents(empty.client,"owner",[]))?.size).toBe(0);
  expect(empty.from).not.toHaveBeenCalled();
});

it("keeps recent queue samples only when their snapshot is valid", async () => {
  const now = Date.now();
  const f = fixture(
    {
      error: null,
      data: [
        {
          device_id: "x",
          last_seen: new Date(now).toISOString(),
          snapshot: { appRunning: true, workerRunning: true },
        },
      ],
    },
    {
      error: null,
      data: [
        {
          device_id: "x",
          sampled_at: new Date(now - 20 * 60_000).toISOString(),
          snapshot: {
            appRunning: true,
            workerRunning: true,
            queue: { position: 235, observedAt: new Date(now - 20 * 60_000).toISOString() },
          },
        },
        {
          device_id: "x",
          sampled_at: new Date(now - 19 * 60_000).toISOString(),
          snapshot: { queue: { position: "invalid" } },
        },
      ],
    },
  );
  const agent = (await readAlertAgents(f.client, "owner", ["x"]))?.get("x");
  expect(agent?.history).toHaveLength(1);
  expect(agent?.history[0]?.snapshot.queue?.position).toBe(235);
});
