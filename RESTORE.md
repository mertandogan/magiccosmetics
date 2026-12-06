# Magic Cosmetics UK site: full source

This branch holds the full buildable Higgsfield project behind the Magic Cosmetics UK site: the `scroll-scrub` website scaffold, the vendored `app/packages/`, the site's own code and its film, plate and OG media.
Every file is byte-identical to the deployed Higgsfield build `76dfa46` (website `magiccosmetics-uk`, branch `main`), except for these deliberate differences:

- The powder product images are held back (see Powder images): the `hair-styling-powder-*` files are left out, and `app/src/site/data.ts` and `app/src/site/products-manifest.json` are the held-back versions.
- The two share cover images are still only on the Higgsfield CDN (see Share cover).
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
- `TR_SHOP_URL`: the Turkish Shopify store, `https://shop.magiccosmetics.com.tr`. Set it to `null` to show "coming soon" instead of Shop now.
- `TR_STORE_PRODUCTS`: our product keys mapped to the Turkish store's product handles. Empty until the handles are known, so every Turkish Shop now goes to the store's front page.

## Powder images

The images and cut-outs of the three hair styling powders are held back until their labels are confirmed. In this branch the powder line in `app/src/site/data.ts` carries `hasImage: false` and `app/src/site/products-manifest.json` has no `hair-styling-powder-*` entries, so those pages fall back to the plate and the hold label. The deployed build has `hasImage: true`, three manifest entries and the `hair-styling-powder-*` files in `app/public/assets/products/`. To bring them back, copy those files and the three manifest entries from the Higgsfield repository and set `hasImage: true` on that line.

## Share cover

`app/src/app-meta.json` points `og_image_url` and `marketplace_cover_url` at images on the Higgsfield CDN, and `app/src/site/seo.ts` uses `og_image_url` as the default share image. Those two image files are not in this repo.

## Fonts

`app/public/fonts` holds the trimmed copies that the deployed build serves: Outfit variable (`@fontsource-variable/outfit` 5.3.0) and IBM Plex Mono 400 and 500, all under the SIL Open Font License 1.1.

## Not included on purpose

`node_modules`, `dist`, `.env` files, the powder images and the two share cover images.
