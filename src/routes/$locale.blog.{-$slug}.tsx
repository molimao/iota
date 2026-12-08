import { isLocale } from "@/lib/site";
import { createFileRoute, notFound, useRouterState } from "@tanstack/react-router";
import { BlogArticle, BlogIndex } from "@/components/site/blog";

function slugFromPath(pathname: string, locale: string) {
  const prefix = `/${locale}/blog`;
  if (pathname === prefix || pathname === `${prefix}/`) return undefined;
  return pathname.startsWith(`${prefix}/`)
    ? pathname.slice(prefix.length + 1) || undefined
    : undefined;
}
export const Route = createFileRoute("/$locale/blog/{-$slug}")({
  beforeLoad: async ({ params, location }) => {
    const slug = params.slug ?? slugFromPath(location.pathname, params.locale);
    if (slug && !(await import("@/components/site/blog-posts")).getBlogPost(slug)) throw notFound();
  },
  loader: ({ params, location }) => ({
    slug: params.slug ?? slugFromPath(location.pathname, params.locale),
  }),
  head: async ({ params, loaderData }) =>
    (await import("@/components/site/seo")).seo(isLocale(params.locale) ? params.locale : "zh", "blog", loaderData?.slug ?? params.slug),
  component: Page,
});
function Page() {
  const { locale, slug } = Route.useParams();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const resolved = slug ?? slugFromPath(pathname, locale);
  return resolved ? <BlogArticle slug={resolved} /> : <BlogIndex />;
}
