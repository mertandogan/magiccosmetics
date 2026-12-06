import { SHOP_URL, TR_SHOP_URL, isProductionHost } from "./data";

/**
 * Measurement settings. Until `gtmId` holds a real container ID nothing is tracked, no cookie card is shown and the
 * Content Security Policy is the one the site had before. app/MEASUREMENT.md has the set-up: the Tag Manager container
 * with GA4, Microsoft Clarity and the Meta and TikTok pixels.
 */
export const MEASUREMENT: { gtmId: string; privacyPath: string; testHosts: string[] } = {
  /** Google Tag Manager container, for example "GTM-ABC1234". GA4, Clarity and the pixels are set up inside it, not here. */
  gtmId: "",
  /** Path of the privacy and cookie page, for example "/pages/privacy". The cookie card links to it once it is set. */
  privacyPath: "",
  /** Extra host names that may track, to try the container before launch (the preview address, say). Leave empty in production. */
  testHosts: [],
};

export const isValidGtmId = (id: string) => /^GTM-[A-Z0-9]{4,12}$/.test(id);
export const measurementEnabled = () => isValidGtmId(MEASUREMENT.gtmId);

/** Tracking runs on the real sites and on `testHosts`, never on the preview address. */
export function isMeasurementHost(host: string, testHosts: readonly string[] = []): boolean {
  const name = host.toLowerCase().split(":")[0];
  return isProductionHost(name) || testHosts.some((h) => h.toLowerCase() === name);
}

export const measurementActive = (host: string) => measurementEnabled() && isMeasurementHost(host, MEASUREMENT.testHosts);

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
};

/** Hosts of the stores that Shop now leads to. */
export const SHOP_HOSTS: readonly string[] = [SHOP_URL, TR_SHOP_URL].flatMap((url) => (url ? [hostOf(url)] : [])).filter(Boolean);

export type LinkClick = { event: "shop_click" | "cta_click"; cta_id: string; link_url: string; link_text: string };

/**
 * What a click is worth reporting as: a visitor leaving for the shop (`shop_click`) or one of our own marked buttons
 * (`cta_click`, any element with a data-cta name). Any other link is not reported. Only web addresses are passed on, so a mailto: link never is.
 */
export function classifyLink(el: { href: string | null; cta: string | null; text: string | null }, pageHost: string, shopHosts: readonly string[] = SHOP_HOSTS): LinkClick | null {
  let url = "";
  let host = "";
  if (el.href) {
    try {
      const u = new URL(el.href, `https://${pageHost}`);
      if (u.protocol === "https:" || u.protocol === "http:") {
        url = u.href;
        host = u.host;
      }
    } catch {
      // not a usable address: no URL is reported
    }
  }
  const toShop = host !== "" && host !== pageHost && shopHosts.includes(host);
  if (!toShop && !el.cta) return null;
  return {
    event: toShop ? "shop_click" : "cta_click",
    cta_id: el.cta ?? "shop-link",
    link_url: url,
    link_text: (el.text ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
  };
}
