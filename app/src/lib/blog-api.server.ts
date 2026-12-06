import type { D1Database } from "@cloudflare/workers-types";
import { z } from "zod";

import { SITE_URL, productByKey } from "../site/data";
import { excerptFrom, htmlToText, readingMinutes, safeUrl, sanitizeHtml, slugify, toHtml, truncate } from "./blog-content.server";
import { adminGet, adminList, removePost, upsertPost, type PostInput } from "./blog-db.server";

/**
 * The publishing API for the blog. A tool such as Meons Creator sends articles here with a bearer token.
 * It fails closed: with no BLOG_INGEST_TOKEN (or a short one) every call is refused.
 * Field names are forgiving, see ALIASES, so a tool's own export format usually works without changes.
 */

export type ApiContext = { db?: D1Database; token?: string; now?: Date };

const MAX_BODY_BYTES = 1_000_000;
const MIN_TOKEN_LENGTH = 24;

export const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** Compares digests, so the comparison takes the same time whatever the input and the lengths never leak. */
async function tokenMatches(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length && i < b.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function authorise(request: Request, token: string | undefined): Promise<Response | null> {
  if (!token || token.length < MIN_TOKEN_LENGTH) {
    return json(503, { error: "ingest_disabled", message: `BLOG_INGEST_TOKEN is missing or shorter than ${MIN_TOKEN_LENGTH} characters.` });
  }
  const bearer = /^Bearer\s+(\S+)\s*$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  const given = bearer ?? request.headers.get("x-api-key") ?? "";
  if (!given || !(await tokenMatches(given, token))) return json(401, { error: "unauthorized" }, { "WWW-Authenticate": 'Bearer realm="blog"' });
  return null;
}

/* ---------- payload normalisation ---------- */

type Json = Record<string, unknown>;
const isRecord = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Accepted field names per field, most specific first. Keys are compared lower-case with dashes and spaces as underscores. */
const ALIASES: Record<string, string[]> = {
  title: ["title", "headline", "post_title", "name"],
  slug: ["slug", "handle", "url_slug", "permalink"],
  external_id: ["external_id", "externalid", "post_id", "guid", "uuid", "uid", "id"],
  content: ["content", "content_html", "html", "body_html", "body", "article", "content_markdown", "markdown", "md", "text"],
  content_format: ["content_format", "format", "content_type"],
  excerpt: ["excerpt", "summary", "intro", "lead", "description"],
  meta_title: ["meta_title", "seo_title", "title_tag", "metatitle"],
  meta_description: ["meta_description", "seo_description", "meta_desc", "metadescription"],
  cover_image_url: ["cover_image_url", "cover_image", "featured_image_url", "featured_image", "hero_image", "image_url", "image", "thumbnail"],
  cover_image_alt: ["cover_image_alt", "featured_image_alt", "image_alt", "alt_text", "alt"],
  category: ["category", "categories", "section", "topic"],
  tags: ["tags", "keywords", "labels"],
  author: ["author", "author_name", "byline"],
  faq: ["faq", "faqs", "questions"],
  products: ["products", "product_keys", "related_products"],
  status: ["status", "state"],
  published_at: ["published_at", "publishedat", "publish_at", "publish_date", "date", "published", "created_at"],
};

function unwrap(raw: unknown): unknown {
  if (isRecord(raw) && Object.keys(raw).length <= 2) {
    for (const key of ["post", "article", "blog_post", "data", "payload"]) if (isRecord(raw[key])) return raw[key];
  }
  return raw;
}

function pick(src: Json, field: string): unknown {
  const keys = new Map(Object.entries(src).map(([k, v]) => [k.toLowerCase().replace(/[\s-]+/g, "_"), v]));
  for (const name of ALIASES[field]) {
    const v = keys.get(name);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

const asText = (v: unknown): string | undefined => {
  if (typeof v === "string") return v.trim() || undefined;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (isRecord(v)) {
    for (const k of ["rendered", "html", "markdown", "value", "text", "content", "name", "title", "url", "src"]) {
      const inner = v[k];
      if (typeof inner === "string" && inner.trim()) return inner.trim();
    }
  }
  return undefined;
};

/** An image field may be a plain URL or an object such as { url, alt }. */
const asUrl = (v: unknown): string | undefined => {
  if (typeof v === "string") return v.trim() || undefined;
  if (isRecord(v)) {
    for (const k of ["url", "src", "source_url", "href"]) {
      const inner = v[k];
      if (typeof inner === "string" && inner.trim()) return inner.trim();
    }
  }
  return undefined;
};

const asTextList = (v: unknown): string[] | undefined => {
  if (typeof v === "string") return v.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  if (Array.isArray(v)) return v.map(asText).filter((s): s is string => Boolean(s));
  return undefined;
};

const asFaqList = (v: unknown): { q: string; a: string }[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const out: { q: string; a: string }[] = [];
  for (const item of v) {
    if (!isRecord(item)) continue;
    const q = asText(item.q ?? item.question ?? item.title ?? item.name);
    const a = asText(item.a ?? item.answer ?? item.content ?? item.text);
    if (q && a) out.push({ q, a });
  }
  return out;
};

const STATUS: Record<string, "draft" | "published"> = {
  published: "published", publish: "published", live: "published", public: "published", scheduled: "published", future: "published",
  draft: "draft", pending: "draft", private: "draft", unpublished: "draft",
};

export function normalisePayload(raw: unknown): { value: Json; warnings: string[] } {
  const warnings: string[] = [];
  const src = unwrap(raw);
  const value: Json = {};
  if (!isRecord(src)) return { value, warnings };
  const set = (field: string, v: unknown) => {
    if (v !== undefined) value[field] = v;
  };
  for (const field of ["title", "slug", "external_id", "content", "excerpt", "meta_title", "meta_description", "cover_image_alt", "author", "published_at"]) set(field, asText(pick(src, field)));
  const cover = pick(src, "cover_image_url");
  set("cover_image_url", asUrl(cover));
  if (isRecord(cover) && value.cover_image_alt === undefined) set("cover_image_alt", asText(cover.alt ?? cover.alt_text ?? cover.caption));
  const fmt = asText(pick(src, "content_format"))?.toLowerCase();
  if (fmt && ["html", "markdown", "auto"].includes(fmt)) value.content_format = fmt;
  else if (fmt === "md" || fmt === "text/markdown") value.content_format = "markdown";
  const cat = pick(src, "category");
  set("category", Array.isArray(cat) ? asText(cat[0]) : asText(cat));
  set("tags", asTextList(pick(src, "tags")));
  set("products", asTextList(pick(src, "products")));
  set("faq", asFaqList(pick(src, "faq")));
  const status = asText(pick(src, "status"))?.toLowerCase();
  if (status) {
    const mapped = STATUS[status];
    if (mapped) {
      value.status = mapped;
    } else {
      warnings.push(`status "${status}" was not recognised, so the post was saved as a draft.`);
      value.status = "draft";
    }
  }
  return { value, warnings };
}

const str = (min: number, max: number) => z.string().trim().min(min).max(max);
const postSchema = z.object({
  title: str(5, 160),
  slug: z.string().trim().max(120).optional(),
  external_id: str(1, 120).optional(),
  content: z.string().min(40).max(400_000),
  content_format: z.enum(["html", "markdown", "auto"]).optional(),
  excerpt: z.string().trim().max(600).optional(),
  meta_title: z.string().trim().max(160).optional(),
  meta_description: z.string().trim().max(400).optional(),
  cover_image_url: z.string().trim().max(2000).optional(),
  cover_image_alt: z.string().trim().max(300).optional(),
  category: z.string().trim().max(60).optional(),
  tags: z.array(str(1, 40)).max(15).optional(),
  author: z.string().trim().max(80).optional(),
  faq: z.array(z.object({ q: str(3, 300), a: str(3, 2000) })).max(12).optional(),
  products: z.array(str(1, 80)).max(8).optional(),
  status: z.enum(["draft", "published"]).optional(),
  published_at: z.string().trim().max(40).optional(),
});

export type PrepareResult = { ok: true; input: PostInput; warnings: string[] } | { ok: false; status: number; body: unknown };

export async function prepareInput(raw: unknown): Promise<PrepareResult> {
  const { value, warnings } = normalisePayload(raw);
  const parsed = postSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, status: 422, body: { error: "validation_failed", issues: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })), accepted_fields: Object.keys(ALIASES) } };
  }
  const p = parsed.data;

  const bodyHtml = await sanitizeHtml(toHtml(p.content, p.content_format ?? "auto"));
  const text = htmlToText(bodyHtml);
  if (text.length < 60) return { ok: false, status: 422, body: { error: "content_empty", message: "The article has almost no readable text once unsafe markup is removed." } };

  let publishedAt: string | undefined;
  if (p.published_at) {
    const ms = Date.parse(p.published_at);
    if (Number.isNaN(ms)) return { ok: false, status: 422, body: { error: "validation_failed", issues: [{ field: "published_at", message: "Use an ISO date such as 2026-12-07 or 2026-12-07T09:00:00Z." }] } };
    publishedAt = new Date(ms).toISOString();
  }

  let coverImageUrl: string | null = null;
  if (p.cover_image_url) {
    coverImageUrl = safeUrl(p.cover_image_url, "image");
    if (!coverImageUrl) warnings.push("cover_image_url was ignored: it must be a full https:// image URL.");
  }

  let slug: string | undefined;
  if (p.slug) {
    // A permalink such as https://example.com/blog/my-post?x=1 keeps only the last segment of its path.
    slug = slugify(p.slug.includes("/") ? (p.slug.split(/[?#]/)[0].split("/").filter(Boolean).pop() ?? "") : p.slug);
    if (!slug) warnings.push("slug was ignored because it has no letters or digits; one was made from the title.");
  }

  const productKeys = (p.products ?? []).filter((k) => productByKey(k));
  if ((p.products ?? []).length !== productKeys.length) warnings.push("Some products were ignored: use product keys such as curl-cream-pump-200ml or hair-styling-powder-gum-01.");

  const seen = new Set<string>();
  const tags = (p.tags ?? []).filter((t) => (seen.has(t.toLowerCase()) ? false : (seen.add(t.toLowerCase()), true)));

  return {
    ok: true,
    warnings,
    input: {
      title: p.title,
      slug: slug || undefined,
      externalId: p.external_id,
      bodyHtml,
      excerpt: p.excerpt ? truncate(p.excerpt, 300) : excerptFrom(bodyHtml),
      metaTitle: p.meta_title ?? null,
      metaDescription: p.meta_description ?? null,
      coverImageUrl,
      coverImageAlt: coverImageUrl ? (p.cover_image_alt ?? null) : null,
      category: p.category ?? null,
      tags,
      author: p.author ?? null,
      faq: p.faq ?? [],
      productKeys,
      status: p.status ?? "published",
      publishedAt,
      readingMinutes: readingMinutes(bodyHtml),
    },
  };
}

/* ---------- handlers ---------- */

const urlOf = (slug: string) => `${SITE_URL}/blog/${slug}`;

async function readJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return { ok: false, response: json(413, { error: "payload_too_large", max_bytes: MAX_BODY_BYTES }) };
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false, response: json(413, { error: "payload_too_large", max_bytes: MAX_BODY_BYTES }) };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, response: json(400, { error: "invalid_json", message: "The body must be one JSON object." }) };
  }
}

