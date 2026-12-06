import { createFileRoute } from "@tanstack/react-router";

import { SITE_URL, TR_SITE_ORIGIN, isProductionHost } from "@/site/data";
import { isTrHost } from "@/site/i18n";

/** Search and AI crawlers are all welcome on the public pages (GEO). Checkout lives on the Shopify subdomain. */
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Google-Extended", "Applebot-Extended", "CCBot"];
const BLOCKED = ["/app", "/api", "/cart", "/account", "/checkout"];

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const host = new URL(request.url).host;
        if (!isProductionHost(host)) {
          return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
        const rules = ["Allow: /", ...BLOCKED.map((p) => `Disallow: ${p}`)];
        const body = [
          "User-agent: *",
          ...rules,
          "",
          ...AI_BOTS.flatMap((bot) => [`User-agent: ${bot}`, ...rules, ""]),
          // Each site names its own sitemap: the Turkish domain lists the Turkish pages.
          `Sitemap: ${isTrHost(host) ? TR_SITE_ORIGIN : SITE_URL}/sitemap.xml`,
          "",
        ].join("\n");
        return new Response(body, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
          },
        });
      },
    },
  },
});
