import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { ArticlePage } from "@/components/site/pages";

export const Route = createFileRoute("/$locale/guide")({
  head: async ({ params }) => (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "guide"),
  component: Page,
});
function Page() {
  return <ArticlePage page="guide" />;
}
