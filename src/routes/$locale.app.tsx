import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/dashboard";

export const Route = createFileRoute("/$locale/app")({
  loader: async ({ params }) =>
    (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "app"),
  head: ({ loaderData }) => loaderData ?? {},
  component: Dashboard,
});
