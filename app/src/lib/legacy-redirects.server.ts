import { COLLECTIONS, collectionKeyForStoreHandle, productByKey, productKeyForStoreHandle } from "../site/data";

export type LegacyRedirectOptions = {
  /**
   * Origin of the Shopify store once it has moved off the main domain (no trailing slash), e.g. https://shop.magiccosmetics.co.uk.
   * null while the store still lives on the main domain: then nothing is sent to the store, because the main domain IS the store.
   */
  shopOrigin: string | null;
};

/** Each www host belongs to the host without it: one address per page keeps search engines and links consistent. */
const WWW_TO_APEX: Record<string, string> = {
  "www.magiccosmetics.co.uk": "magiccosmetics.co.uk",
  "www.magiccosmetics.com.tr": "magiccosmetics.com.tr",
};

/** The English domain, which was the Shopify store until this site took it over. Only its old addresses are redirected. */
const OLD_STORE_HOST = "magiccosmetics.co.uk";

/** Pages of this site that have the same address as a page of the old store: served here, not redirected. */
const OWN_PAGES = ["about", "delivery", "contact"];
/** Old store page addresses and the page of this site that replaces them. */
const PAGE_ALIASES: Record<string, string> = { "about-us": "about", "delivery-information": "delivery" };

/** Parts of the store that this site does not have: cart, account, checkout, policies, blogs, the store's own files. They live on the store's address now. */
const STORE_ONLY = /^\/(cart|account|checkout|checkouts|search|policies|blogs|apps|discount|gift_cards|orders|password|challenge|customer_authentication|services|cdn|wpm@[^/]*|web-pixels@[^/]*)(\.js|\.json|\.atom)?(\/|$)/;

/** A store data address such as /products/x.json or /cart.js: only the store answers those. */
const STORE_DATA_SUFFIX = /\.(json|js|atom|oembed)$/;

const has = (table: object, key: string) => Object.prototype.hasOwnProperty.call(table, key);

function decode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/**
 * Old store addresses on the English domain. Before this site took over magiccosmetics.co.uk, that address was the Shopify store, so search engines,
 * links and bookmarks still point at store addresses. Returns where a request should be sent with a permanent redirect, or null to serve it here.
 * Always: a www host goes to the host without www. Only when options.shopOrigin is set (the store has moved) and the host is the English domain:
 * the old product and collection addresses go to this site's own page where it has one, everything else of the store goes to the store.
 */
export function legacyRedirect(url: URL, options: LegacyRedirectOptions): string | null {
  const host = url.hostname.toLowerCase();

  if (has(WWW_TO_APEX, host)) {
    // One hop: the address on the host without www, or where that address would go when it is an old store address.
    const target = new URL(url);
    target.protocol = "https:";
    target.hostname = WWW_TO_APEX[host];
    target.port = "";
    return legacyRedirect(target, options) ?? target.toString();
  }

  const shopOrigin = options.shopOrigin;
  if (!shopOrigin || host !== OLD_STORE_HOST) return null;

  const toStore = () => `${shopOrigin}${url.pathname}${url.search}`;
  // Always https on the one canonical host: a request that arrived over http must not be sent to another http address.
  const toHere = (path: string) => `https://${OLD_STORE_HOST}${path}${url.search}`;

  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  const parts = path.split("/").filter(Boolean);
  const first = (parts[0] ?? "").replace(STORE_DATA_SUFFIX, "");

  if (first === "products" || first === "collections") {
    // /products/<handle> and /collections/<collection>/products/<handle>
    const productAt = first === "products" ? 1 : parts[2] === "products" && parts.length === 4 ? 3 : -1;
    if (productAt > 0 && parts.length === productAt + 1 && parts[0] === first) {
      const handle = decode(parts[productAt]);
      if (handle === null || STORE_DATA_SUFFIX.test(handle)) return toStore();
      const key = productKeyForStoreHandle(handle);
      if (key) return toHere(`/products/${key}`);
      // Our own product address (only without a collection in front): served here.
      if (first === "products" && productByKey(handle)) return null;
      return toStore();
    }
    if (first === "collections" && parts.length === 2 && parts[0] === first) {
      const handle = decode(parts[1]);
      if (handle === null || STORE_DATA_SUFFIX.test(handle)) return toStore();
      const key = collectionKeyForStoreHandle(handle);
      if (key) return toHere(`/collections/${key}`);
      if (has(COLLECTIONS, handle)) return null;
      return toStore();
    }
    return toStore();
  }

  if (first === "pages" && parts[0] === first) {
    const slug = parts.length === 2 ? decode(parts[1]) : null;
    if (slug === null) return toStore();
    if (has(PAGE_ALIASES, slug)) return toHere(`/pages/${PAGE_ALIASES[slug]}`);
    if (OWN_PAGES.includes(slug)) return null;
    return toStore();
  }

  if (STORE_ONLY.test(path)) return toStore();

  return null;
}
