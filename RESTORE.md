# Magic Cosmetics UK site: app overlay

Only the files written for this site on top of the Higgsfield `scroll-scrub` website scaffold.
The `app/` files in this branch are byte-identical to the deployed Higgsfield build `76dfa46` (checked file by file with sha256 on 2026-12-06), except for two deliberate differences: the powder product images are held back (see Powder images) and the three font files are the fontsource originals (see Fonts). Four scaffold files that the build also changed are not copied here, only as a patch (see Scaffold changes).

First pushed 2026-11-08. Synced 2026-11-11 (`ba20e8f`) and 2026-12-06 (`76dfa46`: the blog and its publishing API, the Turkish version of the site, copy for end users, a steadier scroll film on phones).

The branch `claude/guide-h2-measurement` goes beyond `76dfa46` and is not in the deployed build yet: question-form H2 headings in the guides, and the measurement kit (cookie card, Tag Manager loader, CSP hosts, `app/MEASUREMENT.md`). The kit does nothing until a container ID is set in `app/src/site/measurement.ts`, so a restore behaves as before. The byte-identical statement above describes `claude/site-overlay`, not this branch.

Copy the `app/` folder of this branch over a fresh scaffold checkout (same relative paths), then:

1. Patch `app/src/server.ts` so both `applySecurityHeaders(...)` calls receive `request` as a second argument.
2. From the scaffold root run `patch -p1 < patches/scaffold.patch` (see Scaffold changes). Do step 1 first, the patch builds on it.
3. Add the media that is produced separately under `app/public/assets/`: `world/scene-01..04` (`.mp4`, `-poster.webp`, `-mobile.mp4`, `-mobile-poster.webp`), `plates/powder-smoke.webp`, `og/magic-og.jpg`. The old `lifestyle/barber-counter.webp` is no longer used.
4. `bun install && bun run build`, then `bun test tests/*.test.ts` from `app/` (100 tests at `76dfa46`).
5. For the blog, set the secret `BLOG_INGEST_TOKEN` in the website settings and deploy once. The tables come from `app/migrations/0002_blog.sql` (`0001` is the scaffold's own; one database is shared by preview and production, so migrations only add). `app/BLOG-API.md` describes the publishing API.

## Scaffold changes

Four scaffold files were changed for the blog and the Turkish version. They are not part of the overlay, only `patches/scaffold.patch`, which is made against the scaffold files as they are after step 1:

- `app/package.json`: adds `marked`, which cleans blog articles.
- `app/app.manifest.json`: `"db": true`, because the blog needs the database.
- `app/src/lib/bindings.server.ts`: adds the `BLOG_INGEST_TOKEN` secret to the `AppEnv` type.
- `app/src/server.ts`: decides the language of every request (`decideLocale`), passes it on in the `x-mc-locale` header, remembers a chosen language in a cookie and registers the Turkish text once when the Worker starts.

If the patch does not apply cleanly on a newer scaffold, make the same four changes by hand.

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

`app/public/fonts` holds the unmodified fontsource latin files: Outfit variable (`@fontsource-variable/outfit` 5.3.0) and IBM Plex Mono 400 and 500, all under the SIL Open Font License 1.1.
The deployed build serves trimmed copies of the same three files (about 28 KB for Outfit and 7.7 KB for each Plex Mono, instead of 32 KB and about 15 KB each), so it is slightly lighter. The typefaces are the same.

## Not included on purpose

`node_modules`, `dist`, `packages/` (vendored scaffold), `src/routeTree.gen.ts` and `bun.lock` (generated), the four scaffold files above (only the patch), the film, plate and OG images, and the powder images.
