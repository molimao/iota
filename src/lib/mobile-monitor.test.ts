import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { mobileMonitor } from "./mobile-monitor.server";
import { AVAILABLE_PROJECT_IDS } from "./projects";

const endpoint = "http://localhost/api/mobile/v1/lookup";
const lookup = (project: string, id: string, provider?: string) =>
  mobileMonitor(new Request(endpoint, { method: "POST", body: JSON.stringify({ project, id, provider }) }));

it("includes every currently supported project in the iPhone catalog", () => {
  const swift = readFileSync(new URL("../../ios/IOTAWatch/ProjectMonitor.swift", import.meta.url), "utf8");
  const ids = [...swift.matchAll(/\.init\(id: "([^"]+)", name: "[^"]+", group:/g)].map((match) => match[1]);
  expect(ids.sort()).toEqual([...AVAILABLE_PROJECT_IDS].sort());
});

it.each(AVAILABLE_PROJECT_IDS)("bounds the mobile lookup for %s", async (project) => {
  const response = await lookup(project, "!");
  const needsAccount = project === "ionet" || project === "vast";
  expect(response.status).toBe(needsAccount ? 200 : 400);
  expect(await response.json()).toEqual({ status: needsAccount ? "connection-required" : "invalid" });
  expect(response.headers.get("cache-control")).toBe("no-store");
});

it("rejects a project brief for an unknown project", async () => {
  const { mobileNetwork } = await import("./mobile-monitor.server");
  const response = await mobileNetwork(new Request("http://localhost/api/mobile/v1/network", { method: "POST", body: JSON.stringify({ project: "nope" }) }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ status: "invalid" });
});

it("rejects malformed quote requests", async () => {
  const { mobileQuotes } = await import("./mobile-monitor.server");
  const endpoint = "http://localhost/api/mobile/v1/quotes";
  expect((await mobileQuotes(new Request(endpoint))).status).toBe(405);
  expect((await mobileQuotes(new Request(endpoint, { method: "POST", body: "{" }))).status).toBe(400);
  expect((await mobileQuotes(new Request(endpoint, { method: "POST", body: JSON.stringify({ projects: ["nope"] }) }))).status).toBe(400);
});

it("rejects unsupported methods, payloads, and projects", async () => {
  const response = await mobileMonitor(new Request(endpoint));
  expect(response.status).toBe(405);
  expect(response.headers.get("allow")).toBe("POST");
  expect((await mobileMonitor(new Request(endpoint, { method: "POST", body: "{" }))).status).toBe(400);
  expect((await lookup("gonka", "example")).status).toBe(400);
  expect((await lookup("akash", "example", "unknown")).status).toBe(400);
  const badHistory = new Request(endpoint, { method: "POST", body: JSON.stringify({ project: "bnt", id: "example", includeHistory: "true" }) });
  expect((await mobileMonitor(badHistory)).status).toBe(400);
  const badReconcile = new Request(endpoint, { method: "POST", body: JSON.stringify({ project: "prl", id: "example", reconcilePools: "yes" }) });
  expect((await mobileMonitor(badReconcile)).status).toBe(400);
});

it("rejects malformed XDS preview options before querying a public node", async () => {
  const response = await mobileMonitor(new Request(endpoint, {
    method: "POST", body: JSON.stringify({ project: "xds", id: "!", xdsPreview: "true" }),
  }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ status: "invalid" });
});
