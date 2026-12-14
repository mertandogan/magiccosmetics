import { describe, expect, test } from "bun:test";
import { COLLECTIONS, PRODUCTS, SHOP_URL, TR_SHOP_URL, TR_STORE_COLLECTIONS, TR_STORE_PRODUCTS, productByKey, shopCollectionUrl, shopFor, shopUrl, storeCollectionUrlFor, storeUrlFor } from "../src/site/data";

/** Whether the English store has a page of its own for this product (shopUrl falls back to the store's front page when it has none). */
const hasEnglishStorePage = (url: string) => new URL(url).pathname.startsWith("/products/");

describe("the Turkish store links", () => {
  test("the store address is a bare https origin, so the paths added to it are never doubled up", () => {
    if (!TR_SHOP_URL) return;
    expect(TR_SHOP_URL).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    expect(TR_SHOP_URL).not.toBe(SHOP_URL);
  });

  test("Shop now goes to the Turkish store once it is set, and to the contact page as coming soon before that", () => {
    expect(shopFor("tr")).toEqual(TR_SHOP_URL ? { href: TR_SHOP_URL, ready: true } : { href: "/pages/contact", ready: false });
    expect(shopFor("en")).toEqual({ href: SHOP_URL, ready: true });
  });

  test("every handle is for one of our products, and every product that has a page in the English store has one in the Turkish store", () => {
    for (const key of Object.keys(TR_STORE_PRODUCTS)) expect(productByKey(key)).toBeDefined();
    for (const handle of Object.values(TR_STORE_PRODUCTS)) expect(handle).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const p of PRODUCTS) {
      if (hasEnglishStorePage(shopUrl(p))) expect(TR_STORE_PRODUCTS[p.key]).toBeDefined();
    }
  });

  test("a product in the Turkish store is <store>/products/<handle>, null before the store is set, and the English links do not change", () => {
    for (const p of PRODUCTS) {
      expect(storeUrlFor(p, "en")).toBe(shopUrl(p));
      const handle = TR_STORE_PRODUCTS[p.key];
      expect(storeUrlFor(p, "tr")).toBe(TR_SHOP_URL && handle ? `${TR_SHOP_URL}/products/${handle}` : null);
    }
  });

  test("a collection in the Turkish store is <store>/collections/<handle>, an unknown one goes to the whole catalogue, and the English links do not change", () => {
    for (const key of Object.keys(COLLECTIONS)) {
      expect(storeCollectionUrlFor(key, "en")).toBe(shopCollectionUrl(key));
      // Both collections of this site have a collection of their own in the Turkish store.
      expect(TR_STORE_COLLECTIONS[key]).toBeDefined();
      expect(storeCollectionUrlFor(key, "tr")).toBe(TR_SHOP_URL ? `${TR_SHOP_URL}/collections/${TR_STORE_COLLECTIONS[key]}` : null);
    }
    expect(storeCollectionUrlFor("no-such-collection", "tr")).toBe(TR_SHOP_URL ? `${TR_SHOP_URL}/collections/all` : null);
  });
});
