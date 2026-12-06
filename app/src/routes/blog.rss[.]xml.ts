import { createFileRoute } from "@tanstack/react-router";

import { fetchFeedPosts } from "@/lib/api/blog.functions";
import { isTrHost } from "@/site/i18n";
import { buildRss } from "@/site/blog-feed";

export const Route = createFileRoute("/blog/rss.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // The only feed is the English blog's; the Turkish site has no articles to feed yet.
        if (isTrHost(new URL(request.url).host)) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        const posts = await fetchFeedPosts();
        return new Response(buildRss(posts), { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
      },
    },
  },
});