export async function handleUpsert(request: Request, ctx: ApiContext): Promise<Response> {
  const denied = await authorise(request, ctx.token);
  if (denied) return denied;
  if (!ctx.db) return json(503, { error: "database_unavailable" });
  const body = await readJson(request);
  if (!body.ok) return body.response;
  try {
    const prepared = await prepareInput(body.value);
    if (!prepared.ok) return json(prepared.status, prepared.body);
    const result = await upsertPost(ctx.db, prepared.input, (ctx.now ?? new Date()).toISOString());
    const live = result.status === "published" && result.publishedAt <= (ctx.now ?? new Date()).toISOString();
    return json(result.created ? 201 : 200, {
      ok: true,
      created: result.created,
      id: result.id,
      slug: result.slug,
      status: result.status,
      published_at: result.publishedAt,
      live,
      url: urlOf(result.slug),
      ...(prepared.warnings.length ? { warnings: prepared.warnings } : {}),
    });
  } catch (error) {
    console.error("blog upsert failed", error);
    return json(500, { error: "internal_error" });
  }
}

export async function handleList(request: Request, ctx: ApiContext): Promise<Response> {
  const denied = await authorise(request, ctx.token);
  if (denied) return denied;
  if (!ctx.db) return json(503, { error: "database_unavailable" });
  const params = new URL(request.url).searchParams;
  const limit = Math.min(100, Math.max(1, Math.floor(Number(params.get("limit")) || 25)));
  const offset = Math.max(0, Math.floor(Number(params.get("offset")) || 0));
  try {
    const { total, posts } = await adminList(ctx.db, limit, offset, (ctx.now ?? new Date()).toISOString());
    return json(200, { total, limit, offset, posts: posts.map((p) => ({ slug: p.slug, title: p.title, status: p.status, live: p.live, external_id: p.externalId, published_at: p.publishedAt, updated_at: p.updatedAt, url: urlOf(p.slug) })) });
  } catch (error) {
    console.error("blog list failed", error);
    return json(500, { error: "internal_error" });
  }
}

export async function handleGet(request: Request, ctx: ApiContext, slug: string): Promise<Response> {
  const denied = await authorise(request, ctx.token);
  if (denied) return denied;
  if (!ctx.db) return json(503, { error: "database_unavailable" });
  try {
    const post = await adminGet(ctx.db, slug, (ctx.now ?? new Date()).toISOString());
    return post ? json(200, { ...post, url: urlOf(post.slug) }) : json(404, { error: "not_found" });
  } catch (error) {
    console.error("blog get failed", error);
    return json(500, { error: "internal_error" });
  }
}

export async function handleDelete(request: Request, ctx: ApiContext, slug: string): Promise<Response> {
  const denied = await authorise(request, ctx.token);
  if (denied) return denied;
  if (!ctx.db) return json(503, { error: "database_unavailable" });
  try {
    return (await removePost(ctx.db, slug)) ? json(200, { ok: true, deleted: slug }) : json(404, { error: "not_found" });
  } catch (error) {
    console.error("blog delete failed", error);
    return json(500, { error: "internal_error" });
  }
}
