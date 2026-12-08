import { isProductionHost } from "../site/data";

/**
 * Security headers applied to every Worker response. Import in app/src/server.ts
 * and wrap the final response: `return applySecurityHeaders(response)`.
 */
export function applySecurityHeaders(response: Response, request?: Request): Response {
  const headers = new Headers(response.headers);
  const production = request ? isProductionHost(new URL(request.url).host) : false;
  if (request && !production) headers.set("X-Robots-Tag", "noindex, nofollow");
  // On a production domain nobody else sets `frame-ancestors` (Cloudflare does not), so this site forbids framing itself.
  // On any other host (the Higgsfield preview, workers.dev) it is left out: the deployment platform owns it there,
  // and a second, intersecting policy can block the host preview.
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline'; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' data: https://fonts.gstatic.com; " +
      "img-src 'self' data: https:; media-src 'self' blob: https:; " +
      "connect-src 'self' https:; " +
      "frame-src 'self' https://auth.higgsfield.app https://auth.higgsfield-dev.app; " +
      "base-uri 'self'; form-action 'self' https://shop.magiccosmetics.co.uk" +
      (production ? "; frame-ancestors 'none'" : ""),
  );
  if (production) headers.set("X-Frame-Options", "DENY");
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
