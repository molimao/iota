import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "@/components/site/landing";

export const Route = createFileRoute("/$locale/")({
  loader: async ({ params }) =>
    (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "home"),
  head: ({ loaderData }) => loaderData ?? {},
  component: Landing,
});
