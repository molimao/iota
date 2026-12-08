import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { NetworkPage } from "@/components/network-page";

export const Route = createFileRoute("/$locale/network")({
  head: async ({ params }) => (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "network"),
  component: Page,
});
function Page() {
  return <NetworkPage />;
}
