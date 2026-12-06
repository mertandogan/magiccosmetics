import { createFileRoute } from "@tanstack/react-router";

import { bindings } from "@/lib/bindings.server";
import { handleDelete, handleGet } from "@/lib/blog-api.server";

const context = () => {
  const env = bindings();
  return { db: env.DB, token: env.BLOG_INGEST_TOKEN };
};

export const Route = createFileRoute("/api/blog/posts/$slug")({
  server: {
    handlers: {
      GET: ({ request, params }) => handleGet(request, context(), params.slug),
      DELETE: ({ request, params }) => handleDelete(request, context(), params.slug),
    },
  },
});
