import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { BLOG_PAGE_SIZE, type BlogList, type BlogPost, type BlogPostSummary } from "../../site/blog-types";
import { bindings } from "../bindings.server";
import { feedPosts, getPublishedPost, latestPublished, listPublished, relatedPosts, sitemapPosts, type FeedPost, type SitemapPost } from "../blog-db.server";

/**
 * Server functions the pages and feeds call to read the blog. They only ever return published posts,
 * and a missing or failing database reads as "no posts", so the rest of the site never breaks because of the blog.
 */

const EMPTY_LIST: BlogList = { posts: [], total: 0, page: 1, pages: 1, pageSize: BLOG_PAGE_SIZE };

export const fetchBlogList = createServerFn({ method: "GET" })
  .validator(z.object({ page: z.number().int().min(1).max(500) }))
  .handler(async ({ data }): Promise<BlogList> => {
    const { DB } = bindings();
    if (!DB) return { ...EMPTY_LIST, page: data.page };
    try {
      return await listPublished(DB, data.page);
    } catch (error) {
      console.error("blog list failed", error);
      return { ...EMPTY_LIST, page: data.page };
    }
  });

export const fetchLatestPosts = createServerFn({ method: "GET" })
  .validator(z.object({ limit: z.number().int().min(1).max(12) }))
  .handler(async ({ data }): Promise<BlogPostSummary[]> => {
    const { DB } = bindings();
    if (!DB) return [];
    try {
      return await latestPublished(DB, data.limit);
    } catch (error) {
      console.error("blog latest failed", error);
      return [];
    }
  });

export const fetchBlogPost = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/) }))
  .handler(async ({ data }): Promise<{ post: BlogPost; related: BlogPostSummary[] } | null> => {
    const { DB } = bindings();
    if (!DB) return null;
    try {
      const post = await getPublishedPost(DB, data.slug);
      if (!post) return null;
      return { post, related: await relatedPosts(DB, post, 3) };
    } catch (error) {
      console.error("blog post failed", error);
      return null;
    }
  });

export const fetchSitemapPosts = createServerFn({ method: "GET" }).handler(async (): Promise<SitemapPost[]> => {
  const { DB } = bindings();
  if (!DB) return [];
  try {
    return await sitemapPosts(DB);
  } catch (error) {
    console.error("blog sitemap failed", error);
    return [];
  }
});

export const fetchFeedPosts = createServerFn({ method: "GET" }).handler(async (): Promise<FeedPost[]> => {
  const { DB } = bindings();
  if (!DB) return [];
  try {
    return await feedPosts(DB, 30);
  } catch (error) {
    console.error("blog feed failed", error);
    return [];
  }
});
