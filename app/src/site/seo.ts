import { BRAND, PRODUCTS, SHOP_URL, SITE_URL, TR_DOMAIN_LIVE, TR_SITE_ORIGIN, originFor, productTitle, shopUrl, type Faq, type Product } from "./data";
import { htmlLang, makeT, type Locale } from "./i18n";
import type { BlogPost, BlogPostSummary } from "./blog-types";
import type { Guide } from "./guides";
import { ldScript } from "./json-ld";
import appMeta from "../app-meta.json";
import siteCss from "./site.css?url";

const OG_DEFAULT = "/assets/og/magic-og.jpg";
/** Share card: the uploaded OG image when app-meta.json carries an absolute URL (so link previews work on any host), else our own asset. */
const OG_IMAGE = typeof appMeta.og_image_url === "string" && appMeta.og_image_url.startsWith("http") ? appMeta.og_image_url : OG_DEFAULT;

type HeadInput = {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: "website" | "article" | "product";
  ld?: unknown[];
  /** Keeps a page out of search results while it has nothing of its own to show. Links on it are still followed. */
  noindex?: boolean;
  /** Extra Open Graph tags, such as the article:* ones. */
  extraMeta?: { property: string; content: string }[];
  /** The language of the page. It decides which site the canonical link belongs to. */
  locale?: Locale;
  /** False for a page that exists in one language only (a blog post): it gets no hreflang pair. */
  alternates?: boolean;
};

/** Shared <head> for every public page: title, description, canonical, Open Graph and JSON-LD. */
export function pageHead({ title, description, path, image = OG_IMAGE, type = "website", ld = [], noindex = false, extraMeta = [], locale = "en", alternates = true }: HeadInput) {
  const origin = originFor(locale);
  const url = `${origin}${path === "/" ? "/" : path}`;
  const img = image.startsWith("http") ? image : `${origin}${image}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:type", content: type },
      { property: "og:image", content: img },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: img },
      ...(noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
      ...extraMeta,
    ],
    links: [
      { rel: "stylesheet", href: siteCss },
      { rel: "canonical", href: url },
      // Each language names the other, and itself, once the Turkish domain serves its own site.
      ...(TR_DOMAIN_LIVE && alternates
        ? [
            { rel: "alternate", hrefLang: "en-GB", href: `${SITE_URL}${path}` },
            { rel: "alternate", hrefLang: "tr-TR", href: `${TR_SITE_ORIGIN}${path}` },
            { rel: "alternate", hrefLang: "x-default", href: `${SITE_URL}${path}` },
          ]
        : []),
    ],
    scripts: ld.length ? [{ type: "application/ld+json", children: ldScript(ld) }] : [],
  };
}

export const orgLd = (locale: Locale = "en") => {
  const origin = originFor(locale);
  return {
    "@type": "Organization",
    "@id": `${origin}/#org`,
    name: BRAND.name,
    url: origin,
    logo: `${origin}/assets/brand/magic-emblem-512.png`,
    email: BRAND.email,
    description: makeT(locale)("Magic Cosmetics is a UK curl care and hair styling brand selling leave-in curl creams, curl treatments and hair styling powders direct to customers across the UK."),
    // The Turkish site has no Turkish company address yet, and the London one is for UK customers.
    ...(locale === "tr" ? {} : { address: { "@type": "PostalAddress", streetAddress: BRAND.street, addressLocality: BRAND.locality, postalCode: BRAND.postcode, addressCountry: "GB" } }),
  };
};

export const siteLd = (locale: Locale = "en") => {
  const origin = originFor(locale);
  return { "@type": "WebSite", "@id": `${origin}/#site`, name: BRAND.name, url: origin, inLanguage: htmlLang(locale), publisher: { "@id": `${origin}/#org` } };
};

