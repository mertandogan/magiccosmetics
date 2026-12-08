import { describe, expect, test } from "bun:test";
import { legacyRedirect } from "../src/lib/legacy-redirects.server";
import { PRODUCTS, shopUrl } from "../src/site/data";

const SHOP = "https://shop.magiccosmetics.co.uk";
const HERE = "https://magiccosmetics.co.uk";
const moved = { shopOrigin: SHOP };
const notMoved = { shopOrigin: null };
const go = (url: string, options = moved) => legacyRedirect(new URL(url), options);

/** The products of this site that have a handle in the store, with that handle. */
const mapped = PRODUCTS.flatMap((p) => {
  const path = new URL(shopUrl(p)).pathname;
  return path.startsWith("/products/") ? [{ key: p.key, handle: path.slice("/products/".length) }] : [];
});

describe("www hosts", () => {
  test("go to the host without www, keeping path and query, before and after the store moves", () => {
    for (const options of [notMoved, moved]) {
      expect(go("https://www.magiccosmetics.co.uk/", options)).toBe(`${HERE}/`);
      expect(go("https://www.magiccosmetics.co.uk/guides/how-to-define-curls?utm_source=x", options)).toBe(`${HERE}/guides/how-to-define-curls?utm_source=x`);
      expect(go("https://www.magiccosmetics.com.tr/pages/about", options)).toBe("https://magiccosmetics.com.tr/pages/about");
    }
  });

  test("an old store address on www goes to its final place in one hop", () => {
    expect(go("https://www.magiccosmetics.co.uk/products/magic-cosmetics-curl-cream-200ml")).toBe(`${HERE}/products/curl-cream-200ml`);
    expect(go("https://www.magiccosmetics.co.uk/cart?x=1")).toBe(`${SHOP}/cart?x=1`);
    expect(go("https://www.magiccosmetics.co.uk/products/magic-cosmetics-curl-cream-200ml", notMoved)).toBe(`${HERE}/products/magic-cosmetics-curl-cream-200ml`);
  });
});

describe("before the store moves (the main domain is still the store)", () => {
  test("nothing on the main domain is redirected", () => {
    for (const path of ["/", "/products/magic-cosmetics-curl-cream-200ml", "/collections/curl-care-treatment", "/pages/about-us", "/cart", "/account/login", "/search?q=wax"]) {
      expect(go(`${HERE}${path}`, notMoved)).toBeNull();
    }
  });
});

