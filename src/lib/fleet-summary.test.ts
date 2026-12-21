import { afterEach, expect, it, vi } from "vitest";
import { readFleetSummary, saveFleetSummary } from "./fleet-summary";

afterEach(() => vi.unstubAllGlobals());

it("keeps only the previous count and time for the current account", () => {
  const values = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: values.get.bind(values),
    setItem: values.set.bind(values),
  });
  saveFleetSummary(
    "one",
    [{ id: "private", name: "private", hardware: "", createdAt: 1, bindings: [] }],
    100,
  );
  expect(readFleetSummary("two")).toBeNull();
  expect(readFleetSummary("one")).toEqual({ count: 1, updatedAt: 100 });
  expect([...values.values()].join("")).not.toContain("private");
  saveFleetSummary("one", [], 200);
  expect(readFleetSummary("one")).toEqual({ count: 0, updatedAt: 200 });
});
