import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { openConsentSettings, useCookieChoice } from "./consent";
import { BRAND, CHECKOUT_LIVE, FREE_DELIVERY_OVER, SHOP_URL, SITE_URL, TR_DOMAIN_LIVE, TR_SITE_ORIGIN, shopFor } from "./data";
import { GUIDES } from "./guides";
import { useLocale, useT, type Locale } from "./i18n";

/** Typed link targets, spread into <Link {...collLink("curl-care")} />. */
export const collLink = (handle: string) => ({ to: "/collections/$handle", params: { handle } }) as const;
export const prodLink = (handle: string) => ({ to: "/products/$handle", params: { handle } }) as const;
export const guideLink = (slug: string) => ({ to: "/guides/$slug", params: { slug } }) as const;
export const pageLink = (slug: string) => ({ to: "/pages/$slug", params: { slug } }) as const;
export const blogLink = (slug: string) => ({ to: "/blog/$slug", params: { slug } }) as const;

/** Where Shop now goes and what it says: the store for English; for Turkish the store once it exists, until then "coming soon" with a link to the contact page. */
export function useShop() {
  const locale = useLocale();
  const t = useT();
  const shop = shopFor(locale);
  return { ...shop, label: shop.ready ? t("Shop now") : t("Coming soon") };
}

/** The link to the other language. A full page load, so the server remembers the choice and renders the page again in it. */
function LangSwitch() {
  const locale = useLocale();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const other: Locale = locale === "tr" ? "en" : "tr";
  // Once the Turkish domain is live, each language belongs to its own site.
  const origin = TR_DOMAIN_LIVE ? (other === "tr" ? TR_SITE_ORIGIN : SITE_URL) : "";
  return (
    <a className="lang" href={`${origin}${path}?lang=${other}`} hrefLang={other} lang={other} rel="nofollow" aria-label={other === "tr" ? "Türkçe" : "English"} data-cta="lang-switch">
      {other.toUpperCase()}
    </a>
  );
}

const STAR = "M32 8c2.2 14.6 9.4 21.8 24 24-14.6 2.2-21.8 9.4-24 24-2.2-14.6-9.4-21.8-24-24 14.6-2.2 21.8-9.4 24-24Z";

/** The Magic four-point star. `outline` draws a hairline version for large decorative use. */
export function Star({ className, outline = false }: { className?: string; outline?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {outline ? <path d={STAR} fill="none" stroke="currentColor" strokeWidth="0.35" /> : <path d={STAR} fill="currentColor" />}
    </svg>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M3 10h13M11 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
    </svg>
  );
}

export function Logo() {
  const t = useT();
  return (
    <Link to="/" className="logo" aria-label={t("Magic Cosmetics home")}>
      <img src="/assets/brand/magic-logo.svg" width={79} height={44} alt="" decoding="async" fetchPriority="high" />
    </Link>
  );
}

const NAV = [
  { label: "Curl care", link: collLink("curl-care") },
  { label: "Styling powder", link: collLink("styling-powder") },
] as const;

export function Header() {
  const t = useT();
  const shop = useShop();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);
  return (
    <>
      <header className={`hdr${solid ? " is-solid" : ""}${open ? " is-open" : ""}`}>
        <div className="hdr__in wrap">
          <Logo />
          <nav className="nav" aria-label={t("Main")}>
            {NAV.map((n) => (
              <Link key={n.label} {...n.link}>
                {t(n.label)}
              </Link>
            ))}
            <Link to="/guides">{t("Guides")}</Link>
            <Link to="/blog">{t("Blog")}</Link>
            <Link {...pageLink("about")}>{t("About")}</Link>
          </nav>
          <LangSwitch />
          <a className="cta-shop" href={shop.href} data-cta="header-shop-now">
            {shop.label}
          </a>
          <button type="button" className="burger" aria-expanded={open} aria-controls="mnav" aria-label={open ? t("Close menu") : t("Open menu")} onClick={() => setOpen((v) => !v)}>
            <span />
          </button>
        </div>
      </header>
      <nav id="mnav" className="mnav" aria-label={t("Mobile")}>
        <Link {...collLink("curl-care")} onClick={close}>
          {t("Curl care")}
        </Link>
        <Link {...collLink("styling-powder")} onClick={close}>
          {t("Styling powder")}
        </Link>
        <Link to="/guides" onClick={close}>
          {t("Guides")}
        </Link>
        <Link to="/blog" onClick={close}>
          {t("Blog")}
        </Link>
        <Link {...pageLink("about")} onClick={close}>
          {t("About")}
        </Link>
        <a className="cta-shop" href={shop.href} data-cta="menu-shop-now">
          {shop.label}
        </a>
      </nav>
    </>
  );
}

/**
 * The Shop now button that floats on every page and at every scroll position.
 * Desktop: a small magnetic pull towards the pointer (transform only, off for reduced motion).
 */
