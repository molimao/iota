import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { DownloadsPage } from "@/components/site/downloads";

export const Route = createFileRoute("/$locale/downloads")({
  head: async ({ params }) => (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "downloads"),
  component: DownloadsPage,
});
