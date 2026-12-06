import type { D1Database } from "@cloudflare/workers-types";

import { BLOG_PAGE_SIZE, type BlogList, type BlogPost, type BlogPostSummary, type FaqItem } from "../site/blog-types";
import { addHeadingIds, sanitizeHtml, slugify } from "./blog-content.server";

/** Everything below uses bound parameters only. The table is created by migrations/0002_blog.sql. */

type Row = {
  id: number;
  slug: string;
  external_id: string | null;
  title: string;
  excerpt: string;
  meta_title: string | null;
  meta_description: string | null;
  body_html: string;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  category: string | null;
  tags: string;
  author: string | null;
  faq: string;
  product_keys: string;
  status: string;
  published_at: string;
  reading_minutes: number;
  created_at: string;
  updated_at: string;
};

const SUMMARY_COLS = "slug, title, excerpt, cover_image_url, cover_image_alt, category, tags, author, published_at, updated_at, reading_minutes";
const LIVE = "status = 'published' AND published_at <= ?";

export const nowIso = () => new Date().toISOString();

function parseJson<T>(text: string | null | undefined, fallback: T): T {
  try {
    const value = JSON.parse(text ?? "");
    return (value ?? fallback) as T;
  } catch {
    return fallback;
  }
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const faqs = (v: unknown): FaqItem[] =>
  Array.isArray(v) ? v.filter((x): x is FaqItem => typeof x === "object" && x !== null && typeof (x as FaqItem).q === "string" && typeof (x as FaqItem).a === "string") : [];

function toSummary(r: Pick<Row, "slug" | "title" | "excerpt" | "cover_image_url" | "cover_image_alt" | "category" | "tags" | "author" | "published_at" | "updated_at" | "reading_minutes">): BlogPostSummary {
  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    coverImageUrl: r.cover_image_url,
    coverImageAlt: r.cover_image_alt,
    category: r.category,
    tags: strings(parseJson<unknown>(r.tags, [])),
    author: r.author,
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
    readingMinutes: r.reading_minutes,
  };
}

export async function listPublished(db: D1Database, page: number, pageSize = BLOG_PAGE_SIZE, now = nowIso()): Promise<BlogList> {
  const total = (await db.prepare(`SELECT COUNT(*) AS n FROM blog_posts WHERE ${LIVE}`).bind(now).first<{ n: number }>())?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const rows = await db
    .prepare(`SELECT ${SUMMARY_COLS} FROM blog_posts WHERE ${LIVE} ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?`)
    .bind(now, pageSize, (page - 1) * pageSize)
    .all<Row>();
  return { posts: (rows.results ?? []).map(toSummary), total, page, pages, pageSize };
}

export async function latestPublished(db: D1Database, limit: number, now = nowIso()): Promise<BlogPostSummary[]> {
  const rows = await db.prepare(`SELECT ${SUMMARY_COLS} FROM blog_posts WHERE ${LIVE} ORDER BY published_at DESC, id DESC LIMIT ?`).bind(now, limit).all<Row>();
  return (rows.results ?? []).map(toSummary);
}

/** The body is sanitised again on the way out, so nothing stored in the database is ever trusted as markup. */
async function hydrate(r: Row): Promise<BlogPost> {
  const { html, toc } = addHeadingIds(await sanitizeHtml(r.body_html));
  return {
    ...toSummary(r),
    metaTitle: r.meta_title,
    metaDescription: r.meta_description,
    bodyHtml: html,
    toc,
    faq: faqs(parseJson<unknown>(r.faq, [])),
    productKeys: strings(parseJson<unknown>(r.product_keys, [])),
  };
}

export async function getPublishedPost(db: D1Database, slug: string, now = nowIso()): Promise<BlogPost | null> {
  const r = await db.prepare(`SELECT * FROM blog_posts WHERE slug = ? AND ${LIVE}`).bind(slug, now).first<Row>();
  return r ? hydrate(r) : null;
}

/** Same category first, then the newest. */
export async function relatedPosts(db: D1Database, post: { slug: string; category: string | null }, limit: number, now = nowIso()): Promise<BlogPostSummary[]> {
  const rows = await db
    .prepare(`SELECT ${SUMMARY_COLS} FROM blog_posts WHERE ${LIVE} AND slug <> ? ORDER BY CASE WHEN category = ? THEN 1 ELSE 0 END DESC, published_at DESC LIMIT ?`)
    .bind(now, post.slug, post.category ?? "", limit)
    .all<Row>();
  return (rows.results ?? []).map(toSummary);
}

export type SitemapPost = { slug: string; updatedAt: string; coverImageUrl: string | null };
export async function sitemapPosts(db: D1Database, now = nowIso()): Promise<SitemapPost[]> {
  const rows = await db
    .prepare(`SELECT slug, updated_at, cover_image_url FROM blog_posts WHERE ${LIVE} ORDER BY published_at DESC LIMIT 5000`)
    .bind(now)
    .all<Pick<Row, "slug" | "updated_at" | "cover_image_url">>();
  return (rows.results ?? []).map((r) => ({ slug: r.slug, updatedAt: r.updated_at, coverImageUrl: r.cover_image_url }));
}

export type FeedPost = BlogPostSummary & { bodyHtml: string };
export async function feedPosts(db: D1Database, limit: number, now = nowIso()): Promise<FeedPost[]> {
  const rows = await db.prepare(`SELECT * FROM blog_posts WHERE ${LIVE} ORDER BY published_at DESC, id DESC LIMIT ?`).bind(now, limit).all<Row>();
  return Promise.all((rows.results ?? []).map(async (r) => ({ ...toSummary(r), bodyHtml: await sanitizeHtml(r.body_html) })));
}

