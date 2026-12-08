import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "@/components/site/pages";

export const Route = createFileRoute("/$locale/")({
  head: async ({ params }) => (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "home"),
  component: Landing,
});
