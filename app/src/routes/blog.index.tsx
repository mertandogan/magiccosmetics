import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { fetchBlogList } from "@/lib/api/blog.functions";
import { BLOG_PAGE_SIZE, type BlogList } from "@/site/blog-types";
import { currentLocale } from "@/site/current-locale";
import { makeT, useT } from "@/site/i18n";
import { BlogCards, GuideCards } from "@/site/sections";
import { blogLd, breadcrumbLd, orgLd, pageHead } from "@/site/seo";
import { Crumbs, Shell } from "@/site/shell";

const toPage = (value: unknown) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 1 ? Math.min(n, 500) : undefined;
};

export const Route = createFileRoute("/blog/")({
  validateSearch: (search: Record<string, unknown>): { page?: number } => ({ page: toPage(search.page) }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ deps }): Promise<BlogList> => {
    // The articles are English only for now, so the Turkish site shows its empty state until Turkish ones can be published.
    if (currentLocale() === "tr") return { posts: [], total: 0, page: 1, pages: 1, pageSize: BLOG_PAGE_SIZE };
    const list = await fetchBlogList({ data: { page: deps.page } });
    if (list.total > 0 && deps.page > list.pages) throw notFound();
    return list;
  },
  head: ({ loaderData }) => {
    const locale = currentLocale();
    const t = makeT(locale);
    const tr = locale === "tr";
    const page = loaderData?.page ?? 1;
    return pageHead({
      title: page > 1 ? `Curl Care and Hair Styling Blog, Page ${page} | Magic Cosmetics` : t("Curl Care and Hair Styling Blog | Magic Cosmetics"),
      description: t("Straight answers on curls, hair care and styling from Magic Cosmetics: routines, product know-how and tips for every curl type."),
      path: page > 1 ? `/blog?page=${page}` : "/blog",
      // Until the first article is published this page has nothing of its own to index.
      noindex: !loaderData || loaderData.total === 0,
      locale,
      // The two blogs are not translations of each other, so they name no language alternates.
      alternates: false,
      ld: [
        orgLd(locale),
        breadcrumbLd(
          [
            { name: t("Home"), path: "/" },
            { name: t("Blog"), path: "/blog" },
          ],
          locale,
        ),
        ...(tr ? [] : [blogLd(loaderData?.posts ?? [])]),
      ],
    });
  },
  component: BlogIndex,
});

function BlogIndex() {
  const list = Route.useLoaderData();
  const t = useT();
  const prev = list.page - 1;
  return (
    <Shell>
      <section className="page">
        <div className="wrap">
          <Crumbs
            items={[
              { name: t("Home"), href: "/" },
              { name: t("Blog"), href: "/blog" },
            ]}
          />
          <h1>{t("Blog")}</h1>
          <p className="lede page__intro">{t("Straight answers on curls, hair care and styling: routines, product know-how and tips for every curl type.")}</p>
          {list.posts.length ? (
            <>
              <BlogCards posts={list.posts} headingLevel={2} />
              {list.pages > 1 ? (
                <nav className="pager" aria-label="Blog pages">
                  {list.page > 1 ? (
                    <Link to="/blog" search={{ page: prev > 1 ? prev : undefined }} rel="prev" className="read-link read-link--back">
                      Newer posts
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span className="pager__now">
                    Page {list.page} of {list.pages}
                  </span>
                  {list.page < list.pages ? (
                    <Link to="/blog" search={{ page: list.page + 1 }} rel="next" className="read-link">
                      Older posts
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              ) : null}
            </>
          ) : (
            <div className="block">
              <p className="lede">{t("New articles are on their way. In the meantime, start with our guides.")}</p>
              <GuideCards headingLevel={2} />
            </div>
          )}
        </div>
      </section>
    </Shell>
  );
}
