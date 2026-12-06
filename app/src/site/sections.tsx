import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { BlogPostSummary } from "./blog-types";
import { BRAND, FINDER, FROM_PRICE, MARQUEE, ROUTINE, homeFaqs, money, pimg, productByKey, productTitle, productsIn, storeUrlFor, type Product } from "./data";
import { GUIDES } from "./guides";
import { makeT, tRich, useLocale, useT, type Locale } from "./i18n";
import { Star, blogLink, collLink, guideLink, prodLink } from "./shell";

/** Alt text for a packshot. */
export const productAlt = (p: Product, locale: Locale = "en") => {
  const t = makeT(locale);
  return `${BRAND.name} ${t(p.name)} ${t(p.size)}, ${t(p.pack).toLocaleLowerCase(locale === "tr" ? "tr" : "en-GB")}`;
};

export function ProductImg({ p, size = "sm", decorative = false, ...rest }: { p: Product; size?: "lg" | "sm"; loading?: "lazy" | "eager"; sizes?: string; decorative?: boolean }) {
  const locale = useLocale();
  const i = pimg(p.key, size);
  // decorative: the link or heading next to the image already names the product, so the image adds nothing for a screen reader.
  return <img src={i.src} width={i.width} height={i.height} alt={decorative ? "" : productAlt(p, locale)} decoding="async" loading={rest.loading ?? "lazy"} sizes={rest.sizes} />;
}

/** Decorative kinetic band under the film. Words are the products' own claims; hidden from assistive tech. */
export function Marquee() {
  const t = useT();
  const set = (k: string) => (
    <div className="marq__set" key={k}>
      {MARQUEE.map((w) => (
        <span key={w}>
          {t(w)}
          <Star />
        </span>
      ))}
    </div>
  );
  return (
    <div className="marq" aria-hidden="true">
      <div className="marq__track">
        {set("a")}
        {set("b")}
      </div>
    </div>
  );
}

