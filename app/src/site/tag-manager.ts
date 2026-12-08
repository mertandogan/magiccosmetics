import { getConsentState, initConsent, subscribeConsent } from "./consent";
import { GOOGLE_DEFAULT_CONSENT, cookieDomains, hasAnyConsent, isDowngrade, isMeasurementCookie, toGoogleConsent, type Consent } from "./consent-core";
import { MEASUREMENT, classifyLink, measurementActive } from "./measurement";

/**
 * Loads the Tag Manager container once the visitor has allowed something, and reports page views and clicks to its data layer.
 * GA4, Clarity and the ad pixels are tags inside that container (see app/MEASUREMENT.md). This file only decides when it may load.
 */

const SCRIPT_ID = "mc-gtm";

const freshState = () => ({
  defaultSent: false,
  applied: null as Consent | null,
  loaded: false,
  leaving: false,
  lastPath: "",
  lastHref: "",
});
// One copy for the whole page, so a second start (a development double render, say) cannot report anything twice.
const s = freshState();

function dataLayer(): unknown[] {
  const w = window as unknown as { dataLayer?: unknown[] };
  return (w.dataLayer ??= []);
}

/** The usual gtag(). Tag Manager only treats an `arguments` object as a command, an array would be ignored. */
const gtag: (...args: unknown[]) => void = function () {
  // eslint-disable-next-line prefer-rest-params
  dataLayer().push(arguments);
};

const locale = () => (document.documentElement.dataset.locale === "tr" ? "tr" : "en");
const pageFields = () => ({ page_path: window.location.pathname, page_location: window.location.href, page_title: document.title, locale: locale() });

function loadContainer(id: string) {
  if (document.getElementById(SCRIPT_ID)) return;
  dataLayer().push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Removes the cookies of the analytics and ad tools, on this host and on the wider domains they may have been set for. */
function clearMeasurementCookies() {
  const domains = [undefined, ...cookieDomains(window.location.hostname)];
  for (const pair of document.cookie.split(";")) {
    const name = pair.split("=")[0].trim();
    if (!name || !isMeasurementCookie(name)) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax; Secure${domain ? `; Domain=${domain}` : ""}`;
    }
  }
}

function sendPageView() {
  const path = window.location.pathname + window.location.search;
  if (!s.loaded || s.leaving || path === s.lastPath) return;
  dataLayer().push({ event: "spa_page_view", ...pageFields(), page_referrer: s.lastHref || document.referrer });
  s.lastPath = path;
  s.lastHref = window.location.href;
}

/** Puts the saved choice into effect: tells Tag Manager, and loads the container the first time something is allowed. */
function apply() {
  const stored = getConsentState().consent;
  if (!stored || s.leaving) return;
  const next: Consent = { analytics: stored.analytics, marketing: stored.marketing };
  const prev = s.applied;
  if (prev && prev.analytics === next.analytics && prev.marketing === next.marketing) return;
  s.applied = next;
  gtag("consent", "update", toGoogleConsent(next));
  if (s.loaded && isDowngrade(prev, next)) {
    // A script that is already running cannot be taken back, so it goes with the page.
    s.leaving = true;
    clearMeasurementCookies();
    window.location.reload();
    return;
  }
  if (!hasAnyConsent(next)) {
    clearMeasurementCookies();
    return;
  }
  if (!s.loaded) {
    loadContainer(MEASUREMENT.gtmId);
    s.loaded = true;
    sendPageView();
    return;
  }
  // Something was added while the container is already running: tags that were waiting for it get a trigger for this page.
  if (next.analytics && !prev?.analytics) dataLayer().push({ event: "consent_analytics_granted", ...pageFields() });
  if (next.marketing && !prev?.marketing) dataLayer().push({ event: "consent_marketing_granted", ...pageFields() });
}

function onClick(e: MouseEvent) {
  if (!s.loaded || s.leaving || e.button !== 0) return;
  const target = e.target instanceof Element ? e.target : null;
  const marked = target?.closest("[data-cta]") ?? null;
  const link = target?.closest("a[href]") ?? null;
  const hit = classifyLink({ href: link?.getAttribute("href") ?? null, cta: marked?.getAttribute("data-cta") ?? null, text: (marked ?? link)?.textContent ?? null }, window.location.host);
  if (hit) dataLayer().push({ ...hit, locale: locale() });
}

export type Measurement = { pageView: () => void; stop: () => void };
const OFF: Measurement = { pageView: () => {}, stop: () => {} };

/**
 * Starts measurement for this page. Does nothing unless a container ID is set and the host is one that tracks.
 * `pageView()` is for page changes inside the app, which do not reload the page.
 */
export function startMeasurement(): Measurement {
  if (typeof window === "undefined" || !measurementActive(window.location.hostname)) return OFF;
  initConsent();
  if (!s.defaultSent) {
    // Before the container exists, so it starts with everything denied.
    gtag("consent", "default", GOOGLE_DEFAULT_CONSENT);
    s.defaultSent = true;
  }
  const unsubscribe = subscribeConsent(apply);
  document.addEventListener("click", onClick, true);
  apply();
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    pageView() {
      // A moment later, so the new page's title is in place.
      clearTimeout(timer);
      timer = setTimeout(sendPageView, 50);
    },
    stop() {
      unsubscribe();
      document.removeEventListener("click", onClick, true);
      clearTimeout(timer);
    },
  };
}

/** For tests only: forgets everything this module holds. */
export function resetMeasurementForTests() {
  Object.assign(s, freshState());
}