export const breadcrumbLd = (items: { name: string; path: string }[], locale: Locale = "en") => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${originFor(locale)}${it.path}` })),
});

export const faqLd = (faqs: Faq[]) => ({
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export const productImage = (p: Product, locale: Locale = "en") => (p.hasImage ? `${originFor(locale)}/assets/products/${p.key}-lg.webp` : `${originFor(locale)}${OG_DEFAULT}`);

export const productLd = (p: Product, locale: Locale = "en") => {
  const t = makeT(locale);
  const origin = originFor(locale);
  return {
    "@type": "Product",
    "@id": `${origin}/products/${p.key}#product`,
    name: `${BRAND.name} ${productTitle(p, t)}`,
    sku: p.key,
    description: t(p.short),
    image: productImage(p, locale),
    brand: { "@type": "Brand", name: BRAND.name },
    category: p.collection === "curl-care" ? t("Curl care") : t("Hair styling powder"),
    // The Turkish site has no Turkish lira price until its store exists, and the pound price is for UK customers only.
    ...(locale === "tr"
      ? {}
      : {
          offers: {
            "@type": "Offer",
            url: `${origin}/products/${p.key}`,
            priceCurrency: "GBP",
            price: p.price.toFixed(2),
            availability: "https://schema.org/InStock",
            seller: { "@id": `${origin}/#org` },
          },
        }),
  };
};

export const itemListLd = (name: string, items: Product[], locale: Locale = "en") => {
  const t = makeT(locale);
  return {
    "@type": "ItemList",
    name,
    itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${originFor(locale)}/products/${p.key}`, name: `${BRAND.name} ${productTitle(p, t)}` })),
  };
};

export const articleLd = (g: Guide, locale: Locale = "en") => {
  const t = makeT(locale);
  const origin = originFor(locale);
  return {
    "@type": "Article",
    headline: t(g.title),
    description: t(g.description),
    datePublished: g.published,
    dateModified: g.updated,
    inLanguage: htmlLang(locale),
    mainEntityOfPage: `${origin}/guides/${g.slug}`,
    author: { "@id": `${origin}/#org` },
    publisher: { "@id": `${origin}/#org` },
    image: `${origin}${OG_DEFAULT}`,
  };
};

export const howToLd = (name: string, steps: string[]) => ({
  "@type": "HowTo",
  name,
  step: steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, text: s })),
});

const absoluteUrl = (u: string) => (u.startsWith("http") ? u : `${SITE_URL}${u}`);

export const blogPostingLd = (p: BlogPost) => {
  const url = `${SITE_URL}/blog/${p.slug}`;
  return {
    "@type": "BlogPosting",
    "@id": `${url}#post`,
    headline: p.title.slice(0, 110),
    description: p.metaDescription ?? p.excerpt,
    image: [p.coverImageUrl ? absoluteUrl(p.coverImageUrl) : `${SITE_URL}${OG_DEFAULT}`],
    datePublished: p.publishedAt,
    dateModified: p.updatedAt,
    inLanguage: "en-GB",
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    articleSection: p.category ?? undefined,
    keywords: p.tags.length ? p.tags.join(", ") : undefined,
    // The brand is the author unless the publishing tool names a person.
    author: p.author && p.author !== BRAND.name ? { "@type": "Person", name: p.author } : { "@id": `${SITE_URL}/#org` },
    publisher: { "@id": `${SITE_URL}/#org` },
  };
};

export const blogLd = (posts: BlogPostSummary[]) => ({
  "@type": "Blog",
  "@id": `${SITE_URL}/blog#blog`,
  name: `${BRAND.name} blog`,
  url: `${SITE_URL}/blog`,
  inLanguage: "en-GB",
  publisher: { "@id": `${SITE_URL}/#org` },
  blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.title.slice(0, 110), url: `${SITE_URL}/blog/${p.slug}`, datePublished: p.publishedAt, dateModified: p.updatedAt })),
});

export const allProductUrls = () => PRODUCTS.map((p) => `${SITE_URL}/products/${p.key}`);
export const checkoutUrl = (p: Product) => shopUrl(p);
export { SHOP_URL };
