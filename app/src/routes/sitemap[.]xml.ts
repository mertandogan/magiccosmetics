import { createFileRoute } from "@tanstack/react-router";

import { fetchSitemapPosts } from "@/lib/api/blog.functions";
import { COLLECTIONS, PRODUCTS, SITE_URL, TR_SITE_ORIGIN } from "@/site/data";
import { GUIDES } from "@/site/guides";
import { isTrHost } from "@/site/i18n";

/** Date the site content last changed in a meaningful way. Update with each content release. */
const SITE_UPDATED = "2026-12-06";

type Entry = { path: string; priority: string; changefreq: string; lastmod?: string; image?: string };

type BlogEntry = { slug: string; updatedAt: string; coverImageUrl: string | null };

const day = (iso: string) => iso.slice(0, 10);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const absolute = (u: string, origin: string) => (u.startsWith("http") ? u : `${origin}${u}`);

/** The blog index is listed only once it has posts to show; every published post is listed with its own last-modified date. */
const entries = (posts: BlogEntry[]): Entry[] => [
  { path: "/", priority: "1.0", changefreq: "weekly" },
  ...Object.keys(COLLECTIONS).map((h) => ({ path: `/collections/${h}`, priority: "0.9", changefreq: "weekly" })),
  ...PRODUCTS.map((p) => ({ path: `/products/${p.key}`, priority: "0.8", changefreq: "weekly", image: p.hasImage ? `/assets/products/${p.key}-lg.webp` : undefined })),
  ...(posts.length ? [{ path: "/blog", priority: "0.7", changefreq: "daily", lastmod: day(posts[0].updatedAt) }] : []),
  ...posts.map((p) => ({ path: `/blog/${p.slug}`, priority: "0.6", changefreq: "monthly", lastmod: day(p.updatedAt), image: p.coverImageUrl ?? undefined })),
  { path: "/guides", priority: "0.7", changefreq: "weekly" },
  ...GUIDES.map((g) => ({ path: `/guides/${g.slug}`, priority: "0.7", changefreq: "monthly", lastmod: g.updated })),
  ...["about", "delivery", "contact"].map((s) => ({ path: `/pages/${s}`, priority: "0.4", changefreq: "yearly" })),
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Each site lists its own pages. The articles are English only for now, so the Turkish sitemap has none.
        const tr = isTrHost(new URL(request.url).host);
        const origin = tr ? TR_SITE_ORIGIN : SITE_URL;
        const posts = tr ? [] : await fetchSitemapPosts();
        const urls = entries(posts).map((e) =>
          [
            "  <url>",
            `    <loc>${esc(`${origin}${e.path}`)}</loc>`,
            `    <lastmod>${e.lastmod ?? SITE_UPDATED}</lastmod>`,
            `    <changefreq>${e.changefreq}</changefreq>`,
            `    <priority>${e.priority}</priority>`,
            ...(e.image ? [`    <image:image><image:loc>${esc(absolute(e.image, origin))}</image:loc></image:image>`] : []),
            "  </url>",
          ].join("\n"),
        );
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
          ...urls,
          "</urlset>",
          "",
        ].join("\n");
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
