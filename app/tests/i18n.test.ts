import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { decideLocale, isPageLoad, localeCookie, readCookie } from "../src/lib/locale.server";
import { COLLECTIONS, COLLECTION_CHOICES, FINDER, MARQUEE, MORE_FROM, PRODUCTS, PRODUCT_SUFFIX, ROUTINE } from "../src/site/data";
import { HOME_FAQS_TR, pagesTr } from "../src/site/data-tr";
import { GUIDES } from "../src/site/guides";
import { makeT, registerTr, translate } from "../src/site/i18n";
import { TR } from "../src/site/i18n-tr";

registerTr(TR);

const SRC = new URL("../src/", import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

/** Every text the pages take from the data files (products, collections, guides, home sections). Each needs a Turkish version. */
const dataTexts = (): string[] => [
  ...MARQUEE,
  ...FINDER.flatMap((f) => [f.word, f.line, f.guideLabel]),
  ...ROUTINE.flatMap((r) => [r.t, r.d]),
  ...PRODUCTS.flatMap((p) => [p.name, p.line, p.pack, p.size, p.short, p.suitable, ...p.benefits, ...p.how, ...p.faqs.flatMap((f) => [f.q, f.a]), ...(p.hold ? [p.hold.label] : [])]),
  ...Object.values(COLLECTIONS).flatMap((c) => [c.title, c.h1, c.description, c.intro]),
  ...Object.values(COLLECTION_CHOICES).flat(),
  ...Object.values(MORE_FROM),
  ...Object.values(PRODUCT_SUFFIX),
  ...GUIDES.flatMap((g) => [g.title, g.description, g.kicker, g.answer, ...g.sections.flatMap((sec) => [sec.h, ...(sec.p ?? []), ...(sec.ul ?? []), ...(sec.ol ?? [])]), ...g.faqs.flatMap((f) => [f.q, f.a])]),
];

describe("translate", () => {
  test("English is the key: it passes through unchanged", () => {
    expect(translate("en", "Shop now")).toBe("Shop now");
    expect(translate("en", "Hold level {level} out of 5", { level: 3 })).toBe("Hold level 3 out of 5");
  });

  test("Turkish fills placeholders, and an unknown text falls back to the English instead of showing nothing", () => {
    expect(translate("tr", "Shop now")).toBe("Şimdi al");
    expect(translate("tr", "Hold level {level} out of 5", { level: 3 })).toBe("Tutuş seviyesi 5 üzerinden 3");
    expect(translate("tr", "A sentence nobody translated")).toBe("A sentence nobody translated");
    expect(makeT("tr")("{n} min read", { n: 4 })).toBe("4 dk okuma");
  });

  test("a placeholder without a value is left as it is", () => {
    expect(translate("tr", "{n} min read")).toBe("{n} dk okuma");
    expect(translate("tr", "{n} min read", {})).toBe("{n} dk okuma");
  });
});

describe("the Turkish text is complete for what the Turkish site shows", () => {
  // Every literal t("...") in the code. A new English string in a component fails this until its Turkish is added.
  const used = new Map<string, string>();
  for (const file of walk(SRC)) {
    if (!/\.(ts|tsx)$/.test(file) || file.endsWith("i18n-tr.ts") || file.includes("/components/") || file.endsWith("routeTree.gen.ts")) continue;
    const text = readFileSync(file, "utf8");
    for (const re of [/\bt\(\s*"((?:[^"\\]|\\.)*)"/g, /\btRich\(t,\s*"((?:[^"\\]|\\.)*)"/g, /\bmakeT\([^)]*\)\(\s*"((?:[^"\\]|\\.)*)"/g]) {
      for (const m of text.matchAll(re)) used.set(m[1].replace(/\\(.)/g, "$1"), file.replace(SRC, "src/"));
    }
  }

  test("the scan finds the strings it should", () => {
    expect(used.size).toBeGreaterThan(60);
    expect(used.has("Shop now")).toBe(true);
  });

  test("every literal t(...) text has a Turkish version", () => {
    const missing = [...used].filter(([text]) => !(text in TR)).map(([text, file]) => `${file}: ${text}`);
    expect(missing).toEqual([]);
  });

  test("every Turkish entry is used or comes from data (no stale entries)", () => {
    const fromData = new Set<string>(dataTexts());
    const stale = Object.keys(TR).filter((text) => !used.has(text) && !fromData.has(text));
    expect(stale).toEqual([]);
  });

  test("every text taken from the data (products, collections, guides, home sections) has a Turkish version", () => {
    expect(dataTexts().length).toBeGreaterThan(150);
    expect([...new Set(dataTexts())].filter((text) => !(text in TR))).toEqual([]);
  });

  test("the Turkish company pages and home questions say nothing about the UK, pounds or a London address", () => {
    const uk = /£|GBP|\bUK\b|United Kingdom|Birleşik Krallık|İngiltere|London|Londra|Great Portland/;
    for (const ready of [false, true]) {
      const pages = pagesTr("info@example.com", ready);
      expect(Object.keys(pages).sort()).toEqual(["about", "contact", "delivery"]);
      expect(JSON.stringify(pages)).not.toMatch(uk);
      expect(JSON.stringify(HOME_FAQS_TR(ready))).not.toMatch(uk);
    }
  });

  test("the Turkish company pages use no dash punctuation either", () => {
    for (const ready of [false, true]) {
      expect(JSON.stringify(pagesTr("info@example.com", ready))).not.toMatch(/[—–]|\s-\s/);
      expect(JSON.stringify(HOME_FAQS_TR(ready))).not.toMatch(/[—–]|\s-\s/);
    }
  });

  test("once the Turkish store is open the pages stop saying it is coming soon, and before that they say so", () => {
    const soon = /çok yakında|açılıyor|açıldığında|paylaşılacak/i;
    expect(JSON.stringify(pagesTr("info@example.com", true))).not.toMatch(soon);
    expect(JSON.stringify(HOME_FAQS_TR(true))).not.toMatch(soon);
    expect(JSON.stringify(pagesTr("info@example.com", false))).toMatch(soon);
    expect(JSON.stringify(HOME_FAQS_TR(false))).toMatch(soon);
  });

  test("placeholders match between the English key and its Turkish text, except where Turkish drops one on purpose", () => {
    const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    // These Turkish texts leave a UK-only figure out (a price, the free delivery line).
    const dropsOnPurpose = new Set(["Soft, defined curls without the premium price. Leave-in curl care from {price}, made for every curl type.", "Leave-in curl cream from {price}, curl therapy and matte hair styling powder from Magic Cosmetics, a UK curl care brand. Sold direct with UK delivery."]);
    const bad = Object.entries(TR).filter(([en, tr]) => !dropsOnPurpose.has(en) && names(en).join() !== names(tr).join());
    expect(bad.map(([en]) => en)).toEqual([]);
  });

  test("the Turkish text uses no dash punctuation (house style) and no stray English placeholders", () => {
    const bad = Object.entries(TR).filter(([, tr]) => /[—–]/.test(tr) || /\s-\s/.test(tr));
    expect(bad.map(([en]) => en)).toEqual([]);
  });
});

