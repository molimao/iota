import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { ArticlePage } from "@/components/site/pages";

export const Route = createFileRoute("/$locale/faq")({
  head: async ({ params }) => (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "faq"),
  component: Page,
});
function Page() {
  return <ArticlePage page="faq" />;
}
