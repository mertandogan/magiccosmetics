-- Blog posts for /blog, filled through the token-protected API (see BLOG-API.md).
-- ONE database is shared by preview and production, so this file only ever adds things.
CREATE TABLE IF NOT EXISTS blog_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  external_id TEXT UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  meta_title TEXT,
  meta_description TEXT,
  body_html TEXT NOT NULL,
  cover_image_url TEXT,
  cover_image_alt TEXT,
  category TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  author TEXT,
  faq TEXT NOT NULL DEFAULT '[]',
  product_keys TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'published',
  published_at TEXT NOT NULL,
  reading_minutes INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_blog_posts_listing ON blog_posts (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_posts_category ON blog_posts (category);
