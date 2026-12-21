import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { ArticlePage } from "@/components/site/pages";

export const Route = createFileRoute("/$locale/privacy")({
  loader: async ({ params }) =>
    (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "privacy"),
  head: ({ loaderData }) => loaderData ?? {},
  component: Page,
});
function Page() {
  return <ArticlePage page="privacy" />;
}
