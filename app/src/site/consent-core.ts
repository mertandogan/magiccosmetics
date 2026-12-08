/**
 * The visitor's cookie choice and what follows from it. Logic only, no browser calls, so it is tested without a browser.
 * The choice is kept in the browser (localStorage, key mc_consent) and never sent anywhere.
 */
export const CONSENT_KEY = "mc_consent";
export const CONSENT_VERSION = 1;
const DAY_MS = 24 * 60 * 60 * 1000;
/** A choice is asked for again after about six months. */
export const CONSENT_MAX_AGE_MS = 180 * DAY_MS;

export type Consent = { analytics: boolean; marketing: boolean };
export type StoredConsent = Consent & { at: number };

export const serializeConsent = (c: Consent, now: number): string => JSON.stringify({ v: CONSENT_VERSION, a: c.analytics ? 1 : 0, m: c.marketing ? 1 : 0, t: now });

/** The saved choice, or null when there is none, it cannot be read, it is from another version, from the future or older than six months. */
export function parseConsent(raw: string | null | undefined, now: number): StoredConsent | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.v !== CONSENT_VERSION || (d.a !== 0 && d.a !== 1) || (d.m !== 0 && d.m !== 1) || typeof d.t !== "number" || !Number.isFinite(d.t)) return null;
  if (d.t > now + DAY_MS || now - d.t > CONSENT_MAX_AGE_MS) return null;
  return { analytics: d.a === 1, marketing: d.m === 1, at: d.t };
}

export const hasAnyConsent = (c: Consent) => c.analytics || c.marketing;

/** True when something that was allowed is now refused. Adding a permission is not a downgrade. */
export const isDowngrade = (prev: Consent | null, next: Consent) => prev !== null && ((prev.analytics && !next.analytics) || (prev.marketing && !next.marketing));

export type GoogleConsentValue = "granted" | "denied";
export type GoogleConsent = {
  ad_storage: GoogleConsentValue;
  ad_user_data: GoogleConsentValue;
  ad_personalization: GoogleConsentValue;
  personalization_storage: GoogleConsentValue;
  analytics_storage: GoogleConsentValue;
  functionality_storage: GoogleConsentValue;
  security_storage: GoogleConsentValue;
};

const grant = (on: boolean): GoogleConsentValue => (on ? "granted" : "denied");

/** Consent Mode v2 signals. Functionality and security storage are the site's own, strictly necessary storage (language, this choice), so they are always granted. */
export const toGoogleConsent = (c: Consent): GoogleConsent => ({
  ad_storage: grant(c.marketing),
  ad_user_data: grant(c.marketing),
  ad_personalization: grant(c.marketing),
  personalization_storage: grant(c.marketing),
  analytics_storage: grant(c.analytics),
  functionality_storage: "granted",
  security_storage: "granted",
});

/** What Tag Manager is told before the visitor has chosen: everything that is not strictly necessary is denied. */
export const GOOGLE_DEFAULT_CONSENT: GoogleConsent = toGoogleConsent({ analytics: false, marketing: false });

// Cookies of Google Analytics and Ads, Microsoft Clarity, the Meta pixel and the TikTok pixel.
const MEASUREMENT_COOKIES = [/^_ga$/, /^_ga_/, /^_gid$/, /^_gat/, /^_gcl_/, /^_gac_/, /^_clck$/, /^_clsk$/, /^_fbp$/, /^_fbc$/, /^_ttp$/, /^_tt_/, /^ttcsid/];

export const isMeasurementCookie = (name: string) => MEASUREMENT_COOKIES.some((re) => re.test(name));

/** Every domain a cookie set on this host could belong to, widest last: "www.example.co.uk" gives itself, "example.co.uk" and "co.uk". */
export function cookieDomains(hostname: string): string[] {
  const labels = hostname.toLowerCase().split(".");
  const out: string[] = [];
  for (let i = 0; i < labels.length - 1; i++) out.push(labels.slice(i).join("."));
  return out;
}
