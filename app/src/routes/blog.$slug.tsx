import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { fetchBlogPost } from "@/lib/api/blog.functions";
import type { BlogPost } from "@/site/blog-types";
import { currentLocale } from "@/site/current-locale";
import { money, pimg, productByKey, productTitle, shopUrl, storeUrlFor, type Product } from "@/site/data";
import { BlogCards, productAlt } from "@/site/sections";
import { blogPostingLd, breadcrumbLd, faqLd, orgLd, pageHead } from "@/site/seo";
import { Crumbs, Shell, prodLink } from "@/site/shell";

const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const POWDERS = ["hair-styling-powder-gum-01", "hair-styling-powder-berry-02", "hair-styling-powder-melon-03"];
const CREAMS = ["curl-cream-pump-200ml", "avocado-oil-curl-cream-250ml", "curl-therapy-keratin-200ml"];

/** The products linked under an article: the ones the tool chose, else a sensible set for the topic. */
function productsFor(post: BlogPost): Product[] {
  const about = `${post.title} ${post.category ?? ""} ${post.tags.join(" ")}`;
  const keys = post.productKeys.length ? post.productKeys : /powder|volume|matte|texture|hold/i.test(about) ? POWDERS : CREAMS;
  return keys.map((k) => productByKey(k)).filter((p): p is Product => Boolean(p)).slice(0, 3);
}

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    // The articles are English only for now, so a Turkish address for one has nothing to show.
    if (currentLocale() === "tr") throw notFound();
    const found = await fetchBlogPost({ data: { slug: params.slug } });
    if (!found) throw notFound();
    return found;
  },
  head: ({ loaderData }) => {
    const post = loaderData?.post;
    if (!post) return {};
    const path = `/blog/${post.slug}`;
    const suffixed = `${post.title} | Magic Cosmetics`;
    const extra = [
      { property: "article:published_time", content: post.publishedAt },
      { property: "article:modified_time", content: post.updatedAt },
      ...(post.category ? [{ property: "article:section", content: post.category }] : []),
      ...post.tags.map((t) => ({ property: "article:tag", content: t })),
    ];
    return pageHead({
      title: post.metaTitle ?? (suffixed.length <= 65 ? suffixed : post.title),
      description: post.metaDescription ?? post.excerpt,
      path,
      image: post.coverImageUrl ?? undefined,
      type: "article",
      alternates: false,
      extraMeta: extra,
      ld: [
        orgLd(),
        blogPostingLd(post),
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
          { name: post.title, path },
        ]),
        ...(post.faq.length ? [faqLd(post.faq)] : []),
      ],
    });
  },
  component: BlogPostPage,
});

function BlogPostPage() {
  const { post, related } = Route.useLoaderData();
  const prods = productsFor(post);
  return (
    <Shell ctaHref={prods[0] ? shopUrl(prods[0]) : undefined} trCtaHref={prods[0] ? (storeUrlFor(prods[0], "tr") ?? undefined) : undefined}>
      <article className="page">
        <div className="article">
          <Crumbs
            items={[
              { name: "Home", href: "/" },
              { name: "Blog", href: "/blog" },
              { name: post.title },
            ]}
          />
          <h1>{post.title}</h1>
          <p className="article__meta">
            <time dateTime={post.publishedAt}>{dateOf(post.publishedAt)}</time> · {post.readingMinutes} min read · By {post.author ?? "Magic Cosmetics"}
          </p>
          {post.excerpt ? <p className="answer">{post.excerpt}</p> : null}
          {post.coverImageUrl ? (
            <figure className="article__cover">
              <img src={post.coverImageUrl} alt={post.coverImageAlt ?? post.title} width={1200} height={675} loading="eager" decoding="async" fetchPriority="high" />
            </figure>
          ) : null}
          {post.toc.length > 2 ? (
            <nav className="toc" aria-label="On this page">
              <p className="eyebrow">On this page</p>
              <ol>
                {post.toc.map((t) => (
                  <li key={t.id} className={t.level === 3 ? "toc__sub" : undefined}>
                    <a href={`#${t.id}`}>{t.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}

          {/* Sanitised twice, once when the article is saved and again when it is read; see blog-content.server.ts. */}
          <div className="prose" dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />

          {prods.length ? (
            <>
              <h2>Products in this article</h2>
              <div className="minis">
                {prods.map((p) => (
                  <Link key={p.key} {...prodLink(p.key)} className="mini">
                    {p.hasImage ? <img src={pimg(p.key, "sm").src} width={pimg(p.key, "sm").width} height={pimg(p.key, "sm").height} alt={productAlt(p)} loading="lazy" decoding="async" /> : null}
                    <span>{productTitle(p)}</span>
                    <small>{money(p.price)}</small>
                  </Link>
                ))}
              </div>
            </>
          ) : null}

          {post.faq.length ? (
            <>
              <h2>Questions</h2>
              <div className="faq__list">
                {post.faq.map((f) => (
                  <details key={f.q}>
                    <summary>
                      <h3>{f.q}</h3>
                    </summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {related.length ? (
          <div className="wrap blog__related">
            <h2>Keep reading</h2>
            <BlogCards posts={related} headingLevel={3} />
          </div>
        ) : null}
      </article>
    </Shell>
  );
}
