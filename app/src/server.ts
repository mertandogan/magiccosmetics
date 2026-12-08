import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { legacyRedirect } from "./lib/legacy-redirects.server";
import { decideLocale, localeCookie, type LocaleDecision } from "./lib/locale.server";
import { applySecurityHeaders } from "./lib/security-headers.server";
import { CHECKOUT_LIVE, GEO_REDIRECT_LIVE, SHOP_URL, SITE_URL, TR_DOMAIN_LIVE, TR_SITE_ORIGIN } from "./site/data";
import { registerTr } from "./site/i18n";
import { TR } from "./site/i18n-tr";

// The Turkish text is the same for every request, so it is registered once, when the Worker starts.
registerTr(TR);

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/** Remember a chosen language and tell caches that a page can differ by cookie. */
function withLocale(response: Response, decision: LocaleDecision): Response {
  const html = (response.headers.get("content-type") ?? "").includes("text/html");
  if (!decision.setCookie && !html) return response;
  const headers = new Headers(response.headers);
  if (decision.setCookie) headers.append("set-cookie", localeCookie(decision.setCookie));
  if (html) headers.append("vary", "Cookie");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      // Old store addresses and www hosts get a permanent redirect before anything is rendered. Store addresses only once the store has moved (CHECKOUT_LIVE).
      const moved = request.method === "GET" || request.method === "HEAD" ? legacyRedirect(new URL(request.url), { shopOrigin: CHECKOUT_LIVE ? SHOP_URL : null }) : null;
      if (moved) {
        return applySecurityHeaders(new Response(null, { status: 301, headers: { location: moved, "cache-control": "public, max-age=3600" } }), request);
      }
      const decision = decideLocale(request, {
        country: (request as Request & { cf?: { country?: string } }).cf?.country ?? null,
        geoRedirect: GEO_REDIRECT_LIVE,
        trOrigin: TR_DOMAIN_LIVE ? TR_SITE_ORIGIN : null,
        enOrigin: TR_DOMAIN_LIVE ? SITE_URL : null,
      });
      if (decision.redirectTo) {
        return withLocale(applySecurityHeaders(new Response(null, { status: 302, headers: { location: decision.redirectTo } }), request), decision);
      }
      // The app reads the language from this header. It is always set here, so a visitor cannot send their own.
      const headers = new Headers(request.headers);
      headers.set("x-mc-locale", decision.locale);
      const handler = await getServerEntry();
      const response = await handler.fetch(new Request(request, { headers }), env, ctx);
      return withLocale(applySecurityHeaders(await normalizeCatastrophicSsrResponse(response), request), decision);
    } catch (error) {
      console.error(error);
      return applySecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
        request,
      );
    }
  },
};
