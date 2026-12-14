import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { currentLocale } from "@/site/current-locale";
import { faqsIn, money, pimg, productByKey, productTitle, shopUrl, storeUrlFor, type Product } from "@/site/data";
import { GUIDES, guideBySlug } from "@/site/guides";
import { makeT, useLocale, useT, type Locale } from "@/site/i18n";
import { productAlt } from "@/site/sections";
import { articleLd, breadcrumbLd, faqLd, howToLd, orgLd, pageHead } from "@/site/seo";
import { Crumbs, Shell, guideLink, prodLink } from "@/site/shell";

const dateOf = (iso: string, locale: Locale) => new Date(iso).toLocaleDateString(locale === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const Route = createFileRoute("/guides/$slug")({
  loader: ({ params }) => {
    if (!guideBySlug(params.slug)) throw notFound();
    return { slug: params.slug };
  },
  head: ({ params }) => {
    const g = guideBySlug(params.slug);
    if (!g) return {};
    const locale = currentLocale();
    const t = makeT(locale);
    const how = g.howToSection ? g.sections.find((s) => s.h === g.howToSection)?.ol : undefined;
    const title = t(g.title);
    return pageHead({
      title: `${title} | Magic Cosmetics`.length <= 70 ? `${title} | Magic Cosmetics` : title,
      description: t(g.description),
      path: `/guides/${g.slug}`,
      type: "article",
      locale,
      ld: [
        orgLd(locale),
        articleLd(g, locale),
        breadcrumbLd(
          [
            { name: t("Home"), path: "/" },
            { name: t("Guides"), path: "/guides" },
            { name: title, path: `/guides/${g.slug}` },
          ],
          locale,
        ),
        faqLd(faqsIn(g.faqs, t)),
        ...(how ? [howToLd(title, how.map((step) => t(step)))] : []),
      ],
    });
  },
  component: GuidePage,
});

function GuidePage() {
  const { slug } = Route.useParams();
  const t = useT();
  const locale = useLocale();
  const tr = locale === "tr";
  const g = guideBySlug(slug)!;
  const prods = g.products.map((k) => productByKey(k)).filter((p): p is Product => Boolean(p));
  const related = GUIDES.filter((x) => g.related.includes(x.slug));
  return (
    <Shell ctaHref={prods[0] ? shopUrl(prods[0]) : undefined} trCtaHref={prods[0] ? (storeUrlFor(prods[0], "tr") ?? undefined) : undefined}>
      <article className="page">
        <div className="article">
          <Crumbs
            items={[
              { name: t("Home"), href: "/" },
              { name: t("Guides"), href: "/guides" },
              { name: t(g.kicker) },
            ]}
          />
          <h1>{t(g.title)}</h1>
          <p className="article__meta">{t("{n} min read · Updated {date} · By Magic Cosmetics", { n: g.readMins, date: dateOf(g.updated, locale) })}</p>
          <p className="answer">{t(g.answer)}</p>
          {g.sections.map((s) => (
            <section key={s.h}>
              <h2>{t(s.h)}</h2>
              {s.p?.map((line) => (
                <p key={line}>{t(line)}</p>
              ))}
              {s.ul ? (
                <ul>
                  {s.ul.map((line) => (
                    <li key={line}>
                      <span>{t(line)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {s.ol ? (
                <ol>
                  {s.ol.map((line) => (
                    <li key={line}>
                      <span>{t(line)}</span>
                    </li>
                  ))}
                </ol>
              ) : null}
            </section>
          ))}

          <h2>{t("Products in this guide")}</h2>
          <div className="minis">
            {prods.map((p) => (
              <Link key={p.key} {...prodLink(p.key)} className="mini">
                {p.hasImage ? <img src={pimg(p.key, "sm").src} width={pimg(p.key, "sm").width} height={pimg(p.key, "sm").height} alt={productAlt(p, locale)} loading="lazy" decoding="async" /> : null}
                <span>{productTitle(p, t)}</span>
                <small>{tr ? t(p.size) : money(p.price)}</small>
              </Link>
            ))}
          </div>

          <h2>{t("Questions")}</h2>
          <div className="faq__list">
            {g.faqs.map((f) => (
              <details key={f.q}>
                <summary>
                  <h3>{t(f.q)}</h3>
                </summary>
                <p>{t(f.a)}</p>
              </details>
            ))}
          </div>

          {related.length ? (
            <>
              <h2>{t("Keep reading")}</h2>
              <ul>
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link {...guideLink(r.slug)} className="read-link">
                      {t(r.title)}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </article>
    </Shell>
  );
}
