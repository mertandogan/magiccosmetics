import type { BlogPostSummary } from "./blog-types";
import { SITE_URL } from "./data";

type FeedItem = BlogPostSummary & { bodyHtml: string };

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const cdata = (s: string) => `<![CDATA[${s.replace(/\]\]>/g, "]]]]><![CDATA[>")}]]>`;
/** Feed readers have no base URL, so site-relative links in the article become absolute. */
const absolutise = (html: string) => html.replace(/\b(href|src)="\/(?!\/)/g, `$1="${SITE_URL}/`);

const item = (p: FeedItem) =>
  [
    "<item>",
    `<title>${xml(p.title)}</title>`,
    `<link>${SITE_URL}/blog/${p.slug}</link>`,
    `<guid isPermaLink="true">${SITE_URL}/blog/${p.slug}</guid>`,
    `<pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>`,
    ...(p.category ? [`<category>${xml(p.category)}</category>`] : []),
    ...(p.author ? [`<dc:creator>${xml(p.author)}</dc:creator>`] : []),
    `<description>${xml(p.excerpt)}</description>`,
    `<content:encoded>${cdata(absolutise(p.bodyHtml))}</content:encoded>`,
    "</item>",
  ].join("\n");

export function buildRss(posts: FeedItem[]): string {
  const built = posts[0] ? new Date(posts[0].updatedAt) : new Date();
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "<channel>",
    "<title>Magic Cosmetics blog</title>",
    `<link>${SITE_URL}/blog</link>`,
    `<atom:link href="${SITE_URL}/blog/rss.xml" rel="self" type="application/rss+xml"/>`,
    "<description>Straight answers on curls, hair care and styling from Magic Cosmetics.</description>",
    "<language>en-gb</language>",
    `<lastBuildDate>${built.toUTCString()}</lastBuildDate>`,
    ...posts.map(item),
    "</channel>",
    "</rss>",
    "",
  ].join("\n");
}
