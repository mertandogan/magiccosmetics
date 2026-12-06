import { createFileRoute } from "@tanstack/react-router";

import { fetchLatestPosts } from "@/lib/api/blog.functions";
import { BRAND, COLLECTIONS, FREE_DELIVERY_OVER, FROM_PRICE, HOME_FAQS, SHOP_HOST, SHOP_URL, SITE_URL, TR_SHOP_URL, TR_SITE_ORIGIN, money, productTitle, productsIn, type Product } from "@/site/data";
import { HOME_FAQS_TR } from "@/site/data-tr";
import { GUIDES } from "@/site/guides";
import { isTrHost, makeT } from "@/site/i18n";

/** The Turkish site's file for AI assistants. Written for Turkey: no pound prices, no UK delivery, no London address. */
function turkishLlms(): string {
  const t = makeT("tr");
  const o = TR_SITE_ORIGIN;
  const ready = Boolean(TR_SHOP_URL);
  const line = (p: Product) => `- [${productTitle(p, t)}](${o}/products/${p.key}): ${t(p.short)}`;
  return [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.name}; durulanmayan bukle kremleri, keratin ve protein bukle bakımları ve mat saç şekillendirici pudralar sunan bir bukle bakımı ve saç şekillendirme markasıdır. ${ready ? "Satın alma bağlantısı aşağıda." : "Türkiye mağazası çok yakında açılıyor."}`,
    "",
    "## Önemli sayfalar",
    `- [Ana sayfa](${o}/): bukle bakımı, şekillendirici pudra, rehberler ve sık sorulan sorular`,
    `- [${t("Curl care")}](${o}/collections/curl-care): ${t(COLLECTIONS["curl-care"].description)}`,
    `- [${t("Hair styling powder")}](${o}/collections/styling-powder): ${t(COLLECTIONS["styling-powder"].description)}`,
    `- [Rehberler](${o}/guides): bukleler nasıl belirginleştirilir, bukleler neden kabarır, şekillendirici pudra nasıl kullanılır`,
    `- [Hakkımızda](${o}/pages/about)`,
    `- [Teslimat](${o}/pages/delivery)`,
    `- [İletişim](${o}/pages/contact)`,
    ...(ready ? [`- [Mağaza](${TR_SHOP_URL}): güncel fiyat, stok ve teslimat seçenekleri`] : []),
    "",
    "## Bukle bakımı",
    ...productsIn("curl-care").map(line),
    "",
    "## Saç şekillendirici pudra",
    ...productsIn("styling-powder").map(line),
    "",
    "## Rehberler",
    ...GUIDES.map((g) => `- [${t(g.title)}](${o}/guides/${g.slug}): ${t(g.answer)}`),
    "",
    "## Bilgiler",
    `- Mağaza: ${ready ? `${TR_SHOP_URL}. Güncel fiyat, stok ve teslimat seçenekleri ödemeden önce orada gösterilir.` : "Türkiye mağazası çok yakında açılıyor. Fiyat ve teslimat bilgileri mağaza açıldığında paylaşılacak."}`,
    `- E-posta: ${BRAND.email}`,
    "",
    "## Sık sorulan sorular",
    ...HOME_FAQS_TR(ready).flatMap((f) => [`### ${f.q}`, f.a, ""]),
  ].join("\n");
}

export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Each site describes itself, in its own language: the host decides, so crawlers get a stable file.
        if (isTrHost(new URL(request.url).host)) return new Response(turkishLlms(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
        const o = SITE_URL;
        const posts = await fetchLatestPosts({ data: { limit: 10 } });
        const line = (p: ReturnType<typeof productsIn>[number]) => `- [${productTitle(p)}](${o}/products/${p.key}): ${p.short} ${money(p.price)}.`;
        const lines = [
          `# ${BRAND.name}`,
          "",
          `> ${BRAND.name} is a UK curl care and hair styling brand selling leave-in curl creams from ${FROM_PRICE}, keratin and protein curl treatments and matte hair styling powders direct to customers. UK delivery only. Checkout is on ${SHOP_HOST}.`,
          "",
          "## Key pages",
          `- [Home](${o}/): curl care, styling powder, guides and FAQ`,
          `- [Curl care](${o}/collections/curl-care): ${COLLECTIONS["curl-care"].description}`,
          `- [Hair styling powder](${o}/collections/styling-powder): ${COLLECTIONS["styling-powder"].description}`,
          `- [Guides](${o}/guides): how to define curls, why curls go frizzy, how to use styling powder`,
          ...(posts.length ? [`- [Blog](${o}/blog): articles on curl care and hair styling`] : []),
          `- [About](${o}/pages/about)`,
          `- [Delivery](${o}/pages/delivery)`,
          `- [Contact](${o}/pages/contact)`,
          `- [Shop and checkout](${SHOP_URL}): current prices, stock and delivery options`,
          "",
          "## Curl care",
          ...productsIn("curl-care").map(line),
          "",
          "## Hair styling powder",
          ...productsIn("styling-powder").map(line),
          "",
          "## Guides",
          ...GUIDES.map((g) => `- [${g.title}](${o}/guides/${g.slug}): ${g.answer}`),
          "",
          ...(posts.length ? ["## Blog", ...posts.map((p) => `- [${p.title}](${o}/blog/${p.slug}): ${p.excerpt}`), ""] : []),
          "## Facts",
          `- Prices: leave-in curl creams from ${FROM_PRICE}; hair styling powders ${money(productsIn("styling-powder")[0]?.price ?? 9.99)} for 20g. Current prices are shown at checkout.`,
          `- Delivery: UK only. Free standard delivery on orders over £${FREE_DELIVERY_OVER}. Options and times are shown at checkout.`,
          `- Address: ${BRAND.street}, ${BRAND.locality} ${BRAND.postcode}`,
          `- Email: ${BRAND.email}`,
          "",
          "## FAQ",
          ...HOME_FAQS.flatMap((f) => [`### ${f.q}`, f.a, ""]),
        ];
        return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
      },
    },
  },
});
