/** Shapes shared by the blog's server code and its pages. Plain data only, so they can cross the server function boundary. */
export type TocItem = { id: string; text: string; level: 2 | 3 };
export type FaqItem = { q: string; a: string };

export type BlogPostSummary = {
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  category: string | null;
  tags: string[];
  author: string | null;
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
};

export type BlogPost = BlogPostSummary & {
  metaTitle: string | null;
  metaDescription: string | null;
  bodyHtml: string;
  toc: TocItem[];
  faq: FaqItem[];
  productKeys: string[];
};

export type BlogList = { posts: BlogPostSummary[]; total: number; page: number; pages: number; pageSize: number };

export const BLOG_PAGE_SIZE = 9;
