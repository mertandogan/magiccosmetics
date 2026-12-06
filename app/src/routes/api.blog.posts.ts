import { createFileRoute } from "@tanstack/react-router";

import { bindings } from "@/lib/bindings.server";
import { handleList, handleUpsert } from "@/lib/blog-api.server";

/** Publishing API for the blog: POST an article (create or update), GET the list. Every call needs the BLOG_INGEST_TOKEN secret. See BLOG-API.md. */
const context = () => {
  const env = bindings();
  return { db: env.DB, token: env.BLOG_INGEST_TOKEN };
};

export const Route = createFileRoute("/api/blog/posts")({
  server: {
    handlers: {
      GET: ({ request }) => handleList(request, context()),
      POST: ({ request }) => handleUpsert(request, context()),
      PUT: ({ request }) => handleUpsert(request, context()),
    },
  },
});
