import { isLocale, LOCALES } from "@/lib/site";
import { createFileRoute, notFound, useRouterState } from "@tanstack/react-router";
import type { Article } from "@/components/site/articles";
import { LearnArticle, LearnIndex } from "@/components/site/pages";

function slugFromPath(pathname: string, locale: string) {
  const prefix = `/${locale}/learn`;
  if (pathname === prefix || pathname === `${prefix}/`) return undefined;
  if (!pathname.startsWith(`${prefix}/`)) return undefined;
  const slug = pathname.slice(prefix.length + 1);
  return slug || undefined;
}

export async function learnRouteHead({
  locale,
  slug,
  article,
}: {
  locale: string;
  slug?: string | undefined;
  article?: Article | null | undefined;
}) {
  if (article) (await import("@/components/site/articles")).adoptDepthArticle(article);
  const { seo } = await import("@/components/site/seo");
  return seo(isLocale(locale) ? locale : "zh", "learn", slug);
}

export const Route = createFileRoute("/$locale/learn/{-$slug}")({
  loader: async ({ params, location }) => {
    const locale = isLocale(params.locale) ? params.locale : "zh";
    const slug = params.slug ?? slugFromPath(location.pathname, locale);
    if (!slug) return { slug: undefined, article: null };
    const { getArticle, adoptDepthArticle } = await import("@/components/site/articles");
    const existing = getArticle(slug);
    if (!existing) throw notFound();
    if (LOCALES.every((locale) => (existing.body[locale]?.length ?? 0) > 0)) {
      return { slug, article: existing };
    }
    const [{ expansionMetadata, loadExpansionArticle }, { projectDepthGuides, loadDepthArticle }] = await Promise.all([
      import("@/components/site/project-expansion"),
      import("@/components/site/project-depth"),
    ]);
    if (![...projectDepthGuides, ...expansionMetadata].some((guide) => guide.slug === slug)) {
      return { slug, article: existing };
    }
    const loaded = (await loadExpansionArticle(slug)) ?? (await loadDepthArticle(slug));
    if (!loaded) throw new Error(`Missing accepted depth guide: ${slug}`);
    const article = adoptDepthArticle(loaded);
    if (!article) throw new Error(`Missing accepted depth guide: ${slug}`);
    return { slug, article };
  },
  head: ({ params, loaderData }) =>
    learnRouteHead({
      locale: params.locale,
      slug: loaderData?.slug ?? params.slug,
      article: loaderData?.article,
    }),
  component: Page,
});

function Page() {
  const { locale, slug } = Route.useParams();
  const { article } = Route.useLoaderData();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const resolved = slug ?? slugFromPath(pathname, locale);
  if (!resolved) return <LearnIndex />;
  return <LearnArticle slug={resolved} article={article} />;
}
