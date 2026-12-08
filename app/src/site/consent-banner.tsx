import { useEffect, useRef, useState } from "react";

import { closeConsentSettings, initConsent, saveConsent, useConsentState } from "./consent";
import type { StoredConsent } from "./consent-core";
import { useT } from "./i18n";
import { MEASUREMENT, measurementActive, measurementEnabled } from "./measurement";

/**
 * The cookie choice. It appears on a first visit and again from the Cookie settings link in the footer.
 * Accept all and Reject all look the same on purpose: refusing has to be as easy as agreeing.
 */
export function ConsentBanner() {
  const { ready, consent, panel, seq } = useConsentState();
  useEffect(() => {
    if (measurementEnabled()) initConsent();
  }, []);
  if (!ready || !measurementActive(window.location.hostname)) return null;
  if (consent && !panel) return null;
  return <ConsentCard key={seq} saved={consent} fromFooter={panel} />;
}

function ConsentCard({ saved, fromFooter }: { saved: StoredConsent | null; fromFooter: boolean }) {
  const t = useT();
  const [more, setMore] = useState(fromFooter);
  const [analytics, setAnalytics] = useState(saved?.analytics ?? false);
  const [marketing, setMarketing] = useState(saved?.marketing ?? false);
  const title = useRef<HTMLHeadingElement>(null);

  // Opened from the footer link: take the reader to the card. On a first visit the focus stays where it is.
  useEffect(() => {
    if (fromFooter) title.current?.focus();
  }, [fromFooter]);

  return (
    <section
      className="mc cc"
      aria-labelledby="cc-title"
      onKeyDown={(e) => {
        if (fromFooter && e.key === "Escape") closeConsentSettings();
      }}
    >
      <h2 id="cc-title" className="cc__title" tabIndex={-1} ref={title}>
        {t("Cookie choices")}
      </h2>
      <p className="cc__text">
        {t("We use essential cookies to keep the site working. With your permission we also use analytics cookies to see how the site is used, and marketing cookies to measure our ads.")}
        {MEASUREMENT.privacyPath ? (
          <>
            {" "}
            <a href={MEASUREMENT.privacyPath}>{t("Read how we use cookies")}</a>
          </>
        ) : null}
      </p>
      {more ? (
        <div className="cc__opts">
          <label className="cc__opt">
            <input type="checkbox" checked disabled />
            <span className="cc__name">{t("Essential")}</span>
            <span className="cc__desc">{t("Keeps the site working. Always on.")}</span>
          </label>
          <label className="cc__opt">
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            <span className="cc__name">{t("Analytics")}</span>
            <span className="cc__desc">{t("Shows us which pages people visit and where they leave.")}</span>
          </label>
          <label className="cc__opt">
            <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
            <span className="cc__name">{t("Marketing")}</span>
            <span className="cc__desc">{t("Lets us measure our ads and show them to the right people.")}</span>
          </label>
        </div>
      ) : null}
      <div className="cc__actions">
        <button type="button" className="cc__btn" onClick={() => saveConsent({ analytics: true, marketing: true })}>
          {t("Accept all")}
        </button>
        <button type="button" className="cc__btn" onClick={() => saveConsent({ analytics: false, marketing: false })}>
          {t("Reject all")}
        </button>
        {more ? (
          <button type="button" className="cc__btn" onClick={() => saveConsent({ analytics, marketing })}>
            {t("Save choices")}
          </button>
        ) : (
          <button type="button" className="cc__more" onClick={() => setMore(true)}>
            {t("Manage choices")}
          </button>
        )}
      </div>
    </section>
  );
}
