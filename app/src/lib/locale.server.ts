import { LOCALE_COOKIE, asLocale, isTrHost, type Locale } from "../site/i18n";

export type LocaleDecision = {
  locale: Locale;
  /** Remember this language for a year. */
  setCookie?: Locale;
  /** Send the visitor to the other site instead of rendering. */
  redirectTo?: string;
};

export type LocaleOptions = {
  /** Two-letter country from the edge (request.cf.country), when there is one. */
  country?: string | null;
  /** Off until the owner approves the redirect. */
  geoRedirect?: boolean;
  /** Origin of the Turkish site once it has its own domain (no trailing slash). Without it, Turkish is served from the same host by cookie. */
  trOrigin?: string | null;
  /** Origin of the English site, used together with trOrigin when each language has its own domain. */
  enOrigin?: string | null;
};

const CRAWLER = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|pinterest|whatsapp|telegram|discord|slack|linkedin|lighthouse|headless|chatgpt|claude|perplexity|ccbot|bytespider|amazonbot|applebot|duckduck/i;

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** A normal page load: someone opening a page in a browser, not an asset, an API call or a feed. */
export function isPageLoad(request: Request): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const path = new URL(request.url).pathname;
  if (/^\/(api|_serverFn|assets|fonts)\b/.test(path) || /\.[a-z0-9]{2,5}$/i.test(path)) return false;
  return (request.headers.get("accept") ?? "").includes("text/html");
}

/**
 * Which language to serve. In order: a language chosen with ?lang=, the language chosen earlier (cookie), the host's own
 * language (.com.tr is Turkish), then, only on the English host, once the owner has switched it on, a visitor in Turkey.
 * Crawlers never get anything but the host's language, so search engines always see each site in its own language.
 * A page load with ?lang= is answered with a redirect to the same address without it, and the choice in a cookie.
 */
export function decideLocale(request: Request, options: LocaleOptions = {}): LocaleDecision {
  const url = new URL(request.url);
  const onTurkishHost = isTrHost(url.host);
  const asked = asLocale(url.searchParams.get("lang"));
  if (asked) {
    if (!isPageLoad(request)) return { locale: asked };
    // Once each language has its own domain, the switch goes to the site that speaks it. That site then remembers the choice.
    const home = asked === "tr" ? options.trOrigin : options.enOrigin;
    if (home && (asked === "tr") !== onTurkishHost) return { locale: asked, redirectTo: `${home}${url.pathname}${url.search}` };
    const clean = new URL(url);
    clean.searchParams.delete("lang");
    return { locale: asked, setCookie: asked, redirectTo: `${clean.pathname}${clean.search}` };
  }
  const saved = asLocale(readCookie(request.headers.get("cookie"), LOCALE_COOKIE));
  if (saved) return { locale: saved };
  if (!onTurkishHost && options.geoRedirect && options.country === "TR" && isPageLoad(request) && !CRAWLER.test(request.headers.get("user-agent") ?? "")) {
    if (options.trOrigin) return { locale: "tr", redirectTo: `${options.trOrigin}${url.pathname}${url.search}` };
    return { locale: "tr", setCookie: "tr" };
  }
  return { locale: onTurkishHost ? "tr" : "en" };
}

export function localeCookie(locale: Locale): string {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
}
