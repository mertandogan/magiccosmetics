import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import baseCss from "../site/base.css?url";
import siteCss from "../site/site.css?url";
import { Shell } from "../site/shell";
import { collLink } from "../site/shell";
import { THEME_COLOR } from "../site/data";
import { reportHiggsfieldError } from "../lib/higgsfield-error-reporting";
import { currentLocale } from "../site/current-locale";
import { LocaleProvider, htmlLang, ogLocale, useT, type Locale } from "../site/i18n";
import { ConsentBanner } from "../site/consent-banner";
import { startMeasurement, type Measurement } from "../site/tag-manager";
// Page metadata (browser <title>/favicon + social og: tags) committed into the
// repo by the marketplace meta API and read at BUILD time — no runtime fetch.
// Editing it via the app settings UI rewrites this file and redeploys the app.
import appMetaJson from "../app-meta.json";

declare const __HF_DESIGN_INSPECTOR__: boolean;

// Built-in defaults for any field that isn't set in app-meta.json.
const DEFAULT_TITLE = "Magic Cosmetics | Curl Care and Hair Styling Powder UK";
const DEFAULT_DESCRIPTION = "Curl creams, curl therapy and hair styling powder from Magic Cosmetics, a UK curl care brand.";
const DEFAULT_TITLE_TR = "Magic Cosmetics | Bukle Bakımı ve Saç Şekillendirici Pudra";
const DEFAULT_DESCRIPTION_TR = "Magic Cosmetics: durulanmayan bukle kremleri, bukle terapi bakımları ve mat saç şekillendirici pudra.";

type AppMeta = {
  og_title?: string | null;
  og_description?: string | null;
  og_image_url?: string | null;
  favicon_url?: string | null;
  og_video_url?: string | null;
  // Read by the Higgsfield platform (marketplace feed card), never by the
  // app itself — keep it in this file, don't render it.
  marketplace_cover_url?: string | null;
};

const appMeta = appMetaJson as AppMeta;

// Build the document head (title / description / og: / twitter: / favicon) from
// app-meta.json, falling back to the defaults above for any unset field.
// og_title/og_description double as the browser <title> and meta description;
// og_image_url (when set) also drives the twitter card + image. Built from
// inline tag literals (conditional spreads for the optional image/favicon) so
// it matches the head() shape TanStack expects.
// favicon/og images live in THIS app's own /assets, so the host is never
// inherent. app-meta.json may carry an absolute higgsfield-app URL with a STALE
// host — baked from the app this one was copied/remixed/renamed from — which would
// serve the wrong app's favicon/og. Strip any higgsfield-app host (prod
// higgsfield.app + dev higgsfield-dev.app) down to a root-relative path so it
// always resolves against whoever serves THIS page (preview / prod / custom
// domain). Genuinely external URLs (a CDN image the owner set) are left absolute.
const APP_HOST_ZONES = ["higgsfield.app", "higgsfield-dev.app"];

function toOwnAssetUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("/")) return value; // already root-relative
  try {
    const u = new URL(value);
    const isAppHost = APP_HOST_ZONES.some(
      (zone) => u.hostname === zone || u.hostname.endsWith(`.${zone}`),
    );
    if (isAppHost) return u.pathname + u.search;
    return value; // external host (CDN, etc.) — keep absolute
  } catch {
    return value; // not a parseable URL — leave as-is
  }
}

