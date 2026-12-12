import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { reviewDevices, reviewReading } from "./fleet-review-data";
import { YieldCheck } from "./yield-check";

it("counts verified yesterday zeros independently of today and skips missing results", () => {
  const devices = reviewDevices().filter((d) => d.bindings.some((b) => b.project === "iota"));
  const first = devices[0]!.bindings.find((b) => b.project === "iota")!;
  const second = devices[1]!.bindings.find((b) => b.project === "iota")!;
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <YieldCheck
        devices={devices}
        userId="test"
        reading={(binding) => ({
          ...reviewReading(binding),
          todayUsable: true,
          rewardAmount: 9,
          yesterdayUnits: binding === first ? 0 : binding === second ? 100 : null,
        })}
      />
    </QueryClientProvider>,
  );
  expect(html).toContain("1/2");
});
