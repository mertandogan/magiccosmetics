import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { currentLocale } from "@/site/current-locale";
import { BRAND, COLLECTIONS, FREE_DELIVERY_OVER, MORE_FROM, PRODUCT_SUFFIX, SHOP_URL, faqsIn, money, pimg, productByKey, productTitle, productsIn, shopUrl, storeUrlFor, type Product } from "@/site/data";
import { GUIDES } from "@/site/guides";
import { makeT, useLocale, useT, type T } from "@/site/i18n";
import { ProductImg, productAlt } from "@/site/sections";
import { breadcrumbLd, faqLd, orgLd, pageHead, productImage, productLd } from "@/site/seo";
import { Crumbs, Shell, guideLink, prodLink, useShop } from "@/site/shell";

function seoTitle(p: Product, t: T) {
  const long = `${productTitle(p, t)}: ${t(PRODUCT_SUFFIX[p.line])} | ${BRAND.name}`;
  return long.length <= 62 ? long : `${productTitle(p, t)} | ${BRAND.name}`;
}

export const Route = createFileRoute("/products/$handle")({
  loader: ({ params }) => {
    if (!productByKey(params.handle)) throw notFound();
    return { key: params.handle };
  },
  head: ({ params }) => {
    const p = productByKey(params.handle);
    if (!p) return {};
    const locale = currentLocale();
    const t = makeT(locale);
    const c = COLLECTIONS[p.collection];
    return pageHead({
      title: seoTitle(p, t),
      description: `${t(p.short)} ${t("Sold direct by {brand} with UK delivery.", { brand: BRAND.name })}`,
      path: `/products/${p.key}`,
      image: productImage(p, locale),
      type: "product",
      locale,
      ld: [
        orgLd(locale),
        productLd(p, locale),
        breadcrumbLd(
          [
            { name: t("Home"), path: "/" },
            { name: t(c.h1), path: `/collections/${p.collection}` },
            { name: productTitle(p, t), path: `/products/${p.key}` },
          ],
          locale,
        ),
        faqLd(faqsIn(p.faqs, t)),
      ],
    });
  },
  component: ProductPage,
});

function ProductPage() {
  const { handle } = Route.useParams();
  const t = useT();
  const locale = useLocale();
  const tr = locale === "tr";
  const shop = useShop();
  const p = productByKey(handle) as Product;
  const c = COLLECTIONS[p.collection];
  const more = productsIn(p.collection).filter((x) => x.key !== p.key).slice(0, 3);
  const guides = GUIDES.filter((g) => p.guides.includes(g.slug));
  const code = p.name.replace("Hair Styling Powder ", "");
  // The English store has a page for each product. The Turkish site sends everyone to its own store, or to "coming soon" until that exists.
  const buy = tr ? (storeUrlFor(p, "tr") ?? shop.href) : shopUrl(p);
  return (
    <Shell ctaHref={shopUrl(p)} trCtaHref={storeUrlFor(p, "tr") ?? undefined}>
      <section className="page">
        <div className="wrap">
          <Crumbs
            items={[
              { name: t("Home"), href: "/" },
              { name: t(c.h1), href: `/collections/${p.collection}` },
              { name: productTitle(p, t) },
            ]}
          />
          <div className="pdp">
            <div className="pdp__stage">
              {p.hasImage ? (
                <ProductImg p={p} size="lg" loading="eager" />
              ) : (
                <>
                  <img className="pdp__plate" src="/assets/plates/powder-smoke.webp" alt="" width={1920} height={1080} decoding="async" />
                  <div className="pdp__ph">
                    <b>{code}</b>
                    <span className="eyebrow">{p.hold ? t(p.hold.label) : null}</span>
                    <span className="mono" style={{ color: "var(--muted)" }}>
                      {t("{size} styling powder", { size: t(p.size) })}
                    </span>
                  </div>
                </>
              )}
            </div>
            <div className="pdp__buy">
              <h1>{productTitle(p, t)}</h1>
              {/* No price on the Turkish site until the Turkish store has its own prices in lira; the pound price is for UK customers. */}
              {tr ? null : <p className="pdp__price">{money(p.price)}</p>}
              <p className="pdp__answer">{t(p.short)}</p>
              <ul className="ticks">
                {p.benefits.map((b) => (
                  <li key={b}>{t(b)}</li>
                ))}
              </ul>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
                <a className="cta-shop" href={buy} rel={shop.ready ? "noopener" : undefined} data-cta="pdp-shop-now">
                  {shop.label}
                </a>
                {guides[0] ? (
                  <Link {...guideLink(guides[0].slug)} className="frame-btn">
                    {t("Read the guide")}
                  </Link>
                ) : null}
              </div>
              <dl style={{ margin: 0 }}>
                <div className="fact">
                  <dt>{t("Size")}</dt>
                  <dd>{t(p.size)}</dd>
                </div>
                <div className="fact">
                  <dt>{t("Pack")}</dt>
                  <dd>{t(p.pack)}</dd>
                </div>
                <div className="fact">
                  <dt>{t("Best for")}</dt>
                  <dd>{t(p.suitable)}</dd>
                </div>
                {tr ? (
                  <>
                    <div className="fact">
                      <dt>{t("Price")}</dt>
                      <dd>{shop.ready ? t("Shown in the store before you pay.") : t("Shared when the store opens.")}</dd>
                    </div>
                    <div className="fact">
                      <dt>{t("Delivery")}</dt>
                      <dd>{shop.ready ? t("Delivery options and times are shown in the store before you pay.") : t("Delivery information will be shared when the store opens.")}</dd>
                    </div>
                  </>
                ) : (
                  <div className="fact">
                    <dt>{t("Delivery")}</dt>
                    <dd>UK only. Free standard delivery over £{FREE_DELIVERY_OVER}. Options and times are shown at checkout.</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          <div className="block">
            <h2>{t("How to use")}</h2>
            <ol className="steps3" style={{ maxWidth: "46rem" }}>
              {p.how.map((s) => (
                <li key={s}>{t(s)}</li>
              ))}
            </ol>
          </div>

          <div className="block">
            <h2>{t("Questions about {name}", { name: t(p.name) })}</h2>
            <div className="faq__list" style={{ maxWidth: "52rem" }}>
              {p.faqs.map((f) => (
                <details key={f.q}>
                  <summary>
                    <h3>{t(f.q)}</h3>
                  </summary>
                  <p>{t(f.a)}</p>
                </details>
              ))}
            </div>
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

          <div className="block">
            <h2>{t(MORE_FROM[p.collection])}</h2>
            <div className="minis">
              {more.map((m) => (
                <Link key={m.key} {...prodLink(m.key)} className="mini">
                  {m.hasImage ? <img src={pimg(m.key, "sm").src} width={pimg(m.key, "sm").width} height={pimg(m.key, "sm").height} alt={productAlt(m, locale)} loading="lazy" decoding="async" /> : null}
                  <span>{productTitle(m, t)}</span>
                  <small>{tr ? t(m.size) : money(m.price)}</small>
                </Link>
              ))}
            </div>
          </div>
          {tr ? null : (
            <p className="mono" style={{ marginTop: "2rem", color: "var(--muted)", fontSize: "0.75rem" }}>
              Prices shown in GBP. Current price, stock and delivery are confirmed at checkout on {SHOP_URL.replace("https://", "")}.
            </p>
          )}
        </div>
      </section>
    </Shell>
  );
}
