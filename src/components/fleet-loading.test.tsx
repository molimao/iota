import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { FleetReadError } from "./fleet-loading";
import { LocaleContext } from "./site/locale";
import { LOCALES } from "@/lib/site";

it("distinguishes first load, retained list and unknown connectivity", () => {
  const render = (source: "list" | "status", updatedAt: number) =>
    renderToStaticMarkup(
      <FleetReadError source={source} updatedAt={updatedAt} fetching={false} retry={() => {}} />,
    );
  expect(render("list", 0)).toContain("暂时读不到账号设备清单");
  expect(render("list", 0)).not.toContain("上次成功读取");
  expect(render("list", 1000)).toContain("显示上次读取的设备");
  expect(render("status", 1000)).toContain("无法判断是否离线");
});

it.each(LOCALES)("shows a disabled retry button during a retry in %s", (locale) => {
  const html = renderToStaticMarkup(
    <LocaleContext.Provider value={locale}>
      <FleetReadError source="status" updatedAt={1000} fetching retry={() => {}} />
    </LocaleContext.Provider>,
  );
  expect(html).toContain('role="alert"');
  expect(html).toContain("disabled");
  expect(html).not.toContain("undefined");
});
