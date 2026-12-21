import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { ArticlePage } from "@/components/site/pages";

export const Route = createFileRoute("/$locale/guide")({
  loader: async ({ params }) =>
    (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "guide"),
  head: ({ loaderData }) => loaderData ?? {},
  component: Page,
});
function Page() {
  return <ArticlePage page="guide" />;
}