describe("old store addresses on the English domain, after the store moved", () => {
  test("there are products with a store handle, and each old product address goes to its page here", () => {
    expect(mapped.length).toBeGreaterThanOrEqual(11);
    for (const { key, handle } of mapped) {
      expect(go(`${HERE}/products/${handle}`)).toBe(`${HERE}/products/${key}`);
      expect(go(`${HERE}/products/${handle}/`)).toBe(`${HERE}/products/${key}`);
      expect(go(`${HERE}/collections/curl-care-treatment/products/${handle}`)).toBe(`${HERE}/products/${key}`);
    }
  });

  test("a store product without a page here goes to the store, with the same path and query", () => {
    expect(go(`${HERE}/products/magic-cosmetics-hair-spray-400-ml`)).toBe(`${SHOP}/products/magic-cosmetics-hair-spray-400-ml`);
    expect(go(`${HERE}/products/magic-cosmetics-hair-spray-400-ml?variant=123&utm_source=ad`)).toBe(`${SHOP}/products/magic-cosmetics-hair-spray-400-ml?variant=123&utm_source=ad`);
    expect(go(`${HERE}/collections/aftershave-cologne/products/magic-cosmetics-hair-spray-400-ml`)).toBe(`${SHOP}/collections/aftershave-cologne/products/magic-cosmetics-hair-spray-400-ml`);
  });

  test("this site's own product pages are served, not redirected", () => {
    for (const { key } of mapped) expect(go(`${HERE}/products/${key}`)).toBeNull();
  });

  test("collections", () => {
    expect(go(`${HERE}/collections/curl-care-treatment`)).toBe(`${HERE}/collections/curl-care`);
    expect(go(`${HERE}/collections/powder-wax`)).toBe(`${HERE}/collections/styling-powder`);
    expect(go(`${HERE}/collections/curl-care`)).toBeNull();
    expect(go(`${HERE}/collections/styling-powder`)).toBeNull();
    expect(go(`${HERE}/collections/aftershave-cologne`)).toBe(`${SHOP}/collections/aftershave-cologne`);
    expect(go(`${HERE}/collections/all?sort_by=price-ascending`)).toBe(`${SHOP}/collections/all?sort_by=price-ascending`);
    expect(go(`${HERE}/collections`)).toBe(`${SHOP}/collections`);
    expect(go(`${HERE}/collections/curl-care-treatment/vendor`)).toBe(`${SHOP}/collections/curl-care-treatment/vendor`);
  });

  test("pages", () => {
    expect(go(`${HERE}/pages/about-us`)).toBe(`${HERE}/pages/about`);
    expect(go("http://magiccosmetics.co.uk/pages/about-us?x=1")).toBe(`${HERE}/pages/about?x=1`);
    expect(go(`${HERE}/pages/delivery-information`)).toBe(`${HERE}/pages/delivery`);
    expect(go(`${HERE}/pages/about`)).toBeNull();
    expect(go(`${HERE}/pages/delivery`)).toBeNull();
    expect(go(`${HERE}/pages/contact`)).toBeNull();
    expect(go(`${HERE}/pages/terms-conditions`)).toBe(`${SHOP}/pages/terms-conditions`);
    expect(go(`${HERE}/pages/privacy-policy-and-cookies`)).toBe(`${SHOP}/pages/privacy-policy-and-cookies`);
    expect(go(`${HERE}/pages/wishlist`)).toBe(`${SHOP}/pages/wishlist`);
  });

  test("parts of the store that this site does not have go to the store", () => {
    for (const path of ["/cart", "/cart/add", "/cart.js", "/account", "/account/login", "/checkout", "/checkouts/abc123", "/search?q=wax", "/policies/refund-policy", "/blogs/news/a-post", "/cdn/shop/files/a.jpg", "/products.json", "/collections.json", "/products/magic-cosmetics-curl-cream-200ml.json"]) {
      expect(go(`${HERE}${path}`)).toBe(`${SHOP}${path}`);
    }
  });

  test("this site's own addresses are served", () => {
    for (const path of ["/", "/guides", "/guides/how-to-define-curls", "/blog", "/blog/a-post", "/sitemap.xml", "/robots.txt", "/llms.txt", "/assets/world/scene-01.mp4", "/favicon.svg", "/api/blog/posts", "/_serverFn/abc", "/cartography", "/accounting"]) {
      expect(go(`${HERE}${path}`)).toBeNull();
    }
  });

  test("a broken percent escape does not throw and goes to the store", () => {
    expect(go(`${HERE}/products/%E0%A4%A`)).toBe(`${SHOP}/products/%E0%A4%A`);
    expect(go(`${HERE}/collections/%E0%A4%A`)).toBe(`${SHOP}/collections/%E0%A4%A`);
    expect(go(`${HERE}/pages/%E0%A4%A`)).toBe(`${SHOP}/pages/%E0%A4%A`);
  });

  test("names that exist on every object are not mistaken for pages or collections", () => {
    expect(go(`${HERE}/pages/constructor`)).toBe(`${SHOP}/pages/constructor`);
    expect(go(`${HERE}/collections/__proto__`)).toBe(`${SHOP}/collections/__proto__`);
  });

  test("other hosts and the Turkish domain are never sent to the English store", () => {
    expect(go("https://magiccosmetics.com.tr/products/magic-cosmetics-curl-cream-200ml")).toBeNull();
    expect(go("https://magiccosmetics.acme.workers.dev/products/magic-cosmetics-curl-cream-200ml")).toBeNull();
    expect(go("http://localhost:8787/cart")).toBeNull();
  });

  test("a redirect to this site never redirects again (no loops)", () => {
    const samples = [
      ...mapped.map(({ handle }) => `${HERE}/products/${handle}`),
      `${HERE}/collections/curl-care-treatment`,
      `${HERE}/collections/powder-wax`,
      `${HERE}/pages/about-us`,
      `${HERE}/pages/delivery-information`,
      "https://www.magiccosmetics.co.uk/products/magic-cosmetics-curl-cream-200ml",
    ];
    for (const sample of samples) {
      const target = go(sample);
      expect(target).not.toBeNull();
      if (target && target.startsWith(HERE)) expect(go(target)).toBeNull();
    }
  });
});
