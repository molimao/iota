import { isLocale } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "@/components/site/pages";

export const Route = createFileRoute("/$locale/account")({
  head: async ({ params }) => (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "account"),
  component: AccountPage,
});
