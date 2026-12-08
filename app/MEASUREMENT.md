# Measurement: cookie choice, Tag Manager, GA4, Clarity and the pixels

Everything here is **off** until a Tag Manager container ID is set in `src/site/measurement.ts`. Until then nothing is tracked, no cookie card is shown and the Content Security Policy is unchanged.

## Switching it on

1. The owner creates the accounts and sends the IDs (nobody else signs in for them):
   - Google Tag Manager, a web container: `GTM-XXXXXXX`.
   - Google Analytics 4 property: `G-XXXXXXXXXX` (goes inside Tag Manager, not into the code).
   - Microsoft Clarity project ID, Meta pixel ID, TikTok pixel ID (also inside Tag Manager).
   - Google Search Console as a **domain property**, verified with a DNS TXT record. The meta tag method would break when the live site moves between Shopify and this app.
2. Publish a privacy and cookie page before launch (UK PECR and UK GDPR transparency). It names the tools, the cookies they set, how long they last and how to withdraw consent (the "Cookie settings" link in the footer). Put its path in `MEASUREMENT.privacyPath`, and the card links to it.
3. Set `MEASUREMENT.gtmId` and deploy. The CSP adds the script hosts by itself.
4. Try it on the preview address first: add that host to `MEASUREMENT.testHosts`, open Tag Manager Preview, then remove the host again before launch.

## What the code does

- Tracks only on `magiccosmetics.co.uk`, `magiccosmetics.com.tr` (with or without `www`) and any host in `testHosts`. Never on the preview address.
- Nothing that is not strictly necessary loads before the visitor chooses. Accept all and Reject all look the same, and Manage choices has separate Analytics and Marketing switches.
- The choice is kept in the browser (`localStorage`, key `mc_consent`, 180 days) and is never sent anywhere. The footer link "Cookie settings" reopens the card.
- Consent Mode v2: `default` is sent as denied before anything else, and `update` follows the choice. The container itself loads only after something is allowed, so a visitor who rejects causes no request to Google at all.
- Taking a permission back after the container has loaded clears the cookies of the tools and reloads the page, because a running script cannot be switched off. Adding a permission needs no reload.
- A choice older than six months is asked for again.

## Data layer events

| Event | When | Fields |
| --- | --- | --- |
| `spa_page_view` | the first page after the container loads, and every page change inside the app | `page_path`, `page_location`, `page_title`, `page_referrer`, `locale` |
| `shop_click` | a click on a link to a store (the English or the Turkish shop) | `cta_id`, `link_url`, `link_text`, `locale` |
| `cta_click` | a click on anything marked `data-cta="name"` that is not a store link | the same |
| `consent_analytics_granted`, `consent_marketing_granted` | a permission added while the container is already running | `page_path`, `page_location`, `page_title`, `locale` |

`cta_id` is the `data-cta` name (`header-shop-now`, `menu-shop-now`, `float-shop-now`, `lang-switch`). A store link without a name reports `shop-link`. To measure a new button, give it a `data-cta` name.

## The Tag Manager container

- **Admin > Container settings > Enable consent overview.** Every tag below gets "Require additional consent": analytics tags `analytics_storage`, ad tags `ad_storage`.
- **GA4 configuration tag** (`G-…`): turn off sending the page view automatically, and fire it on the custom event `spa_page_view` plus `consent_analytics_granted`. In the GA4 property, switch off "Page changes based on browser history events" in enhanced measurement, otherwise every page counts twice.
- **GA4 event tags** for `shop_click` and `cta_click`: parameters `cta_id`, `link_url`, `link_text`, `locale` from Data Layer Variables. Mark `shop_click` as a key event.
- **Microsoft Clarity**: the official Clarity tag from the template gallery, same triggers as the GA4 configuration tag.
- **Meta pixel and TikTok pixel**: base tag on `spa_page_view` plus `consent_marketing_granted`; a custom event on `shop_click`. Require `ad_storage`.
- Use built-in and Data Layer variables only. Custom JavaScript variables need `'unsafe-eval'`, which the policy deliberately does not allow.

## The Shopify stores

Purchases happen on Shopify, so the purchase and checkout events come from Shopify's own channel apps (Google & YouTube, Facebook & Instagram, TikTok) and Shopify's own cookie banner, not from this app. The stores sit on subdomains of the same domains, so the GA4 cookie is shared and a visit that crosses to the shop stays one session.

## Tests

`tests/measurement.test.ts` covers the saved choice, Consent Mode, which clicks are reported, the CSP, and the loader in a stand-in browser (nothing before a choice, the update before the container, reject, returning visitor, withdrawing, page views once per page).