export function FloatingCta({ href, label }: { href?: string; label?: string }) {
  const shop = useShop();
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = Math.hypot(dx, dy) < 170 ? `translate(${(dx * 0.14).toFixed(1)}px, ${(dy * 0.14).toFixed(1)}px)` : "";
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <a ref={ref} className="float-cta" href={href ?? shop.href} rel="noopener" data-cta="float-shop-now">
      <span>{label ?? shop.label}</span>
      <Arrow />
    </a>
  );
}

export function Footer() {
  const t = useT();
  const locale = useLocale();
  const shop = useShop();
  const tr = locale === "tr";
  const cookieChoice = useCookieChoice();
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr__grid">
          <div className="ftr__brand">
            <Logo />
            <p>{t("Curl care and styling powder from a UK brand, sold direct to you.")}</p>
            {/* Standard Shopify newsletter form. It posts to the store at SHOP_URL, so it is hidden until the new store is live (the current store's contact form has not been tested from here). */}
            {CHECKOUT_LIVE && !tr && (
              <form className="news" method="post" action={`${SHOP_URL}/contact#contact_form`}>
                <input type="hidden" name="form_type" value="customer" />
                <input type="hidden" name="utf8" value="✓" />
                <input type="hidden" name="contact[tags]" value="newsletter" />
                <label className="sr" htmlFor="news-email">
                  {t("Email address")}
                </label>
                <div className="news__row">
                  <input id="news-email" type="email" name="contact[email]" required autoComplete="email" placeholder={t("Your email")} />
                  <button type="submit">{t("Subscribe")}</button>
                </div>
                <p className="news__fine">{t("New products and offers. Unsubscribe at any time.")}</p>
              </form>
            )}
          </div>
          <nav aria-label={t("Shop")}>
            <h2>{t("Shop")}</h2>
            <ul>
              <li>
                <Link {...collLink("curl-care")}>{t("Curl care")}</Link>
              </li>
              <li>
                <Link {...collLink("styling-powder")}>{t("Styling powder")}</Link>
              </li>
              {shop.ready ? (
                <li>
                  <a href={shop.href} rel="noopener">
                    {t("Visit the shop")}
                  </a>
                </li>
              ) : null}
            </ul>
          </nav>
          <nav aria-label={t("Learn")}>
            <h2>{t("Learn")}</h2>
            <ul>
              <li>
                <Link to="/guides">{t("All guides")}</Link>
              </li>
              <li>
                <Link to="/blog">{t("Blog")}</Link>
              </li>
              {GUIDES.map((g) => (
                <li key={g.slug}>
                  <Link {...guideLink(g.slug)}>{t(g.title).split(/[:?(]/)[0].trim()}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label={t("Company")}>
            <h2>{t("Company")}</h2>
            <ul>
              <li>
                <Link {...pageLink("about")}>{t("About")}</Link>
              </li>
              <li>
                <Link {...pageLink("delivery")}>{t("Delivery")}</Link>
              </li>
              <li>
                <Link {...pageLink("contact")}>{t("Contact")}</Link>
              </li>
            </ul>
          </nav>
        </div>
        <div className="ftr__base">
          <span>
            © {new Date().getFullYear()} {BRAND.name}
          </span>
          {tr ? null : (
            <span>
              {BRAND.street}, {BRAND.locality} {BRAND.postcode}
            </span>
          )}
          <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
          {cookieChoice ? (
            <button type="button" onClick={openConsentSettings}>
              {t("Cookie settings")}
            </button>
          ) : null}
          {tr ? (
            shop.ready ? null : <span>{t("Delivery information will be shared when the store opens.")}</span>
          ) : (
            <span>UK delivery only. Free standard delivery over £{FREE_DELIVERY_OVER}.</span>
          )}
        </div>
      </div>
    </footer>
  );
}

/** Reveal-on-scroll for every `.rv` element: transform only, content is never hidden. */
export function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".rv"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            en.target.classList.add("is-in");
            io.unobserve(en.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
}

/** Page frame shared by every route: header, main, footer and the floating Shop now. */
export function Shell({ children, ctaHref, ctaLabel, trCtaHref }: { children: ReactNode; ctaHref?: string; ctaLabel?: string; trCtaHref?: string }) {
  const t = useT();
  const tr = useLocale() === "tr";
  useReveal();
  return (
    <div className="mc">
      <a className="skip" href="#main">
        {t("Skip to content")}
      </a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      {/* The store links that pages pass (ctaHref) are the English store's. The Turkish site uses the Turkish store's page for the same product or collection when the page gives one (trCtaHref), otherwise its own Shop now. */}
      <FloatingCta href={tr ? trCtaHref : ctaHref} label={tr ? undefined : ctaLabel} />
    </div>
  );
}

export function Crumbs({ items }: { items: { name: string; href?: string }[] }) {
  const t = useT();
  return (
    <nav aria-label={t("Breadcrumb")}>
      <ol className="crumbs">
        {items.map((it, i) => (
          <li key={it.name}>{it.href && i < items.length - 1 ? <a href={it.href}>{it.name}</a> : <span aria-current={i === items.length - 1 ? "page" : undefined}>{it.name}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}
