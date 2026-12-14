# Magic Cosmetics UK site: full source

This branch holds the full buildable Higgsfield project behind the Magic Cosmetics UK site: the `scroll-scrub` website scaffold, the vendored `app/packages/`, the site's own code and its film, plate and OG media.
Every file is byte-identical to the deployed Higgsfield build `76dfa46` (website `magiccosmetics-uk`, branch `main`), except for these deliberate differences:

- Question-form H2 headings in the three guides: `app/src/site/guides.ts`, with the Turkish text in `app/src/site/i18n-tr.ts`. Not in the deployed build yet.
- The measurement kit (cookie card, Tag Manager loader, CSP hosts), not in the deployed build yet. New: `app/src/site/measurement.ts`, `consent-core.ts`, `consent.ts`, `tag-manager.ts`, `consent-banner.tsx`, `app/tests/measurement.test.ts`, `app/MEASUREMENT.md`. Changed: `app/src/routes/__root.tsx`, `app/src/site/shell.tsx`, `app/src/site/site.css`, `app/src/lib/security-headers.server.ts`, and new Turkish strings in `i18n-tr.ts`. It does nothing until a container ID is set in `app/src/site/measurement.ts`, and the Content-Security-Policy is unchanged while it is off.
- `app/src/app-meta.json`: `og_image_url` is the site's own `/assets/og/magic-og.jpg` instead of the identical copy on the Higgsfield CDN (see Share cover).
- The root `.gitignore` also ignores `dist`, `.DS_Store` and `.tanstack` (Higgsfield's lists only `node_modules`; `app/.gitignore` is Higgsfield's own).

First pushed 2026-11-08 as an overlay. Synced 2026-11-11 (`ba20e8f`) and 2026-12-06 (`76dfa46`: the blog and its publishing API, the Turkish version of the site, copy for end users, a steadier scroll film on phones). The full scaffold and vendored packages were added on 2026-12-06 from the Higgsfield repository at `76dfa46`, so no copy-over or patch step is needed any more.

## Build and test

From `app/`:

```bash
cd app && bun install && bun run build
bun test tests/*.test.ts
```

The project is bun-only (no npm, npx or yarn). `app/src/routeTree.gen.ts` is generated; do not edit it by hand.

For the blog, set the secret `BLOG_INGEST_TOKEN` and deploy once. The tables come from `app/migrations/0002_blog.sql` (`0001` is the scaffold's own; one database is shared by preview and production, so migrations only add). `app/BLOG-API.md` describes the publishing API.

## Scaffold changes for this site

Four scaffold files were changed for the blog and the Turkish version (already applied in this branch):

- `app/package.json`: adds `marked`, which cleans blog articles.
- `app/app.manifest.json`: `"db": true`, because the blog needs the database.
- `app/src/lib/bindings.server.ts`: adds the `BLOG_INGEST_TOKEN` secret to the `AppEnv` type.
- `app/src/server.ts`: decides the language of every request (`decideLocale`), passes it on in the `x-mc-locale` header, remembers a chosen language in a cookie, registers the Turkish text once when the Worker starts, and passes `request` to both `applySecurityHeaders(...)` calls.

## Shop and language switches (read before launch)

`CHECKOUT_LIVE` in `app/src/site/data.ts` is `false`. While it is false, `SHOP_URL` is the current store at magiccosmetics.co.uk (its real product and collection handles are mapped in `STORE_PRODUCTS` and `STORE_COLLECTIONS`) and the footer newsletter form is hidden. Set it to `true` once the new store at shop.magiccosmetics.co.uk is live, and BEFORE magiccosmetics.co.uk is served by this site. Otherwise every buy button points back at this site.

The Turkish version uses the English text as the key. The Turkish text is in `app/src/site/i18n-tr.ts` (its own chunk) and the Turkish-only pages and home questions are in `app/src/site/data-tr.ts`. The language of a request is decided in `app/src/lib/locale.server.ts`, in this order: `?lang=tr` or `?lang=en` (saved in a cookie), the saved cookie, the host (magiccosmetics.com.tr and www are Turkish), and, only when `GEO_REDIRECT_LIVE` is on, a visitor from Turkey. Crawlers and link previews are never redirected. The flags in `app/src/site/data.ts`:

- `TR_DOMAIN_LIVE` (false): canonical links, hreflang and the language switch use the two domains. Flip it together with pointing magiccosmetics.com.tr at this site, otherwise Turkish pages name the English URLs as canonical.
- `GEO_REDIRECT_LIVE` (false): sends a first visit from Turkey to the Turkish site. Needs the owner's go-ahead.
- `TR_SHOP_URL`: the Turkish Shopify store, `https://shop.magiccosmetics.com.tr`. While it is set, the Turkish site says Shop now and that the store is open. Set it to `null` to show "coming soon" instead, and keep it `null` while the store only shows its password page.
- `TR_STORE_PRODUCTS` and `TR_STORE_COLLECTIONS`: our product and collection keys mapped to the Turkish store's own handles (checked against the store on 2026-12-14). A product without a handle sends its Turkish Shop now to the store's front page, and its card shows no Add to bag.

## Powder images

The six `hair-styling-powder-*` images in `app/public/assets/products/`, their three entries in `app/src/site/products-manifest.json` and `hasImage: true` on the powder line of `app/src/site/data.ts` are the same as the deployed build (sha256-checked on 2026-12-06). They were held back until 2026-12-06, when the owner asked to add them.

## Share cover

The default share image is the site's own `app/public/assets/og/magic-og.jpg` (1200x630). It is byte-identical to the image on the Higgsfield CDN that the Higgsfield build's `app-meta.json` names, so `og_image_url` now points at the local file and link previews work on any host. `marketplace_cover_url` (1800x1200) still names the Higgsfield CDN: only the Higgsfield marketplace feed reads it, the site itself never renders it, and the template check needs a value there.

## Fonts

`app/public/fonts` holds the trimmed copies that the deployed build serves: Outfit variable (`@fontsource-variable/outfit` 5.3.0) and IBM Plex Mono 400 and 500, all under the SIL Open Font License 1.1.

## Not included on purpose

`node_modules`, `dist`, `.env` files and the Higgsfield marketplace cover image (used only by the Higgsfield feed).
