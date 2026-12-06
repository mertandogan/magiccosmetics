import { createFileRoute, notFound } from "@tanstack/react-router";

import { currentLocale } from "@/site/current-locale";
import { BRAND, FREE_DELIVERY_OVER, FROM_PRICE, TR_SHOP_URL, money, productByKey } from "@/site/data";
import { pagesTr, type InfoPage } from "@/site/data-tr";
import { makeT, useLocale, useT, type Locale } from "@/site/i18n";
import { breadcrumbLd, orgLd, pageHead } from "@/site/seo";
import { Crumbs, Shell } from "@/site/shell";

/** Only pages whose content is fully known. Privacy, terms and returns follow once company details and policies are confirmed. */
const PAGES: Record<string, InfoPage> = {
  about: {
    title: "About Magic Cosmetics | UK Curl Care and Styling Brand",
    description: "Magic Cosmetics is a UK curl care and hair styling brand: leave-in curl creams, curl treatments and matte styling powders, sold direct at fair prices.",
    h1: "About Magic Cosmetics",
    lede: "Magic Cosmetics is a UK curl care and hair styling brand. Our range is leave-in curl creams, curl treatments and hair styling powders, sold direct to you.",
    body: [
      { h: "The range", p: ["Our curl care is built around leave-in creams and treatments that soften, moisturise and define curls. Our hair styling powders add instant volume, texture and a matte finish.", "Magic Cosmetics is a UK brand and sells direct. Shop now takes you to our secure checkout, where you see current prices, stock and delivery options before you pay."] },
      { h: "Fairly priced", p: [`Soft, defined curls should not come with a premium price tag. Our leave-in curl creams start at ${FROM_PRICE} and our hair styling powders are ${money(productByKey("hair-styling-powder-gum-01")?.price ?? 9.99)}. Every price is shown on the product page and confirmed at checkout.`] },
      { h: "Where to find us", p: [`${BRAND.name}, ${BRAND.street}, ${BRAND.locality} ${BRAND.postcode}. Email ${BRAND.email}.`] },
    ],
  },
  delivery: {
    title: "UK Delivery | Magic Cosmetics",
    description: `Magic Cosmetics delivers across the UK. Free standard delivery on orders over £${FREE_DELIVERY_OVER}. Options and times are shown at checkout.`,
    h1: "UK delivery",
    lede: "We deliver across the UK.",
    body: [
      { h: "Delivery", p: [`Free standard delivery on orders over £${FREE_DELIVERY_OVER}. Delivery options, times and prices are shown at checkout before you pay.`, "We currently deliver within the United Kingdom only."] },
      { h: "Questions about an order", p: [`Email ${BRAND.email} with your order number and we will help.`] },
    ],
  },
  contact: {
    title: "Contact Magic Cosmetics",
    description: "Contact Magic Cosmetics by email or post. Ask about orders or products.",
    h1: "Contact us",
    lede: "Questions about an order or a product? Email us and we will reply.",
    body: [
      { h: "Email", p: [BRAND.email] },
      { h: "Post", p: [`${BRAND.name}, ${BRAND.street}, ${BRAND.locality} ${BRAND.postcode}`] },
    ],
  },
};

/** The Turkish pages are written for Turkey (no UK address, delivery or pound prices), not translated from these. */
const PAGES_TR = pagesTr(BRAND.email, Boolean(TR_SHOP_URL));
const pagesFor = (locale: Locale) => (locale === "tr" ? PAGES_TR : PAGES);

export const Route = createFileRoute("/pages/$slug")({
  loader: ({ params }) => {
    if (!PAGES[params.slug]) throw notFound();
    return { slug: params.slug };
  },
  head: ({ params }) => {
    const locale = currentLocale();
    const pg = pagesFor(locale)[params.slug];
    if (!pg) return {};
    return pageHead({
      title: pg.title,
      description: pg.description,
      path: `/pages/${params.slug}`,
      locale,
      ld: [
        orgLd(locale),
        breadcrumbLd(
          [
            { name: makeT(locale)("Home"), path: "/" },
            { name: pg.h1, path: `/pages/${params.slug}` },
          ],
          locale,
        ),
      ],
    });
  },
  component: InfoPageView,
});

function InfoPageView() {
  const { slug } = Route.useParams();
  const t = useT();
  const pg = pagesFor(useLocale())[slug];
  return (
    <Shell>
      <section className="page">
        <div className="article">
          <Crumbs
            items={[
              { name: t("Home"), href: "/" },
              { name: pg.h1, href: `/pages/${slug}` },
            ]}
          />
          <h1>{pg.h1}</h1>
          <p className="answer">{pg.lede}</p>
          {pg.body.map((s) => (
            <section key={s.h}>
              <h2>{s.h}</h2>
              {s.p.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </section>
          ))}
        </div>
      </section>
    </Shell>
  );
}