/* ---------- writes (used by the token-protected API) ---------- */

export type PostInput = {
  title: string;
  slug?: string;
  externalId?: string;
  bodyHtml: string;
  excerpt: string;
  metaTitle: string | null;
  metaDescription: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  category: string | null;
  tags: string[];
  author: string | null;
  faq: FaqItem[];
  productKeys: string[];
  status: "draft" | "published";
  publishedAt?: string;
  readingMinutes: number;
};
export type UpsertResult = { created: boolean; id: number; slug: string; status: "draft" | "published"; publishedAt: string };

async function uniqueSlug(db: D1Database, wanted: string): Promise<string> {
  const base = wanted || "post";
  for (let n = 1; n <= 50; n++) {
    const candidate = n === 1 ? base : `${base.slice(0, 74)}-${n}`;
    const hit = await db.prepare("SELECT 1 AS x FROM blog_posts WHERE slug = ?").bind(candidate).first();
    if (!hit) return candidate;
  }
  return `${base.slice(0, 60)}-${crypto.randomUUID().slice(0, 8)}`;
}

type Existing = { id: number; slug: string; status: string; published_at: string };

export async function upsertPost(db: D1Database, input: PostInput, now = nowIso()): Promise<UpsertResult> {
  const find = (column: "external_id" | "slug", value: string) =>
    db.prepare(`SELECT id, slug, status, published_at FROM blog_posts WHERE ${column} = ?`).bind(value).first<Existing>();
  const derived = input.slug ?? slugify(input.title);
  let existing: Existing | null = null;
  if (input.externalId) existing = await find("external_id", input.externalId);
  // Without an id, the slug (given or derived from the title) identifies the post, so re-sending the same article updates it.
  if (!existing && !input.externalId && derived) existing = await find("slug", derived);
  if (!existing && input.externalId && input.slug) existing = await find("slug", input.slug);

  const tags = JSON.stringify(input.tags);
  const faq = JSON.stringify(input.faq);
  const products = JSON.stringify(input.productKeys);

  if (existing) {
    let slug = existing.slug;
    if (input.slug && input.slug !== existing.slug) {
      const clash = await db.prepare("SELECT 1 AS x FROM blog_posts WHERE slug = ? AND id <> ?").bind(input.slug, existing.id).first();
      if (!clash) slug = input.slug;
    }
    // A draft that is published without a date goes live now; otherwise the original date stays.
    const publishedAt = input.publishedAt ?? (existing.status === "draft" && input.status === "published" ? now : existing.published_at);
    await db
      .prepare(
        "UPDATE blog_posts SET slug = ?, external_id = COALESCE(?, external_id), title = ?, excerpt = ?, meta_title = ?, meta_description = ?, body_html = ?, cover_image_url = ?, cover_image_alt = ?, category = ?, tags = ?, author = ?, faq = ?, product_keys = ?, status = ?, published_at = ?, reading_minutes = ?, updated_at = ? WHERE id = ?",
      )
      .bind(slug, input.externalId ?? null, input.title, input.excerpt, input.metaTitle, input.metaDescription, input.bodyHtml, input.coverImageUrl, input.coverImageAlt, input.category, tags, input.author, faq, products, input.status, publishedAt, input.readingMinutes, now, existing.id)
      .run();
    return { created: false, id: existing.id, slug, status: input.status, publishedAt };
  }

  const publishedAt = input.publishedAt ?? now;
  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = await uniqueSlug(db, derived);
    try {
      const res = await db
        .prepare(
          "INSERT INTO blog_posts (slug, external_id, title, excerpt, meta_title, meta_description, body_html, cover_image_url, cover_image_alt, category, tags, author, faq, product_keys, status, published_at, reading_minutes, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        )
        .bind(slug, input.externalId ?? null, input.title, input.excerpt, input.metaTitle, input.metaDescription, input.bodyHtml, input.coverImageUrl, input.coverImageAlt, input.category, tags, input.author, faq, products, input.status, publishedAt, input.readingMinutes, now, now)
        .run();
      const id = Number((res.meta as { last_row_id?: number } | undefined)?.last_row_id ?? 0);
      return { created: true, id, slug, status: input.status, publishedAt };
    } catch (error) {
      // Two requests picked the same free slug at once: pick again.
      if (attempt === 2 || !/unique|constraint/i.test(String(error))) throw error;
    }
  }
  throw new Error("could not allocate a slug");
}

export async function removePost(db: D1Database, slug: string): Promise<boolean> {
  const res = await db.prepare("DELETE FROM blog_posts WHERE slug = ?").bind(slug).run();
  return Number((res.meta as { changes?: number } | undefined)?.changes ?? 0) > 0;
}

export type AdminPost = BlogPostSummary & { status: string; externalId: string | null; live: boolean };

const toAdmin = (r: Row, now: string): AdminPost => ({ ...toSummary(r), status: r.status, externalId: r.external_id, live: r.status === "published" && r.published_at <= now });

export async function adminGet(db: D1Database, slug: string, now = nowIso()): Promise<AdminPost | null> {
  const r = await db.prepare("SELECT * FROM blog_posts WHERE slug = ?").bind(slug).first<Row>();
  return r ? toAdmin(r, now) : null;
}

export async function adminList(db: D1Database, limit: number, offset: number, now = nowIso()): Promise<{ total: number; posts: AdminPost[] }> {
  const total = (await db.prepare("SELECT COUNT(*) AS n FROM blog_posts").first<{ n: number }>())?.n ?? 0;
  const rows = await db.prepare("SELECT * FROM blog_posts ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?").bind(limit, offset).all<Row>();
  return { total, posts: (rows.results ?? []).map((r) => toAdmin(r, now)) };
}