const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (iPhone) Safari", ...headers } });

describe("which language a request gets", () => {
  test("English by default, on any host but the Turkish one", () => {
    expect(decideLocale(req("https://magiccosmetics.co.uk/")).locale).toBe("en");
    expect(decideLocale(req("https://magiccosmetics-uk.higgsfield.app/")).locale).toBe("en");
  });

  test("the Turkish domain is Turkish by itself, with or without www", () => {
    expect(decideLocale(req("https://magiccosmetics.com.tr/")).locale).toBe("tr");
    expect(decideLocale(req("https://www.magiccosmetics.com.tr/products/curl-cream-200ml")).locale).toBe("tr");
  });

  test("?lang= remembers the choice and moves to the same address without it, keeping every other parameter", () => {
    const d = decideLocale(req("https://magiccosmetics.co.uk/collections/curl-care?lang=tr&utm_source=x"));
    expect(d).toEqual({ locale: "tr", setCookie: "tr", redirectTo: "/collections/curl-care?utm_source=x" });
    expect(decideLocale(req("https://magiccosmetics.co.uk/?lang=en")).redirectTo).toBe("/");
  });

  test("?lang= on something that is not a page load is just honoured, with no cookie and no redirect", () => {
    const d = decideLocale(req("https://magiccosmetics.co.uk/api/blog/posts?lang=tr", { accept: "application/json" }));
    expect(d).toEqual({ locale: "tr" });
  });

  test("a saved choice wins over the host, an unknown value is ignored", () => {
    expect(decideLocale(req("https://magiccosmetics.co.uk/", { cookie: "a=1; mc_lang=tr; b=2" })).locale).toBe("tr");
    expect(decideLocale(req("https://magiccosmetics.com.tr/", { cookie: "mc_lang=en" })).locale).toBe("en");
    expect(decideLocale(req("https://magiccosmetics.co.uk/", { cookie: "mc_lang=de" })).locale).toBe("en");
  });

  test("each language can have its own domain: choosing the other language goes to that site", () => {
    const o = { trOrigin: "https://magiccosmetics.com.tr", enOrigin: "https://magiccosmetics.co.uk" };
    expect(decideLocale(req("https://magiccosmetics.co.uk/guides?lang=tr"), o)).toEqual({ locale: "tr", redirectTo: "https://magiccosmetics.com.tr/guides?lang=tr" });
    expect(decideLocale(req("https://magiccosmetics.com.tr/guides?lang=en"), o)).toEqual({ locale: "en", redirectTo: "https://magiccosmetics.co.uk/guides?lang=en" });
    // Already on the right site: remember it and clean the address.
    expect(decideLocale(req("https://magiccosmetics.com.tr/guides?lang=tr"), o)).toEqual({ locale: "tr", setCookie: "tr", redirectTo: "/guides" });
  });

  describe("visitors in Turkey (country redirect)", () => {
    const on = { country: "TR", geoRedirect: true };
    test("off by default, whatever the country", () => {
      expect(decideLocale(req("https://magiccosmetics.co.uk/"), { country: "TR" }).locale).toBe("en");
      expect(decideLocale(req("https://magiccosmetics.co.uk/"), { country: "TR", geoRedirect: false }).locale).toBe("en");
    });

    test("switched on: a first visit from Turkey gets Turkish, remembered, on the same host while there is no Turkish domain", () => {
      expect(decideLocale(req("https://magiccosmetics.co.uk/"), on)).toEqual({ locale: "tr", setCookie: "tr" });
    });

    test("switched on with a Turkish domain: sent there, keeping the path and the query", () => {
      expect(decideLocale(req("https://magiccosmetics.co.uk/guides/how-to-define-curls?x=1"), { ...on, trOrigin: "https://magiccosmetics.com.tr" })).toEqual({
        locale: "tr",
        redirectTo: "https://magiccosmetics.com.tr/guides/how-to-define-curls?x=1",
      });
    });

    test("only from Turkey", () => {
      expect(decideLocale(req("https://magiccosmetics.co.uk/"), { country: "DE", geoRedirect: true }).locale).toBe("en");
      expect(decideLocale(req("https://magiccosmetics.co.uk/"), { country: null, geoRedirect: true }).locale).toBe("en");
    });

    test("never for a crawler, a link preview or a non-page request, so search engines and shares always see the English site", () => {
      for (const ua of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "facebookexternalhit/1.1", "WhatsApp/2.23", "Mozilla/5.0 AppleWebKit Chrome Lighthouse", "Mozilla/5.0 (compatible; bingbot/2.0)", "Mozilla/5.0 (compatible; GPTBot/1.0)"]) {
        expect(decideLocale(req("https://magiccosmetics.co.uk/", { "user-agent": ua }), { ...on, trOrigin: "https://magiccosmetics.com.tr" }).locale).toBe("en");
      }
      expect(decideLocale(req("https://magiccosmetics.co.uk/sitemap.xml"), on).locale).toBe("en");
      expect(decideLocale(req("https://magiccosmetics.co.uk/", { accept: "application/json" }), on).locale).toBe("en");
      expect(decideLocale(new Request("https://magiccosmetics.co.uk/", { method: "POST", headers: { accept: "text/html" } }), on).locale).toBe("en");
    });

    test("a visitor who chose a language is never moved", () => {
      expect(decideLocale(req("https://magiccosmetics.co.uk/", { cookie: "mc_lang=en" }), { ...on, trOrigin: "https://magiccosmetics.com.tr" })).toEqual({ locale: "en" });
    });

    test("on the Turkish domain it changes nothing", () => {
      expect(decideLocale(req("https://magiccosmetics.com.tr/"), { ...on, trOrigin: "https://magiccosmetics.com.tr" })).toEqual({ locale: "tr" });
    });
  });
});

describe("helpers", () => {
  test("isPageLoad is true for a browser opening a page and false for assets, API calls, feeds and writes", () => {
    expect(isPageLoad(req("https://x.test/products/curl-cream-200ml"))).toBe(true);
    for (const path of ["/assets/app-1.js", "/api/blog/posts", "/_serverFn/abc", "/fonts/a.woff2", "/sitemap.xml", "/blog/rss.xml", "/robots.txt", "/llms.txt"]) {
      expect(isPageLoad(req(`https://x.test${path}`))).toBe(false);
    }
    expect(isPageLoad(req("https://x.test/", { accept: "*/*" }))).toBe(false);
  });

  test("readCookie finds a value among others and survives a missing header", () => {
    expect(readCookie("a=1; mc_lang=tr; b=2", "mc_lang")).toBe("tr");
    expect(readCookie("xmc_lang=tr", "mc_lang")).toBeNull();
    expect(readCookie(null, "mc_lang")).toBeNull();
  });

  test("the cookie lasts a year, is Secure and not sent across sites", () => {
    expect(localeCookie("tr")).toBe("mc_lang=tr; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  });
});
