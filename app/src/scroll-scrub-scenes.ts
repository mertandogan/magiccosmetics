import { createElement as h, Fragment } from "react";

import type { ScrollScrubScene, ScrollScrubTheme } from "@/components/scroll-scrub/scroll-scrub";
import { FROM_PRICE, shopFor } from "@/site/data";
import { makeT, type Locale } from "@/site/i18n";

/** Brand palette from design-brief.md: stage black, chalk text, one chartreuse accent. */
export const scrollScrubTheme: ScrollScrubTheme = {
  accent: "#cbd65a",
  background: "#0a0b09",
  ink: "#ece9de",
  muted: "#a5a99b",
};

/**
 * One continuous stage film in four legs. Each leg ends on the exact frame the next one starts with,
 * so the scrub never shows a seam. Desktop is 16:9 with the hero right of centre (copy sits left);
 * mobile is a dedicated 9:16 render with the hero centred.
 */
const leg = (n: string) => ({
  clip: `/assets/world/scene-${n}.mp4`,
  poster: `/assets/world/scene-${n}-poster.webp`,
  mobileClip: `/assets/world/scene-${n}-mobile.mp4`,
  mobilePoster: `/assets/world/scene-${n}-mobile-poster.webp`,
});

/**
 * Four chapters over the film, in the language of the page. Copy is en-GB, no dashes, product claims only in the
 * products' own wording. The Turkish text has no price (the Turkish store has none yet); its Shop now goes to the Turkish store.
 */
export function buildScenes(locale: Locale): ScrollScrubScene[] {
  const t = makeT(locale);
  const shop = shopFor(locale);
  const shopNow = h("a", { className: "cta-shop", href: shop.href, "data-cta": "shop-now" }, shop.ready ? t("Shop now") : t("Coming soon"));
  const shopCurl = h("a", { className: "frame-btn", href: "/collections/curl-care", "data-cta": "shop-curl-care" }, t("Shop curl care"));
  const shopPowder = h("a", { className: "big-link", href: "/collections/styling-powder", "data-cta": "shop-styling-powder" }, t("Shop styling powder"), h("span", { "aria-hidden": "true" }, "→"));
  return [
    {
      id: "curl-care", label: t("Curl care"), heading: "h1", kicker: t("Curl cream · Curl therapy"),
      title: t("Curls that behave."),
      body: t("Soft, defined curls without the premium price. Leave-in curl care from {price}, made for every curl type.", { price: FROM_PRICE }),
      tags: [t("Curl Cream"), t("Curl Therapy")], align: "left", actions: shopNow, scroll: 1.3, ...leg("01"),
    },
    {
      id: "curl-cream", label: t("Cream"), kicker: t("Curl Cream"),
      title: t("Soft, defined, less frizz."),
      body: t("Curl Cream softens, moisturises and defines without weighing curls down."),
      tags: [t("Leave-in"), t("All curl types")], align: "left", scroll: 2, ...leg("02"),
    },
    {
      id: "curl-therapy", label: t("Therapy"), kicker: t("Curl Therapy"),
      title: t("Hydrate. Repair. Define."),
      body: t("Curl Therapy adds keratin or protein care for tired, frizz-prone curls."),
      tags: [t("Keratin"), t("Protein")], align: "left", scroll: 1.8, ...leg("03"),
    },
    {
      id: "styling-powder", label: t("Powder"), kicker: t("Hair Styling Powder"),
      title: t("Then add the lift."),
      body: t("Styling Powder gives instant volume and a matte, natural hold."),
      // The last band also carries the one viewport of unpin travel, so it is one longer than its siblings: the powder cloud then fills the frame while the stage is still pinned.
      tags: ["GUM 01", "BERRY 02", "MELON 03"], align: "left", actions: h(Fragment, null, shopCurl, shopPowder), scroll: 2.8, ...leg("04"),
    },
  ];
}
