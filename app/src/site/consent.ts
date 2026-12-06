import { useSyncExternalStore } from "react";

import { CONSENT_KEY, parseConsent, serializeConsent, type Consent, type StoredConsent } from "./consent-core";
import { measurementActive } from "./measurement";

/** The cookie choice as the page sees it. `ready` stays false on the server and until the browser has read the saved choice. */
export type ConsentState = { ready: boolean; consent: StoredConsent | null; panel: boolean; seq: number };

const SERVER_STATE: ConsentState = { ready: false, consent: null, panel: false, seq: 0 };
let state: ConsentState = SERVER_STATE;
// When the browser does not let the page use storage, the choice lasts until the page is closed.
let fallback: StoredConsent | null = null;
let started = false;
// What had the focus when the card was opened from the footer, so it can go back there.
let opener: HTMLElement | null = null;
const listeners = new Set<() => void>();

function set(next: Partial<ConsentState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function read(): StoredConsent | null {
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_KEY), Date.now());
  } catch {
    return fallback;
  }
}

function giveFocusBack() {
  const back = opener;
  opener = null;
  if (back) setTimeout(() => back.focus(), 0);
}

/** Reads the saved choice once the page is in the browser. Later calls do nothing. */
export function initConsent() {
  if (started || typeof window === "undefined") return;
  started = true;
  set({ ready: true, consent: read() });
  // A choice made in another tab applies here too.
  window.addEventListener("storage", (e) => {
    if (e.key === CONSENT_KEY || e.key === null) set({ consent: read() });
  });
}

export function saveConsent(choice: Consent) {
  const at = Date.now();
  try {
    window.localStorage.setItem(CONSENT_KEY, serializeConsent(choice, at));
  } catch {
    fallback = { ...choice, at };
  }
  set({ consent: { ...choice, at }, panel: false });
  giveFocusBack();
}

/** The footer link: shows the cookie card again, starting from the saved choice. */
export function openConsentSettings() {
  opener = typeof HTMLElement !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null;
  set({ panel: true, seq: state.seq + 1 });
}

/** Closes the card opened from the footer without changing the saved choice. */
export function closeConsentSettings() {
  set({ panel: false });
  giveFocusBack();
}

export const getConsentState = () => state;

export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useConsentState = () => useSyncExternalStore(subscribeConsent, getConsentState, () => SERVER_STATE);

/** True once the page is in the browser and this is a host that tracks. Decides whether the footer shows the Cookie settings link. */
export function useCookieChoice(): boolean {
  const { ready } = useConsentState();
  return ready && measurementActive(window.location.hostname);
}

/** For tests only: forgets everything this module holds. */
export function resetConsentForTests() {
  state = SERVER_STATE;
  fallback = null;
  started = false;
  opener = null;
  listeners.clear();
}
