import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

import { applySecurityHeaders, contentSecurityPolicy } from "../src/lib/security-headers.server";
import { ConsentBanner } from "../src/site/consent-banner";
import { resetConsentForTests, saveConsent } from "../src/site/consent";
import {
  CONSENT_KEY,
  CONSENT_MAX_AGE_MS,
  GOOGLE_DEFAULT_CONSENT,
  cookieDomains,
  hasAnyConsent,
  isDowngrade,
  isMeasurementCookie,
  parseConsent,
  serializeConsent,
  toGoogleConsent,
  type Consent,
} from "../src/site/consent-core";
import { SHOP_URL, TR_SHOP_URL } from "../src/site/data";
import { MEASUREMENT, SHOP_HOSTS, classifyLink, isMeasurementHost, isValidGtmId, measurementActive } from "../src/site/measurement";
import { resetMeasurementForTests, startMeasurement } from "../src/site/tag-manager";

const original = { gtmId: MEASUREMENT.gtmId, privacyPath: MEASUREMENT.privacyPath, testHosts: [...MEASUREMENT.testHosts] };

beforeEach(() => {
  MEASUREMENT.gtmId = "GTM-TEST123";
  MEASUREMENT.privacyPath = "";
  MEASUREMENT.testHosts = [];
});

afterEach(() => {
  for (const key of ["window", "document", "Element"]) delete (globalThis as Record<string, unknown>)[key];
  resetConsentForTests();
  resetMeasurementForTests();
  Object.assign(MEASUREMENT, { ...original, testHosts: [...original.testHosts] });
});

const NOW = Date.UTC(2026, 11, 6, 12);
const NONE: Consent = { analytics: false, marketing: false };
const ALL: Consent = { analytics: true, marketing: true };