/** 2. Hair problem finder: hover-accordion slices. */
export function Finder() {
  const t = useT();
  const tr = useLocale() === "tr";
  const [on, setOn] = useState(0);
  return (
    <section className="finder" aria-labelledby="finder-h">
      <div className="wrap">
        <div className="finder__head rv">
          <p className="eyebrow">{t("Find your fix")}</p>
          <h2 className="h2" id="finder-h">
            {t("What is your hair doing?")}
          </h2>
          <p className="lede">{t("Pick the problem. We will point you to the product and the guide that helps.")}</p>
        </div>
        <div className="slices">
          {FINDER.map((f, i) => {
            const prods = f.products.map((k) => productByKey(k)).filter((p): p is Product => Boolean(p));
            return (
              <article className={`slice${on === i ? " is-on" : ""}`} data-bg={prods.some((p) => p.collection === "styling-powder") ? "smoke" : undefined} key={f.key} onMouseEnter={() => setOn(i)} onFocusCapture={() => setOn(i)}>
                <h3 className="slice__word">{t(f.word)}</h3>
                <div className="slice__body">
                  <p className="slice__line">{t(f.line)}</p>
                  <div className="slice__prods">
                    {prods.map((p) => (p.hasImage ? <ProductImg key={p.key} p={p} /> : <span key={p.key} className="slice__chip">{p.name.replace("Hair Styling Powder ", "")}</span>))}
                  </div>
                  <div className="slice__links">
                    {prods.map((p) => (
                      <Link key={p.key} {...prodLink(p.key)} className="slice__shop">
                        {tr ? productTitle(p, t) : `${productTitle(p)} · ${money(p.price)}`}
                      </Link>
                    ))}
                    <Link {...guideLink(f.guide)} className="read-link">
                      {t(f.guideLabel)}
                    </Link>
                  </div>
                </div>
                <button type="button" className="slice__hit" aria-label={t("Show fixes for {word}", { word: t(f.word) })} onClick={() => setOn(i)} />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** 3. Styling powder: poster stacked, three shades, three steps. */
export function Powder() {
  const t = useT();
  const tr = useLocale() === "tr";
  const shades = productsIn("styling-powder");
  return (
    <section className="powder" aria-labelledby="powder-h">
      <div className="powder__plate" aria-hidden="true">
        <img src="/assets/plates/powder-smoke.webp" alt="" width={1920} height={1080} loading="lazy" decoding="async" />
      </div>
      <div className="wrap powder__grid">
        <div className="powder__copy rv">
          <p className="eyebrow">{t("Hair styling powder")}</p>
          <h2 className="h2" id="powder-h">
            {t("Lift that stays matte.")}
          </h2>
          <p className="lede">{t("Lightweight 20g powders for instant volume, texture and a matte finish. Choose strong, flexible or natural hold.")}</p>
          <ol className="steps3">
            <li>{t("Start with dry hair.")}</li>
            <li>{t("Shake a little onto your fingertips or the roots and work it in.")}</li>
            <li>{t("Build up until you reach the hold you want.")}</li>
          </ol>
          <Link {...collLink("styling-powder")} className="big-link" data-cta="shop-styling-powder">
            {t("Shop styling powder")} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="shades rv">
          {shades.map((p) => (
            <Link key={p.key} {...prodLink(p.key)} className="shade">
              <span className="shade__code">
                {p.name.replace("Hair Styling Powder ", "")}
                <small>{p.hold ? t(p.hold.label) : null}</small>
              </span>
              {p.hasImage ? (
                <span className="shade__art">
                  <ProductImg p={p} decorative />
                </span>
              ) : null}
              <span className="shade__hold">
                <span className="meter" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <i key={n} className={n <= (p.hold?.level ?? 0) ? "on" : ""} />
                  ))}
                </span>
                <span className="sr">{t("Hold level {level} out of 5", { level: p.hold?.level ?? 0 })}</span>
              </span>
              <span className="shade__foot">
                <span>{t(p.size)}</span>
                {tr ? null : <span>{money(p.price)}</span>}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const RANGE: { key: string; span: 3 | 4 | 6; jar?: boolean }[] = [
  { key: "curl-cream-200ml", span: 4 },
  { key: "curl-cream-pump-200ml", span: 4 },
  { key: "curl-cream-pump-400ml", span: 4 },
  { key: "avocado-oil-curl-cream-250ml", span: 6, jar: true },
  { key: "avocado-oil-curl-cream-pump-200ml", span: 3 },
  { key: "avocado-oil-curl-cream-pump-400ml", span: 3 },
  { key: "curl-therapy-keratin-200ml", span: 6 },
  { key: "curl-therapy-protein-200ml", span: 6 },
];

/** One product cell, shared by the home bento and the collection grid. */
export function ProductCell({ p, span, jar, className = "" }: { p: Product; span?: 3 | 4 | 6; jar?: boolean; className?: string }) {
  const t = useT();
  const locale = useLocale();
  const tr = locale === "tr";
  const bag = storeUrlFor(p, locale);
  return (
    <article className={`cell${span ? ` cell--${span}` : ""}${jar ? " cell--jar" : ""} ${className}`.trimEnd()}>
      <p className="cell__tag">{t(p.line)}</p>
      <div className="cell__stage">
        {p.hasImage ? (
          <Link {...prodLink(p.key)} aria-label={t("{title} details", { title: productTitle(p, t) })}>
            <ProductImg p={p} />
          </Link>
        ) : (
          <Link {...prodLink(p.key)} className="cell__ph" aria-label={t("{title} details", { title: productTitle(p, t) })}>
            <b>{p.name.replace("Hair Styling Powder ", "")}</b>
            <small>{p.hold ? t(p.hold.label) : null}</small>
          </Link>
        )}
      </div>
      <div className="cell__body">
        <div>
          <Link {...prodLink(p.key)} className="cell__name">
            {t(p.name)}
          </Link>
          <p className="cell__meta">{tr ? `${t(p.size)} · ${t(p.pack)}` : `${p.size} · ${p.pack} · ${money(p.price)}`}</p>
        </div>
        {/* Swap for a Shopify cart permalink (variant id) once products exist in the store. */}
        {bag ? (
          <a className="bag-btn" href={bag} rel="noopener" data-cta="add-to-bag" aria-label={t("Add to bag: {title}", { title: productTitle(p, t) })}>
            {t("Add to bag")}
          </a>
        ) : null}
      </div>
    </article>
  );
}

/** 4. Curl range: gapless bento, one cell per product. */
export function Range() {
  const t = useT();
  return (
    <section className="range" aria-labelledby="range-h">
      <div className="wrap">
        <div className="range__head rv">
          <div>
            <h2 className="h2" id="range-h">
              {t("The curl range")}
            </h2>
            <p className="lede" style={{ marginTop: "1rem" }}>
              {t("Leave-in creams and treatments that soften, moisturise and define.")}
            </p>
          </div>
          <Link {...collLink("curl-care")} className="frame-btn" data-cta="shop-curl-care">
            {t("Shop curl care")}
          </Link>
        </div>
        <div className="bento">
          {RANGE.map((r) => {
            const p = productByKey(r.key);
            return p ? <ProductCell key={r.key} p={p} span={r.span} jar={r.jar} /> : null;
          })}
        </div>
      </div>
    </section>
  );
}

/** 5. Curl cream, fairly priced: the defined, bouncy result without the premium price tag. No other brand is named, and every figure is our own price. */
const VALUE_PICKS = ["curl-cream-pump-200ml", "curl-cream-pump-400ml", "avocado-oil-curl-cream-250ml"];

/** Price per 100ml in whole pence, so the figure never drifts by a penny. */
const per100ml = (p: Product) => money(Math.round((Math.round(p.price * 100) * 100) / Number.parseInt(p.size, 10)) / 100);

export function Value() {
  const picks = VALUE_PICKS.map((k) => productByKey(k)).filter((p): p is Product => Boolean(p));
  return (
    <section className="value" aria-labelledby="value-h">
      <Star className="value__star" outline />
      <div className="wrap value__grid">
        <div className="value__copy rv">
          <p className="eyebrow">Curl cream, fairly priced</p>
          <h2 className="h2" id="value-h">
            Catch the wave. Skip the premium price.
          </h2>
          <p className="lede">Soft, defined curls should not need a salon bill or a premium styling tool. Our leave-in curl creams start at {FROM_PRICE} and fit a routine you can repeat every wash day.</p>
          <ul className="ticks">
            <li>A lightweight leave-in that softens, moisturises and defines</li>
            <li>Pump bottles for quick, even application</li>
            <li>Choose the 400ml and the price per 100ml drops</li>
          </ul>
          <Link {...collLink("curl-care")} className="frame-btn" data-cta="shop-curl-care-value">
            Shop curl care
          </Link>
        </div>
        <div className="deals rv">
          {picks.map((p) => (
            <Link key={p.key} {...prodLink(p.key)} className="deal">
              <ProductImg p={p} />
              <span>
                <span className="deal__name">{productTitle(p)}</span>
                <span className="deal__note">{per100ml(p)} per 100ml</span>
              </span>
              <span className="deal__price">{money(p.price)}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const shortDate = (iso: string, locale: Locale) => new Date(iso).toLocaleDateString(locale === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Blog cards, used on the blog index, under each article and on the home page. */
export function BlogCards({ posts, headingLevel = 3 }: { posts: BlogPostSummary[]; headingLevel?: 2 | 3 | 4 }) {
  const t = useT();
  const locale = useLocale();
  const H = `h${headingLevel}` as "h2" | "h3" | "h4";
  return (
    <div className="blog__grid">
      {posts.map((p) => (
        <Link key={p.slug} {...blogLink(p.slug)} className="bcard">
          {p.coverImageUrl ? (
            <img className="bcard__img" src={p.coverImageUrl} alt={p.coverImageAlt ?? ""} width={640} height={360} loading="lazy" decoding="async" />
          ) : (
            <span className="bcard__ph" aria-hidden="true">
              <Star outline className="bcard__star" />
            </span>
          )}
          <span className="bcard__body">
            <span className="bcard__meta">
              <span>{p.category ?? t("Blog")}</span>
              <time dateTime={p.publishedAt}>{shortDate(p.publishedAt, locale)}</time>
            </span>
            <H>{p.title}</H>
            <span className="bcard__excerpt">{p.excerpt}</span>
            <span className="bcard__more">{t("{n} min read", { n: p.readingMinutes })}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

/** 6. Routine: the HowTo in three steps. */
export function Routine() {
  const t = useT();
  const hero = productByKey("curl-cream-pump-200ml");
  return (
    <section className="routine" aria-labelledby="routine-h">
      <div className="wrap routine__grid">
        <div className="rv">
          <h2 className="h2" id="routine-h">
            {t("Define curls in three steps.")}
          </h2>
          <ol className="routine__list">
            {ROUTINE.map((s) => (
              <li key={s.t}>
                <div>
                  <h3>{t(s.t)}</h3>
                  <p>{t(s.d)}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link {...guideLink("how-to-define-curls")} className="read-link">
            {t("Read the full routine")}
          </Link>
        </div>
        <div className="routine__visual rv">{hero ? <ProductImg p={hero} size="lg" /> : null}</div>
      </div>
    </section>
  );
}

/** Guide cards: one lead and the rest side by side. Used on the home page and the guides index. */
export function GuideCards({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const t = useT();
  const H = `h${headingLevel}` as "h2" | "h3";
  return (
    <div className="journal__grid">
      {GUIDES.map((g, i) => {
        const art = g.products.map((k) => productByKey(k)).find((p) => p?.hasImage);
        return (
          <Link key={g.slug} {...guideLink(g.slug)} className={`post ${i === 0 ? "post--lead" : "post--side"}${art ? " post--art" : ""}`}>
            <span className="post__meta">
              <span>{t(g.kicker)}</span>
              <span>{t("{n} min read", { n: g.readMins })}</span>
            </span>
            <span>
              <H>{t(g.title)}</H>
              <p style={{ marginTop: "0.9rem" }}>{t(g.description)}</p>
            </span>
            {art ? (
              <span aria-hidden="true">
                <img className="post__art" src={pimg(art.key, "sm").src} width={pimg(art.key, "sm").width} height={pimg(art.key, "sm").height} alt="" loading="lazy" decoding="async" />
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}

/** 7. Journal: the guides, then the latest blog posts once there are any. */
export function Journal({ posts = [] }: { posts?: BlogPostSummary[] }) {
  const t = useT();
  return (
    <section className="journal" aria-labelledby="journal-h">
      <div className="wrap">
        <div className="rv">
          <h2 className="h2" id="journal-h">
            {t("Straight answers on curls and style.")}
          </h2>
        </div>
        <GuideCards />
        {posts.length ? (
          <div className="journal__more">
            <div className="journal__morehead">
              <h3>{t("Latest from the blog")}</h3>
              <Link to="/blog" className="read-link">
                {t("All posts")}
              </Link>
            </div>
            <BlogCards posts={posts} headingLevel={4} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** 8. FAQ: accordion, mirrored by FAQPage JSON-LD on the route. */
export function Faq({ faqs, title }: { faqs?: { q: string; a: string }[]; title?: string }) {
  const t = useT();
  const locale = useLocale();
  const list = faqs ?? homeFaqs(locale);
  return (
    <section className="faq" aria-labelledby="faq-h">
      <div className="wrap faq__grid">
        <div className="rv">
          <h2 className="h2" id="faq-h">
            {title ? t(title) : t("Questions, answered.")}
          </h2>
          <p className="lede" style={{ marginTop: "1rem" }}>
            {tRich(t, "Cannot find it? Email {email}.", { email: <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a> })}
          </p>
        </div>
        <div className="faq__list rv">
          {list.map((f) => (
            <details key={f.q}>
              <summary>
                <h3>{t(f.q)}</h3>
              </summary>
              <p>{t(f.a)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
