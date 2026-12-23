import { it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HardwareCalculator } from "./hardware-calculator";
import { CALCULATOR_PROJECTS } from "../lib/hardware-yield";
function render(props: Parameters<typeof HardwareCalculator>[0] = {}) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <HardwareCalculator {...props} />
    </QueryClientProvider>,
  );
}
it("exposes every project as a crawlable link on the unified calculator", () => {
  const html = render();
  for (const id of CALCULATOR_PROJECTS) expect(html).toContain(`href="/zh/calculator/${id}"`);
  expect(html).toContain("选择项目");
  expect(html).toContain("全部项目");
});
it("restores IOTA from a unified-page share link using a compatible Mac rather than GPU revenue", () => {
  const html = render({ initialProject: "iota", initialModel: "4090", initialHours: 12 });
  expect(html).toContain('<option value="m1-pro-32" selected="">');
  expect(html).toContain("历史日均参考");
  expect(html).not.toContain("NVIDIA RTX 4090");
  expect(html).toContain("/zh/calculator?project=iota&amp;gpu=m1-pro-32&amp;hours=12");
});
it("keeps project landing pages linked to the unified calculator and supported hardware", () => {
  const html = render({ project: "bnt", initialModel: "m4-max-48" });
  expect(html).toContain('href="/zh/calculator"');
  expect(html).toContain("Apple M4 Max");
  expect(html).toContain("BNT 市价未核实");
  expect(html).not.toContain("$0.16");
  expect(html).toContain("当前美元毛收益和净收益未知");
  expect(html).not.toContain("暂无数据");
});
it("offers M2 and M3 variants without blank results and avoids empty power columns on CPU-only estimates", () => {
  const html = render({ initialProject: "xmr", initialModel: "m2-pro-12c" });
  expect(html).toContain("Apple M2 Pro · 12-core CPU");
  expect(html).toContain("Apple M3 Max · 16-core CPU");
  expect(html).toContain('<option value="m2-pro-12c" selected="">');
  expect(html).toContain("每天预计毛收益");
  expect(html).not.toContain("暂无数据");
  expect(html).not.toContain("calc-comparison");
  expect(html).not.toContain("NVIDIA RTX 4090");
});
it("compares IOTA and XMR revenue on a compatible Mac without repeated unknown net/electricity cells", () => {
  const html = render({ initialModel: "m1-pro-32" });
  expect(html).toContain("calc-comparison");
  expect(html).toContain("Monero");
  expect(html).not.toContain("<th>每天净收益</th>");
  expect(html).not.toContain("<th>电费</th>");
});
it("links the observed IOTA ranking to the matching model and excludes projections", () => {
  const html = render({ project: "iota" });
  expect(html).toContain("历史实测");
  expect(html.indexOf("/zh/calculator/iota?gpu=m1-pro-32")).toBeGreaterThan(0);
  expect(html.indexOf("/zh/calculator/iota?gpu=m4-16")).toBeGreaterThan(
    html.indexOf("/zh/calculator/iota?gpu=m1-pro-32"),
  );
  expect(render({ project: "bnt" })).not.toContain("历史实测");
});
it("shows only anonymized single-account groups alongside historical samples", async () => {
  const { default: data } = await import("../lib/owner-iota-yield.json");
  const html = render({ project: "iota" });
  expect(Object.keys(data).sort()).toEqual(["end", "groups", "start"]);
  expect(html).toContain("单账号实测");
  expect(html).not.toContain("社区实测");
  for (const row of data.groups) {
    expect(Object.keys(row).sort()).toEqual([
      "daily",
      "devices",
      "earning_days_pct",
      "label",
      "median",
    ]);
    expect(["all", "Mac", "Apple M1 Pro · 32 GB"]).toContain(row.label);
    expect(row.devices).toBeGreaterThan(0);
    expect(html).toContain(row.daily.toFixed(4));
  }
});
it("does not present a dated fallback as current earnings or rank it as best", () => {
  const html = render({ initialModel: "4090" });
  expect(html).toContain("当前收益未知");
  expect(html).toContain("上次快照毛收益参考");
  expect(html).not.toContain("本次比较中净收益最高");
  expect(html).toContain("UTC");
});
it("marks historical realized rewards and unknown power without presenting current income", () => {
  const html = render({ project: "iota", initialModel: "m4-16" });
  expect(html).toContain("当前实际收益未知");
  expect(html).toContain("功耗未知，无法计算净收益");
  expect(html).toContain("2026-11-01");
});
