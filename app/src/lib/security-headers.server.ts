import { isProductionHost } from "../site/data";
import { measurementEnabled } from "../site/measurement";

// Where the measurement scripts load from once a Tag Manager container is set. Only scripts need a host: images and requests are already open to https.
const MEASUREMENT_SCRIPTS = "https://www.googletagmanager.com https://tagmanager.google.com https://*.clarity.ms https://connect.facebook.net https://analytics.tiktok.com";

/**
 * The Content Security Policy. `measurement` adds the hosts of Tag Manager (GA4 and the Clarity, Meta and TikTok tags run inside it) to script-src,
 * and the style host of the Tag Manager preview panel to style-src. With it off the policy is exactly what it was before measurement existed.
 */
export function contentSecurityPolicy(measurement: boolean): string {
  return (
    "default-src 'self'; " +
    `script-src 'self' 'unsafe-inline'${measurement ? ` ${MEASUREMENT_SCRIPTS}` : ""}; ` +
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com${measurement ? " https://tagmanager.google.com" : ""}; ` +
    "font-src 'self' data: https://fonts.gstatic.com; " +
    "img-src 'self' data: https:; media-src 'self' blob: https:; " +
    "connect-src 'self' https:; " +
    "frame-src 'self' https://auth.higgsfield.app https://auth.higgsfield-dev.app; " +
    "base-uri 'self'; form-action 'self' https://shop.magiccosmetics.co.uk"
  );
}

/**
 * Security headers applied to every Worker response. Import in app/src/server.ts
 * and wrap the final response: `return applySecurityHeaders(response)`.
 */
export function applySecurityHeaders(response: Response, request?: Request): Response {
  const headers = new Headers(response.headers);
  if (request && !isProductionHost(new URL(request.url).host)) headers.set("X-Robots-Tag", "noindex, nofollow");
  // The deployment platform owns `frame-ancestors`; setting it here would add
  // a second, intersecting policy that can block the host preview.
  headers.set("Content-Security-Policy", contentSecurityPolicy(measurementEnabled()));
  headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("X-XSS-Protection", "0");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