describe("the saved cookie choice", () => {
  test("is read back as it was saved", () => {
    expect(parseConsent(serializeConsent({ analytics: true, marketing: false }, NOW), NOW)).toEqual({ analytics: true, marketing: false, at: NOW });
  });

  test("is ignored when missing, unreadable, from another version, from the future or older than six months", () => {
    const ok = { v: 1, a: 1, m: 1, t: NOW };
    expect(parseConsent(null, NOW)).toBeNull();
    expect(parseConsent("", NOW)).toBeNull();
    expect(parseConsent("not json", NOW)).toBeNull();
    expect(parseConsent("null", NOW)).toBeNull();
    expect(parseConsent(JSON.stringify({ ...ok, v: 2 }), NOW)).toBeNull();
    expect(parseConsent(JSON.stringify({ ...ok, a: true }), NOW)).toBeNull();
    expect(parseConsent(JSON.stringify({ ...ok, m: 2 }), NOW)).toBeNull();
    expect(parseConsent(JSON.stringify({ ...ok, t: "x" }), NOW)).toBeNull();
    expect(parseConsent(JSON.stringify({ ...ok, t: NOW + 3 * 24 * 3600 * 1000 }), NOW)).toBeNull();
    expect(parseConsent(JSON.stringify({ ...ok, t: NOW - CONSENT_MAX_AGE_MS - 1 }), NOW)).toBeNull();
    expect(parseConsent(JSON.stringify({ ...ok, t: NOW - CONSENT_MAX_AGE_MS }), NOW)).not.toBeNull();
  });

  test("only taking something away counts as a downgrade", () => {
    expect(isDowngrade(null, NONE)).toBe(false);
    expect(isDowngrade(NONE, ALL)).toBe(false);
    expect(isDowngrade(ALL, NONE)).toBe(true);
    expect(isDowngrade(ALL, { analytics: true, marketing: false })).toBe(true);
    expect(isDowngrade({ analytics: true, marketing: false }, { analytics: false, marketing: true })).toBe(true);
    expect(hasAnyConsent(NONE)).toBe(false);
    expect(hasAnyConsent({ analytics: false, marketing: true })).toBe(true);
  });

  test("Consent Mode: everything beyond the site's own storage is denied until it is allowed", () => {
    expect(GOOGLE_DEFAULT_CONSENT).toEqual({
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      personalization_storage: "denied",
      analytics_storage: "denied",
      functionality_storage: "granted",
      security_storage: "granted",
    });
    expect(toGoogleConsent({ analytics: true, marketing: false })).toMatchObject({ analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    expect(toGoogleConsent({ analytics: false, marketing: true })).toMatchObject({ analytics_storage: "denied", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" });
  });

  test("the cookies of the measurement tools are recognised and the site's own are not", () => {
    for (const name of ["_ga", "_ga_ABC123XYZ", "_gid", "_gat_gtag_UA_1", "_gcl_au", "_gac_UA-1", "_clck", "_clsk", "_fbp", "_fbc", "_ttp", "_tt_enable_cookie", "ttcsid", "ttcsid_C1ABC"]) {
      expect(isMeasurementCookie(name)).toBe(true);
    }
    for (const name of ["mc_lang", "mc_consent", "session", "_gazette", "cart"]) expect(isMeasurementCookie(name)).toBe(false);
  });

  test("a cookie may sit on the host or on any wider domain", () => {
    expect(cookieDomains("www.magiccosmetics.co.uk")).toEqual(["www.magiccosmetics.co.uk", "magiccosmetics.co.uk", "co.uk"]);
    expect(cookieDomains("localhost")).toEqual([]);
  });
});

describe("where measurement runs", () => {
  test("a container ID has the GTM- form", () => {
    expect(isValidGtmId("GTM-ABC1234")).toBe(true);
    for (const id of ["", "G-ABC123", "GTM-", "gtm-abc1234", "GTM-AB", "GTM-ABC 123"]) expect(isValidGtmId(id)).toBe(false);
  });

  test("on the real sites, never on the preview address, unless the host is listed to try the container", () => {
    for (const host of ["magiccosmetics.co.uk", "www.magiccosmetics.co.uk", "MAGICCOSMETICS.CO.UK:443", "magiccosmetics.com.tr", "www.magiccosmetics.com.tr"]) {
      expect(isMeasurementHost(host)).toBe(true);
    }
    expect(isMeasurementHost("magiccosmetics-uk.higgsfield.app")).toBe(false);
    expect(isMeasurementHost("localhost:3000")).toBe(false);
    expect(isMeasurementHost("magiccosmetics-uk.higgsfield.app", ["Magiccosmetics-UK.higgsfield.app"])).toBe(true);
  });

  test("nothing runs without a container ID, whatever the host", () => {
    MEASUREMENT.gtmId = "";
    expect(measurementActive("magiccosmetics.co.uk")).toBe(false);
    MEASUREMENT.gtmId = "GTM-TEST123";
    expect(measurementActive("magiccosmetics.co.uk")).toBe(true);
    expect(measurementActive("magiccosmetics-uk.higgsfield.app")).toBe(false);
  });
});

describe("which clicks are reported", () => {
  const shops = ["shop.magiccosmetics.co.uk", "shop.magiccosmetics.com.tr"];
  const at = "magiccosmetics.co.uk";

  test("a link to the shop is a shop click, with the name of the button that held it", () => {
    expect(classifyLink({ href: "https://shop.magiccosmetics.co.uk/products/curl-cream-200ml", cta: "float-shop-now", text: "  Shop now \n now " }, at, shops)).toEqual({
      event: "shop_click",
      cta_id: "float-shop-now",
      link_url: "https://shop.magiccosmetics.co.uk/products/curl-cream-200ml",
      link_text: "Shop now now",
    });
  });

  test("a shop link without a name is still a shop click", () => {
    expect(classifyLink({ href: "https://shop.magiccosmetics.com.tr/", cta: null, text: "Satın al" }, "magiccosmetics.com.tr", shops)).toMatchObject({ event: "shop_click", cta_id: "shop-link" });
  });

  test("one of our own named buttons is a cta click, and any other link is not reported", () => {
    expect(classifyLink({ href: "/guides", cta: "lang-switch", text: "TR" }, at, shops)).toEqual({ event: "cta_click", cta_id: "lang-switch", link_url: "https://magiccosmetics.co.uk/guides", link_text: "TR" });
    expect(classifyLink({ href: "/guides", cta: null, text: "Guides" }, at, shops)).toBeNull();
    expect(classifyLink({ href: "https://example.com/", cta: null, text: "Elsewhere" }, at, shops)).toBeNull();
    expect(classifyLink({ href: null, cta: null, text: "Not a link" }, at, shops)).toBeNull();
  });

  test("only web addresses are passed on, and the text is kept short", () => {
    expect(classifyLink({ href: "mailto:hello@example.com", cta: "email", text: "Email us" }, at, shops)).toEqual({ event: "cta_click", cta_id: "email", link_url: "", link_text: "Email us" });
    expect(classifyLink({ href: "/", cta: "x", text: "a".repeat(200) }, at, shops)?.link_text).toHaveLength(80);
  });

  test("a link back to the page's own host is never a shop click", () => {
    expect(classifyLink({ href: "https://magiccosmetics.co.uk/collections/curl-care", cta: null, text: "Curl care" }, "magiccosmetics.co.uk", ["magiccosmetics.co.uk"])).toBeNull();
  });

  test("the stores Shop now leads to are known", () => {
    expect(SHOP_HOSTS).toContain(new URL(SHOP_URL).host);
    if (TR_SHOP_URL) expect(SHOP_HOSTS).toContain(new URL(TR_SHOP_URL).host);
  });
});

const BEFORE =
  "default-src 'self'; " +
  "script-src 'self' 'unsafe-inline'; " +
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src 'self' data: https://fonts.gstatic.com; " +
  "img-src 'self' data: https:; media-src 'self' blob: https:; " +
  "connect-src 'self' https:; " +
  "frame-src 'self' https://auth.higgsfield.app https://auth.higgsfield-dev.app; " +
  "base-uri 'self'; form-action 'self' https://shop.magiccosmetics.co.uk";

const directives = (csp: string) =>
  Object.fromEntries(
    csp.split("; ").map((d) => {
      const [name, ...values] = d.split(" ");
      return [name, values];
    }),
  );

describe("the Content Security Policy", () => {
  test("without measurement it is exactly what it was before", () => {
    expect(contentSecurityPolicy(false)).toBe(BEFORE);
  });

  test("with measurement only script-src and style-src grow, and never with eval", () => {
    const off = directives(contentSecurityPolicy(false));
    const on = directives(contentSecurityPolicy(true));
    expect(Object.keys(on)).toEqual(Object.keys(off));
    for (const name of Object.keys(off)) if (name !== "script-src" && name !== "style-src") expect(on[name]).toEqual(off[name]);
    expect(on["script-src"]).toEqual(expect.arrayContaining([...off["script-src"], "https://www.googletagmanager.com", "https://*.clarity.ms", "https://connect.facebook.net", "https://analytics.tiktok.com"]));
    expect(on["script-src"]).not.toContain("'unsafe-eval'");
    expect(on["style-src"]).toEqual([...off["style-src"], "https://tagmanager.google.com"]);
  });

  test("the response header follows the container ID", () => {
    const header = () => applySecurityHeaders(new Response("ok")).headers.get("Content-Security-Policy");
    MEASUREMENT.gtmId = "";
    expect(header()).toBe(contentSecurityPolicy(false));
    MEASUREMENT.gtmId = "GTM-TEST123";
    expect(header()).toBe(contentSecurityPolicy(true));
  });

  test("on a production host it only adds frame-ancestors, with measurement or without", () => {
    for (const measurement of [false, true]) {
      expect(contentSecurityPolicy(measurement, true)).toBe(`${contentSecurityPolicy(measurement)}; frame-ancestors 'none'`);
    }
    expect(contentSecurityPolicy(true)).not.toContain("frame-ancestors");
  });

  test("the production response carries the measurement hosts and frame-ancestors together, a preview only the first", () => {
    const production = applySecurityHeaders(new Response("ok"), new Request("https://magiccosmetics.co.uk/"));
    expect(production.headers.get("Content-Security-Policy")).toBe(contentSecurityPolicy(true, true));
    const preview = applySecurityHeaders(new Response("ok"), new Request("https://magiccosmetics.acme.workers.dev/"));
    expect(preview.headers.get("Content-Security-Policy")).toBe(contentSecurityPolicy(true, false));
  });
});

type Listener = (e: unknown) => void;

class FakeElement {
  tag: string;
  attrs: Record<string, string>;
  textContent: string;
  parent: FakeElement | null;
  constructor(tag: string, attrs: Record<string, string> = {}, textContent = "", parent: FakeElement | null = null) {
    this.tag = tag;
    this.attrs = attrs;
    this.textContent = textContent;
    this.parent = parent;
  }
  getAttribute(name: string) {
    return this.attrs[name] ?? null;
  }
  closest(selector: string): FakeElement | null {
    const matches = (el: FakeElement) => (selector === "[data-cta]" ? "data-cta" in el.attrs : selector === "a[href]" ? el.tag === "a" && "href" in el.attrs : false);
    if (matches(this)) return this;
    for (let el = this.parent; el; el = el.parent) if (matches(el)) return el;
    return null;
  }
}

/** Just enough of a browser for the loader: storage, cookies, the data layer, script tags and document clicks. */
function installBrowser(options: { host?: string; saved?: Consent; savedAt?: number; cookies?: string[] } = {}) {
  const host = options.host ?? "magiccosmetics.co.uk";
  const storage = new Map<string, string>();
  if (options.saved) storage.set(CONSENT_KEY, serializeConsent(options.saved, options.savedAt ?? Date.now()));
  const cookieWrites: string[] = [];
  const scripts: Array<{ id: string; src: string }> = [];
  const documentListeners: Record<string, Listener[]> = {};
  const location = {
    hostname: host,
    host,
    pathname: "/",
    search: "",
    href: `https://${host}/`,
    reloads: 0,
    reload() {
      this.reloads += 1;
    },
  };
  const win = {
    location,
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => void storage.set(key, value) },
    addEventListener: () => {},
    dataLayer: undefined as unknown[] | undefined,
  };
  const doc = {
    title: "Magic Cosmetics",
    referrer: "",
    documentElement: { dataset: { locale: "en" } },
    head: { appendChild: (el: { id: string; src: string }) => void scripts.push(el) },
    getElementById: (id: string) => scripts.find((s) => s.id === id) ?? null,
    createElement: () => ({ id: "", src: "", async: false }),
    addEventListener: (type: string, fn: Listener) => {
      (documentListeners[type] ??= []).push(fn);
    },
    removeEventListener: (type: string, fn: Listener) => {
      documentListeners[type] = (documentListeners[type] ?? []).filter((f) => f !== fn);
    },
    get cookie() {
      return (options.cookies ?? []).join("; ");
    },
    set cookie(value: string) {
      cookieWrites.push(value);
    },
  };
  Object.assign(globalThis, { window: win, document: doc, Element: FakeElement });
  const isCommand = (entry: unknown) => typeof entry === "object" && entry !== null && "length" in entry;
  return {
    location,
    scripts,
    cookieWrites,
    click(target: FakeElement, button = 0) {
      for (const fn of documentListeners.click ?? []) fn({ target, button });
    },
    /** Everything pushed to the data layer, with gtag() commands as plain arrays. */
    layer: () => (win.dataLayer ?? []).map((entry) => (isCommand(entry) ? Array.from(entry as ArrayLike<unknown>) : entry)),
    events: (name: string) => (win.dataLayer ?? []).filter((e) => !isCommand(e) && (e as { event?: string }).event === name),
  };
}

describe("the Tag Manager loader in a browser", () => {
  test("before a choice the container stays out and Tag Manager is told everything is denied", () => {
    const b = installBrowser();
    const m = startMeasurement();
    expect(b.layer()).toEqual([["consent", "default", GOOGLE_DEFAULT_CONSENT]]);
    expect(b.scripts).toEqual([]);
    m.stop();
  });

  test("Accept all: the update goes in first, then the container loads, then the first page view is reported", () => {
    const b = installBrowser();
    const m = startMeasurement();
    saveConsent(ALL);
    const layer = b.layer();
    expect(layer[1]).toEqual(["consent", "update", toGoogleConsent(ALL)]);
    expect(layer[2]).toMatchObject({ event: "gtm.js" });
    expect(layer[3]).toMatchObject({ event: "spa_page_view", page_path: "/", locale: "en", page_title: "Magic Cosmetics" });
    expect(b.scripts.map((s) => s.src)).toEqual(["https://www.googletagmanager.com/gtm.js?id=GTM-TEST123"]);
    m.stop();
  });

  test("Reject all: no container, and the cookies of the measurement tools are cleared", () => {
    const b = installBrowser({ cookies: ["mc_lang=en", "_ga=GA1.1.1", "_fbp=fb.1.1"] });
    const m = startMeasurement();
    saveConsent(NONE);
    expect(b.scripts).toEqual([]);
    expect(b.layer()[1]).toEqual(["consent", "update", GOOGLE_DEFAULT_CONSENT]);
    expect(new Set(b.cookieWrites.map((w) => w.split("=")[0]))).toEqual(new Set(["_ga", "_fbp"]));
    expect(b.cookieWrites.every((w) => w.includes("Max-Age=0"))).toBe(true);
    expect(b.location.reloads).toBe(0);
    m.stop();
  });

  test("a returning visitor's saved choice is applied at once", () => {
    const b = installBrowser({ saved: { analytics: true, marketing: false } });
    const m = startMeasurement();
    expect(b.layer()[1]).toEqual(["consent", "update", toGoogleConsent({ analytics: true, marketing: false })]);
    expect(b.scripts).toHaveLength(1);
    expect(b.events("spa_page_view")).toHaveLength(1);
    m.stop();
  });

  test("a choice older than six months is asked for again", () => {
    const b = installBrowser({ saved: ALL, savedAt: Date.now() - CONSENT_MAX_AGE_MS - 1000 });
    const m = startMeasurement();
    expect(b.layer()).toEqual([["consent", "default", GOOGLE_DEFAULT_CONSENT]]);
    expect(b.scripts).toEqual([]);
    m.stop();
  });

  test("taking a permission back after the container has loaded clears the cookies and reloads the page", async () => {
    const b = installBrowser({ cookies: ["_ga=GA1.1.1", "_clck=abc"] });
    const m = startMeasurement();
    saveConsent(ALL);
    saveConsent({ analytics: true, marketing: false });
    expect(b.location.reloads).toBe(1);
    expect(b.cookieWrites.length).toBeGreaterThan(0);
    // Nothing is reported while the page is on its way out.
    const before = b.layer().length;
    b.click(new FakeElement("a", { href: `${SHOP_URL}/`, "data-cta": "x" }, "Shop now"));
    m.pageView();
    await Bun.sleep(80);
    expect(b.layer().length).toBe(before);
    m.stop();
  });

  test("adding a permission later does not reload: tags that were waiting get a trigger instead", () => {
    const b = installBrowser();
    const m = startMeasurement();
    saveConsent({ analytics: true, marketing: false });
    saveConsent(ALL);
    expect(b.location.reloads).toBe(0);
    expect(b.scripts).toHaveLength(1);
    expect(b.events("consent_marketing_granted")).toHaveLength(1);
    expect(b.events("consent_analytics_granted")).toHaveLength(0);
    m.stop();
  });

  test("each page is reported once, and moving to another page adds one more", async () => {
    const b = installBrowser({ saved: { analytics: true, marketing: false } });
    const m = startMeasurement();
    m.pageView();
    await Bun.sleep(80);
    expect(b.events("spa_page_view")).toHaveLength(1);
    b.location.pathname = "/guides";
    b.location.href = "https://magiccosmetics.co.uk/guides";
    m.pageView();
    m.pageView();
    await Bun.sleep(80);
    const views = b.events("spa_page_view");
    expect(views).toHaveLength(2);
    expect(views[1]).toMatchObject({ page_path: "/guides", page_referrer: "https://magiccosmetics.co.uk/" });
    m.stop();
  });

  test("clicks: a shop link and a named button are reported, a plain link and a right click are not, and nothing before consent", () => {
    // The preview address tracks only because it is listed, which also covers testHosts.
    MEASUREMENT.testHosts = ["magiccosmetics-uk.higgsfield.app"];
    const b = installBrowser({ host: "magiccosmetics-uk.higgsfield.app" });
    const m = startMeasurement();
    const shopLink = new FakeElement("a", { href: `${SHOP_URL}/products/curl-cream-200ml`, "data-cta": "float-shop-now" }, "Shop now");
    const inside = new FakeElement("span", {}, "Shop now", shopLink);
    b.click(inside);
    expect(b.events("shop_click")).toHaveLength(0);

    saveConsent({ analytics: true, marketing: false });
    b.click(inside);
    b.click(inside, 2);
    b.click(new FakeElement("a", { href: "/guides" }, "Guides"));
    b.click(new FakeElement("button", { "data-cta": "cookie-demo" }, "Open"));
    expect(b.events("shop_click")).toEqual([{ event: "shop_click", cta_id: "float-shop-now", link_url: `${SHOP_URL}/products/curl-cream-200ml`, link_text: "Shop now", locale: "en" }]);
    expect(b.events("cta_click")).toEqual([{ event: "cta_click", cta_id: "cookie-demo", link_url: "", link_text: "Open", locale: "en" }]);
    m.stop();
  });

  test("never on the preview address, and never without a container ID", () => {
    const preview = installBrowser({ host: "magiccosmetics-uk.higgsfield.app", saved: ALL });
    startMeasurement().stop();
    expect(preview.layer()).toEqual([]);
    expect(preview.scripts).toEqual([]);

    MEASUREMENT.gtmId = "";
    const live = installBrowser({ saved: ALL });
    startMeasurement().stop();
    expect(live.layer()).toEqual([]);
    expect(live.scripts).toEqual([]);
  });

  test("the cookie card renders nothing on the server", () => {
    expect(renderToString(createElement(ConsentBanner))).toBe("");
  });
});
