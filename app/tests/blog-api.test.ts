import { beforeEach, describe, expect, test } from "bun:test";

import { authorise, handleDelete, handleGet, handleList, handleUpsert, normalisePayload, prepareInput } from "../src/lib/blog-api.server";
import { getPublishedPost, latestPublished, listPublished, relatedPosts, sitemapPosts } from "../src/lib/blog-db.server";
import { fakeD1 } from "./helpers/fake-d1";

const TOKEN = "test-token-0123456789-abcdefghij";
const NOW = new Date("2026-12-06T12:00:00.000Z");
const URL_BASE = "https://magiccosmetics.co.uk/api/blog/posts";

const BODY = "<p>Curls need moisture before definition. Apply cream to wet hair, scrunch upwards and leave it alone while it dries.</p><h2>Step one</h2><p>Detangle with conditioner in your hair, then rinse.</p><h2>Step two</h2><p>Apply curl cream in sections.</p>";
const article = (over: Record<string, unknown> = {}) => ({ title: "How to refresh curls between washes", content: BODY, ...over });

const send = (body: unknown, opts: { token?: string | null; method?: string; header?: "bearer" | "x-api-key"; url?: string } = {}) => {
  const token = opts.token === undefined ? TOKEN : opts.token;
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers[opts.header === "x-api-key" ? "x-api-key" : "authorization"] = opts.header === "x-api-key" ? token : `Bearer ${token}`;
  return new Request(opts.url ?? URL_BASE, { method: opts.method ?? "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
};

let ctx: { db: ReturnType<typeof fakeD1>["db"]; token: string; now: Date };
let sqlite: ReturnType<typeof fakeD1>["sqlite"];
beforeEach(() => {
  const f = fakeD1();
  sqlite = f.sqlite;
  ctx = { db: f.db, token: TOKEN, now: NOW };
});

const rowCount = () => (sqlite.query("SELECT COUNT(*) AS n FROM blog_posts").get() as { n: number }).n;

describe("the API refuses everything without the secret", () => {
  test("no secret configured, or one that is too short, disables the API", async () => {
    for (const token of [undefined, "", "short-secret"]) {
      const res = await handleUpsert(send(article(), { token: TOKEN }), { ...ctx, token });
      expect(res.status).toBe(503);
    }
    expect(rowCount()).toBe(0);
  });

  test("missing and wrong tokens are 401, on every route", async () => {
    for (const token of [null, "wrong-token-0123456789-abcdefghij", TOKEN.slice(0, -1), TOKEN + "x"]) {
      expect((await handleUpsert(send(article(), { token }), ctx)).status).toBe(401);
      expect((await handleList(send("", { token, method: "GET" }), ctx)).status).toBe(401);
      expect((await handleGet(send("", { token, method: "GET" }), ctx, "any")).status).toBe(401);
      expect((await handleDelete(send("", { token, method: "DELETE" }), ctx, "any")).status).toBe(401);
    }
    expect(rowCount()).toBe(0);
  });

  test("Bearer and X-API-Key both work", async () => {
    expect(await authorise(send({}), TOKEN)).toBeNull();
    expect(await authorise(send({}, { header: "x-api-key" }), TOKEN)).toBeNull();
    expect((await authorise(send({}, { token: null }), TOKEN))?.status).toBe(401);
  });

  test("no database is a clean 503, not a crash", async () => {
    expect((await handleUpsert(send(article()), { token: TOKEN })).status).toBe(503);
  });
});

describe("publishing an article", () => {
  test("a new article is created, cleaned and live at once", async () => {
    const res = await handleUpsert(send(article({ content: BODY + "<script>alert(1)</script>", excerpt: "A short summary.", category: "Curl care", tags: ["curls", "routine"], author: "Magic Cosmetics" })), ctx);
    expect(res.status).toBe(201);
    const out = await res.json();
    expect(out).toMatchObject({ ok: true, created: true, slug: "how-to-refresh-curls-between-washes", status: "published", live: true, url: "https://magiccosmetics.co.uk/blog/how-to-refresh-curls-between-washes" });

    const post = await getPublishedPost(ctx.db, out.slug, NOW.toISOString());
    expect(post?.title).toBe("How to refresh curls between washes");
    expect(post?.bodyHtml).not.toContain("script");
    expect(post?.bodyHtml).toContain('<h2 id="step-one">Step one</h2>');
    expect(post?.toc.map((t) => t.id)).toEqual(["step-one", "step-two"]);
    expect(post?.excerpt).toBe("A short summary.");
    expect(post?.tags).toEqual(["curls", "routine"]);
  });

  test("sending the same article again updates it, it does not duplicate", async () => {
    const first = await (await handleUpsert(send(article({ external_id: "meons-123" })), ctx)).json();
    const second = await handleUpsert(send(article({ external_id: "meons-123", title: "How to refresh curls between wash days", content: BODY + "<p>One more tip about water.</p>" })), ctx);
    expect(second.status).toBe(200);
    const out = await second.json();
    expect(out.created).toBe(false);
    expect(out.slug).toBe(first.slug);
    expect(rowCount()).toBe(1);
    expect((await getPublishedPost(ctx.db, first.slug, NOW.toISOString()))?.bodyHtml).toContain("One more tip about water");
  });

  test("without an id, the same title still maps to the same post", async () => {
    await handleUpsert(send(article()), ctx);
    const again = await (await handleUpsert(send(article({ content: BODY + "<p>Edited.</p>" })), ctx)).json();
    expect(again.created).toBe(false);
    expect(rowCount()).toBe(1);
  });

  test("two different articles with the same title get different addresses", async () => {
    const a = await (await handleUpsert(send(article({ external_id: "a" })), ctx)).json();
    const b = await (await handleUpsert(send(article({ external_id: "b" })), ctx)).json();
    expect(a.slug).toBe("how-to-refresh-curls-between-washes");
    expect(b.slug).toBe("how-to-refresh-curls-between-washes-2");
    expect(rowCount()).toBe(2);
  });

  test("drafts stay hidden, and publishing the draft later makes it live", async () => {
    const draft = await (await handleUpsert(send(article({ external_id: "d1", status: "draft" })), ctx)).json();
    expect(draft).toMatchObject({ status: "draft", live: false });
    expect((await listPublished(ctx.db, 1, 9, NOW.toISOString())).total).toBe(0);
    expect(await getPublishedPost(ctx.db, draft.slug, NOW.toISOString())).toBeNull();
    expect(await sitemapPosts(ctx.db, NOW.toISOString())).toEqual([]);

    const live = await (await handleUpsert(send(article({ external_id: "d1", status: "published" })), ctx)).json();
    expect(live).toMatchObject({ created: false, status: "published", live: true });
    expect((await listPublished(ctx.db, 1, 9, NOW.toISOString())).total).toBe(1);
  });

  test("a future date schedules the post: hidden now, live once the date passes", async () => {
    const out = await (await handleUpsert(send(article({ published_at: "2026-12-10T09:00:00Z" })), ctx)).json();
    expect(out).toMatchObject({ status: "published", live: false });
    expect((await listPublished(ctx.db, 1, 9, NOW.toISOString())).total).toBe(0);
    expect((await listPublished(ctx.db, 1, 9, "2026-12-10T09:00:01.000Z")).total).toBe(1);
  });

  test("the list is newest first, paged, and only holds live posts", async () => {
    for (let i = 1; i <= 11; i++) await handleUpsert(send(article({ external_id: `p${i}`, title: `Post number ${i} about curls`, published_at: `2026-11-${String(i).padStart(2, "0")}T10:00:00Z` })), ctx);
    const page1 = await listPublished(ctx.db, 1, 9, NOW.toISOString());
    const page2 = await listPublished(ctx.db, 2, 9, NOW.toISOString());
    expect(page1).toMatchObject({ total: 11, pages: 2, page: 1 });
    expect(page1.posts[0].title).toBe("Post number 11 about curls");
    expect(page1.posts).toHaveLength(9);
    expect(page2.posts.map((p) => p.title)).toEqual(["Post number 2 about curls", "Post number 1 about curls"]);
    expect((await latestPublished(ctx.db, 3, NOW.toISOString())).map((p) => p.title)).toEqual(["Post number 11 about curls", "Post number 10 about curls", "Post number 9 about curls"]);
  });

  test("related posts prefer the same category", async () => {
    await handleUpsert(send(article({ external_id: "x1", title: "Powder basics for fine hair", category: "Styling", published_at: "2026-11-01T10:00:00Z" })), ctx);
    await handleUpsert(send(article({ external_id: "x2", title: "Curl cream for frizz control", category: "Curl care", published_at: "2026-11-02T10:00:00Z" })), ctx);
    await handleUpsert(send(article({ external_id: "x3", title: "Wash day routine for waves", category: "Styling", published_at: "2026-11-03T10:00:00Z" })), ctx);
    const related = await relatedPosts(ctx.db, { slug: "powder-basics-for-fine-hair", category: "Styling" }, 3, NOW.toISOString());
    expect(related.map((p) => p.slug)).toEqual(["wash-day-routine-for-waves", "curl-cream-for-frizz-control"]);
  });

  test("get, list and delete work with the token", async () => {
    const out = await (await handleUpsert(send(article({ status: "draft" })), ctx)).json();
    const got = await handleGet(send("", { method: "GET" }), ctx, out.slug);
    expect(got.status).toBe(200);
    expect((await got.json()).status).toBe("draft");
    const list = await (await handleList(send("", { method: "GET", url: `${URL_BASE}?limit=5` }), ctx)).json();
    expect(list).toMatchObject({ total: 1, limit: 5 });
    expect(list.posts[0]).toMatchObject({ slug: out.slug, status: "draft", live: false });
    expect((await handleDelete(send("", { method: "DELETE" }), ctx, out.slug)).status).toBe(200);
    expect((await handleDelete(send("", { method: "DELETE" }), ctx, out.slug)).status).toBe(404);
    expect((await handleGet(send("", { method: "GET" }), ctx, out.slug)).status).toBe(404);
    expect(rowCount()).toBe(0);
  });

  test("what is stored is clean even if the body was tampered with in the database", async () => {
    const out = await (await handleUpsert(send(article()), ctx)).json();
    sqlite.query("UPDATE blog_posts SET body_html = ? WHERE slug = ?").run('<p onclick="alert(1)">hi</p><script>alert(2)</script><a href="javascript:alert(3)">x</a>', out.slug);
    const post = await getPublishedPost(ctx.db, out.slug, NOW.toISOString());
    expect(post?.bodyHtml).not.toMatch(/script|onclick|javascript/i);
  });
});

describe("what the API rejects", () => {
  test("bad input is a clear 4xx and nothing is saved", async () => {
    const cases: [unknown, number][] = [
      [article({ title: "Hi" }), 422],
      [article({ content: "too short" }), 422],
      [{ content: BODY }, 422],
      [article({ published_at: "next tuesday" }), 422],
      [article({ content: "<script>alert(1)</script><style>p{}</style>" + " ".repeat(80) }), 422],
      ["not json at all", 400],
      [JSON.stringify(article({ content: "x".repeat(1_100_000) })), 413],
    ];
    for (const [body, status] of cases) expect((await handleUpsert(send(body), ctx)).status).toBe(status);
    expect(rowCount()).toBe(0);
  });

  test("validation errors list the field names the API accepts", async () => {
    const out = await (await handleUpsert(send({ content: BODY }), ctx)).json();
    expect(out.error).toBe("validation_failed");
    expect(out.issues[0].field).toBe("title");
    expect(out.accepted_fields).toContain("meta_description");
  });
});

describe("a publishing tool's own field names are understood", () => {
  test("common aliases", () => {
    const { value } = normalisePayload({ headline: "A headline for the post", html: BODY, summary: "Sum", featured_image: { url: "https://cdn.example.com/a.jpg", alt: "Alt text" }, keywords: "a, b ; c", categories: ["Hair care", "Other"], date: "2026-12-01", seo_title: "SEO", seo_description: "SEO desc", post_id: 42 });
    expect(value).toMatchObject({ title: "A headline for the post", content: BODY, excerpt: "Sum", cover_image_url: "https://cdn.example.com/a.jpg", cover_image_alt: "Alt text", tags: ["a", "b", "c"], category: "Hair care", published_at: "2026-12-01", meta_title: "SEO", meta_description: "SEO desc", external_id: "42" });
  });

  test("WordPress style objects and a wrapper object", () => {
    const { value } = normalisePayload({ post: { title: { rendered: "Wrapped title here" }, content: { rendered: BODY }, slug: "wrapped" } });
    expect(value).toMatchObject({ title: "Wrapped title here", content: BODY, slug: "wrapped" });
  });

  test("status words, including one it does not know", () => {
    expect(normalisePayload({ status: "Draft" }).value.status).toBe("draft");
    expect(normalisePayload({ status: "publish" }).value.status).toBe("published");
    const odd = normalisePayload({ status: "mystery" });
    expect(odd.value.status).toBe("draft");
    expect(odd.warnings[0]).toContain("mystery");
  });

  test("a permalink becomes a slug, bad pieces become warnings, not failures", async () => {
    const r = await prepareInput(article({ slug: "https://example.com/blog/My-Great-Post/?utm=1", cover_image_url: "http://insecure.example/a.jpg", products: ["curl-cream-pump-200ml", "not-a-product"] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.input.slug).toBe("my-great-post");
    expect(r.input.coverImageUrl).toBeNull();
    expect(r.input.productKeys).toEqual(["curl-cream-pump-200ml"]);
    expect(r.warnings.length).toBe(2);
  });

  test("Markdown content is converted", async () => {
    const r = await prepareInput(article({ content: "Curls love water.\n\n## Step one\n\nApply cream to **wet** hair and scrunch.\n\n- Sections\n- Patience\n" }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.input.bodyHtml).toContain("<h2>Step one</h2>");
    expect(r.input.bodyHtml).toContain("<strong>wet</strong>");
    expect(r.input.bodyHtml).toContain("<li>Sections</li>");
  });
});