function buildHead(meta: AppMeta, locale: Locale) {
  // The Turkish site has its own title and description; app-meta.json only describes the English one.
  const title = locale === "tr" ? DEFAULT_TITLE_TR : (meta.og_title ?? DEFAULT_TITLE);
  const description = locale === "tr" ? DEFAULT_DESCRIPTION_TR : (meta.og_description ?? DEFAULT_DESCRIPTION);
  const ogImage = toOwnAssetUrl(meta.og_image_url);
  const favicon = toOwnAssetUrl(meta.favicon_url);
  const ogVideo = toOwnAssetUrl(meta.og_video_url);

  return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title },
      { name: "description", content: description },
      { name: "author", content: "Magic Cosmetics" },
      { name: "theme-color", content: THEME_COLOR },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:site_name", content: "Magic Cosmetics" },
      { property: "og:locale", content: ogLocale(locale) },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: ogImage ? "summary_large_image" : "summary" },
      ...(ogImage
        ? [
            { property: "og:image", content: ogImage },
            { name: "twitter:image", content: ogImage },
          ]
        : []),
      // Cover video (og:video) — the animated counterpart of og:image; the
      // Higgsfield feed cards also play it on hover.
      ...(ogVideo ? [{ property: "og:video", content: ogVideo }] : []),
    ],
    links: [
      { rel: "stylesheet", href: baseCss },
      { rel: "stylesheet", href: siteCss },
      { rel: "preload", as: "font", type: "font/woff2", href: "/fonts/outfit-latin-wght-normal.woff2", crossOrigin: "anonymous" as const },
      { rel: "preload", as: "font", type: "font/woff2", href: "/fonts/ibm-plex-mono-latin-400-normal.woff2", crossOrigin: "anonymous" as const },
      ...(favicon ? [{ rel: "icon", href: favicon, type: "image/svg+xml" }] : []),
      // The only feed is the English blog's.
      ...(locale === "tr" ? [] : [{ rel: "alternate", type: "application/rss+xml", title: "Magic Cosmetics blog", href: "/blog/rss.xml" }]),
    ],
  };
}

function NotFoundComponent() {
  const t = useT();
  return (
    <Shell>
      <div className="nf">
        <b>404</b>
        <h1>{t("This page has left the stage.")}</h1>
        <p className="lede">{t("The page you are looking for does not exist or has moved.")}</p>
        <div>
          <Link to="/" className="cta-shop">
            {t("Back to home")}
          </Link>
          <Link {...collLink("curl-care")} className="frame-btn">
            {t("Shop curl care")}
          </Link>
        </div>
      </div>
    </Shell>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  const t = useT();
  useEffect(() => {
    reportHiggsfieldError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="mc">
      <div className="nf">
        <b>Oops</b>
        <h1>{t("This page didn't load.")}</h1>
        <p className="lede">{t("Something went wrong on our side. Try again, or head back home.")}</p>
        <div>
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="cta-shop"
          >
            {t("Try again")}
          </button>
          <a href="/" className="frame-btn">
            {t("Go home")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Read the committed page metadata at build time (no runtime fetch).
  head: () => buildHead(appMeta, currentLocale()),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const locale = currentLocale();
  return (
    <html lang={htmlLang(locale)} data-locale={locale} data-theme="default-dark" style={{ colorScheme: "dark" }}>
      {/* Marketplace apps are permanently dark: data-theme is pinned on <html>
          above. Do not add quanta's bootstrapScript/ThemeController, a theme
          toggle, or a light mode. */}
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const locale = currentLocale();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const measurement = useRef<Measurement | null>(null);

  useEffect(() => {
    if (!__HF_DESIGN_INSPECTOR__) {
      return;
    }

    void import("../module/design-inspector/runtime")
      .then(({ installHiggsfieldDesignInspector }) => {
        installHiggsfieldDesignInspector();
      })
      .catch((error) => {
        reportHiggsfieldError(
          error instanceof Error ? error : new Error("Failed to load design inspector"),
          {
            boundary: "higgsfield_design_inspector_import",
          },
        );
      });
  }, []);

  // Measurement starts only on the real sites and once a Tag Manager container is set (see site/measurement.ts).
  useEffect(() => {
    const m = startMeasurement();
    measurement.current = m;
    return () => m.stop();
  }, []);

  // Moving between pages does not reload the page, so each move is reported from here.
  useEffect(() => {
    measurement.current?.pageView();
  }, [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      <LocaleProvider value={locale}>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        <ConsentBanner />
      </LocaleProvider>
    </QueryClientProvider>
  );
}
