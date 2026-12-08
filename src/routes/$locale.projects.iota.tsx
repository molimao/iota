import "@/components/hardware-calculator.css";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { calculatorCopy } from "@/components/hardware-calculator-copy";
import { Dashboard } from "@/components/dashboard";
import { isLocale, type SiteLocale } from "@/lib/site";

const getIotaPageContent = createServerFn({ method: "GET" })
  .validator((locale: SiteLocale) => isLocale(locale) ? locale : "zh")
  .handler(async ({ data: locale }) => {
    const { projectsSeo } = await import("@/components/projects-seo");
    const { guidesForProject } = await import("@/components/site/project-guides");
    return {
      head: projectsSeo(locale, "iota"),
      guides: guidesForProject("iota").map((guide) => ({ slug: guide.slug, title: guide.title[locale] })),
    };
  });

export const Route = createFileRoute("/$locale/projects/iota")({
  loader: ({ params }) => getIotaPageContent({ data: isLocale(params.locale) ? params.locale : "zh" }),
  head: ({ loaderData }) => loaderData?.head ?? {},
  component: IotaProjectPage,
});

function IotaProjectPage() {
  const { locale: routeLocale } = Route.useParams();
  const locale = isLocale(routeLocale) ? routeLocale : "zh";
  const { guides } = Route.useLoaderData();
  return (
    <>
      <div className="calculator-entry">
        <a href={`/${locale}/calculator/iota`}>{calculatorCopy.entry[locale]} ↗</a>
      </div>
      <Dashboard showPublicLookup guideLinks={guides} />
    </>
  );
}
