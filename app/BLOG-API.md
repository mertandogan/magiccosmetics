# Blog publishing API

The blog at `/blog` is filled by a publishing tool (Meons Creator) through a small token-protected API. Posts are stored in the site's D1 database, so they appear without a new deploy. Each post gets its own page, an entry in `sitemap.xml`, `blog/rss.xml` and `llms.txt`, and BlogPosting structured data. Until the first post is published, `/blog` stays `noindex` and is left out of the sitemap.

## Kurulum (Murat için)

1. Higgsfield'de web sitesinin ayarlarında `BLOG_INGEST_TOKEN` adında bir secret (gizli anahtar) ekle. Değer en az 24 karakter, rastgele ve yalnızca sana ait olmalı (parola yöneticisinden üret). Değeri sohbete yazma.
2. Siteyi bir kez yeniden yayınla (deploy). Secret bir sonraki deploy'da devreye girer. Secret yoksa API her isteğe `503 ingest_disabled` döner, yani kapalı kalır.
3. Meons Creator'ın webhook ya da REST API (özel yayın) ayarına şunları gir:
   - URL: `https://magiccosmetics.co.uk/api/blog/posts` (alan adı taşınana kadar `https://magiccosmetics-uk.higgsfield.app/api/blog/posts`)
   - Yöntem: `POST`, gövde: JSON
   - Başlık: `Authorization: Bearer <BLOG_INGEST_TOKEN>` (araç `Authorization` başlığı vermiyorsa `X-API-Key: <token>` da çalışır)
4. Meons Creator bunlardan birini yapamıyorsa (örneğin yalnızca e-posta, RSS ya da Shopify blogu gönderiyorsa) bize söyle, giriş yolunu ona göre ekleriz.

Token'ı değiştirmek için secret'ı güncelle ve yeniden yayınla. Eski token hemen geçersiz olur.

## API reference

Base URL: the site origin. Every request needs the token. Requests without it get `401`; if the server has no valid token configured they get `503`.

| Method and path | What it does |
| --- | --- |
| `POST /api/blog/posts` (or `PUT`) | Create or update a post. Updates match on `external_id` first, then `slug`, so sending the same article twice never duplicates it. Returns `201` when created, `200` when updated. |
| `GET /api/blog/posts?limit=25&offset=0` | List posts, drafts and scheduled ones included. |
| `GET /api/blog/posts/{slug}` | One post as stored, including drafts. |
| `DELETE /api/blog/posts/{slug}` | Remove a post. |

### Fields

Only `title` and `content` are required. Common alternative names are accepted (for example `headline`, `body`, `html`, `markdown`, `summary`, `featured_image`, `date`, `keywords`) and a payload wrapped in `post`, `article` or `data` is unwrapped. The reply to a rejected post lists `accepted_fields`.

| Field | Notes |
| --- | --- |
| `title` | 5 to 160 characters. Used as the page `h1`. |
| `content` | HTML or Markdown (detected, or set `content_format` to `html` or `markdown`). 40 to 400,000 characters. Do not repeat the title as an `h1`; any `h1` is turned into an `h2`. |
| `slug` | Optional. Letters, digits and dashes; made from the title when missing. A full permalink is reduced to its last path segment. |
| `external_id` | Optional but recommended: the tool's own id, so re-sends update the same post. |
| `excerpt` | Shortened to 300 characters; shown on cards and in search results. Made from the text when missing. |
| `meta_title`, `meta_description` | Optional overrides for the page title and description. Keep them near 60 and 155 characters. |
| `cover_image_url`, `cover_image_alt` | A full `https://` image URL, ideally 1600 x 900. Ignored (with a warning) when it is not https. |
| `category`, `tags` | One category, up to 15 tags (array, or comma separated text). |
| `author` | Optional. Leave it out and the byline is Magic Cosmetics. |
| `faq` | Array of `{ "q": "...", "a": "..." }`, up to 12. Becomes FAQ structured data and an FAQ block under the article. |
| `products` | Up to 8 product keys, such as `curl-cream-pump-200ml`, `avocado-oil-curl-cream-pump-400ml`, `hair-styling-powder-gum-01`. Shown as "Products in this article". Unknown keys are ignored with a warning. |
| `status` | `published` (default) or `draft`. Drafts are not shown anywhere. |
| `published_at` | ISO date such as `2026-12-07` or `2026-12-07T09:00:00Z`. A future date schedules the post: it goes live by itself at that time. |

### Example

```bash
curl -X POST "https://magiccosmetics.co.uk/api/blog/posts" \
  -H "Authorization: Bearer $BLOG_INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "meons-123",
    "title": "How to refresh curls between washes",
    "category": "Curl care",
    "tags": ["curls", "routine"],
    "excerpt": "Bring curls back on day two or three with water and a small amount of leave-in cream.",
    "content": "<p>Mist your curls until damp...</p><h2>Start with water</h2><p>...</p>",
    "cover_image_url": "https://example.com/cover.jpg",
    "cover_image_alt": "Curly hair after a refresh",
    "products": ["curl-cream-pump-200ml"],
    "faq": [{ "q": "Can I refresh curls every day?", "a": "Yes, with a small amount." }],
    "published_at": "2026-12-07T09:00:00Z"
  }'
```

A successful reply looks like `{"ok":true,"created":true,"slug":"how-to-refresh-curls-between-washes","status":"published","live":true,"url":"https://magiccosmetics.co.uk/blog/how-to-refresh-curls-between-washes"}`; `warnings` lists anything that was dropped.

### Safety

- The article HTML is cleaned when it is saved and again when it is shown: only an allow-list of tags and attributes survives, scripts, inline event handlers, iframes, forms and `javascript:` links are removed, images must be `https` or site-relative, and external links get `rel="noopener noreferrer"`.
- The token is compared in constant time and the endpoints are excluded from `robots.txt` crawling.
- Bodies over 1 MB are rejected with `413`.
- Do not claim things the brand cannot prove (made in the UK, clinical results, comparisons that name other brands). The site's wording rules are in the project notes.
