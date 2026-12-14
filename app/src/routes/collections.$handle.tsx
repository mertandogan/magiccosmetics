import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { currentLocale } from "@/site/current-locale";
import { COLLECTIONS, COLLECTION_CHOICES, originFor, productsIn, shopCollectionUrl, storeCollectionUrlFor } from "@/site/data";
import { GUIDES } from "@/site/guides";
import { makeT, useT } from "@/site/i18n";
import { ProductCell } from "@/site/sections";
import { breadcrumbLd, itemListLd, orgLd, pageHead } from "@/site/seo";
import { Crumbs, Shell, guideLink } from "@/site/shell";

export const Route = createFileRoute("/collections/$handle")({
  loader: ({ params }) => {
    if (!COLLECTIONS[params.handle]) throw notFound();
    return { handle: params.handle };
  },
  head: ({ params }) => {
    const c = COLLECTIONS[params.handle];
    if (!c) return {};
    const locale = currentLocale();
    const t = makeT(locale);
    const path = `/collections/${params.handle}`;
    return pageHead({
      title: t(c.title),
      description: t(c.description),
      path,
      locale,
      ld: [
        orgLd(locale),
        breadcrumbLd(
          [
            { name: t("Home"), path: "/" },
            { name: t(c.h1), path },
          ],
          locale,
        ),
        { "@type": "CollectionPage", name: t(c.h1), description: t(c.description), url: `${originFor(locale)}${path}` },
        itemListLd(t(c.h1), productsIn(params.handle), locale),
      ],
    });
  },
  component: Collection,
});

function Collection() {
  const { handle } = Route.useParams();
  const t = useT();
  const c = COLLECTIONS[handle];
  const items = productsIn(handle);
  const guides = GUIDES.filter((g) => c.guides.includes(g.slug));
  return (
    <Shell ctaHref={shopCollectionUrl(handle)} trCtaHref={storeCollectionUrlFor(handle, "tr") ?? undefined}>
      <section className="page">
        <div className="wrap">
          <Crumbs
            items={[
              { name: t("Home"), href: "/" },
              { name: t(c.h1), href: `/collections/${handle}` },
            ]}
          />
          <h1>{t(c.h1)}</h1>
          <p className="lede page__intro">{t(c.intro)}</p>
          <div className="pgrid">
            {items.map((p) => (
              <ProductCell key={p.key} p={p} />
            ))}
          </div>
          <div className="block">
            <h2>{t("How to choose")}</h2>
            <ul className="ticks">
              {(COLLECTION_CHOICES[handle] ?? []).map((line) => (
                <li key={line}>{t(line)}</li>
              ))}
            </ul>
          </div>
          {guides.length ? (
            <div className="block">
              <h2>{t("Guides")}</h2>
              <ul className="ticks">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <Link {...guideLink(g.slug)} className="read-link">
                      {t(g.title)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </section>
    </Shell>
  );
}
