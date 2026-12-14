import { HOME_FAQS_TR } from "./data-tr";
import { isTrHost, type Locale, type T } from "./i18n";
import manifest from "./products-manifest.json";

export const SITE_URL = "https://magiccosmetics.co.uk";
/**
 * Where Shop now, Add to bag and the newsletter form send people: our one Shopify store, whose own product and collection handles are used below.
 * Today that store is served from magiccosmetics.co.uk. When this site takes over that domain, the store moves to shop.magiccosmetics.co.uk,
 * and this MUST be flipped to true first: otherwise every shop link would point back at this site.
 */
export const CHECKOUT_LIVE = true;
export const SHOP_URL = CHECKOUT_LIVE ? "https://shop.magiccosmetics.co.uk" : "https://magiccosmetics.co.uk";
export const SHOP_HOST = SHOP_URL.replace("https://", "");
/**
 * Turkish site (see magic-cosmetics-tr-en-plan). TR_DOMAIN_LIVE: magiccosmetics.com.tr serves this site, so the language switch and the redirect go there.
 * GEO_REDIRECT_LIVE: send first-time visitors from Turkey to the Turkish site; switched on only after the owner approves.
 * TR_SHOP_URL: the Turkish Shopify store, shop.magiccosmetics.com.tr (Murat opened it on 2026-12-06 and asked for Shop now to go there). While it is set, every
 * Turkish "Coming soon" becomes Shop now and the Turkish pages say the store is open. Set it to null to bring "coming soon" back, and keep it null while the
 * store only shows its password page ("Opening soon"): the Turkish pages must not say the store is open before it is.
 */
export const TR_SITE_ORIGIN = "https://magiccosmetics.com.tr";
export const TR_DOMAIN_LIVE = true;
export const GEO_REDIRECT_LIVE = false;
export const TR_SHOP_URL: string | null = "https://shop.magiccosmetics.com.tr";
/**
 * The Turkish store's own product handles, by our product key. They match the English store's today; each was ACTIVE and on the Online Store when checked on 2026-12-14.
 * A product missing here sends its Turkish Shop now to the store's front page, and its card shows no Add to bag.
 */
export const TR_STORE_PRODUCTS: Record<string, string> = {
  "curl-cream-200ml": "magic-cosmetics-curl-cream-200ml",
  "curl-cream-pump-200ml": "magic-cosmetics-curl-cream-pump-200ml",
  "curl-cream-pump-400ml": "magic-cosmetics-curl-cream-pump-400ml",
  "avocado-oil-curl-cream-250ml": "magic-cosmetics-avocado-oil-curl-cream-250ml",
  "avocado-oil-curl-cream-pump-200ml": "magic-cosmetics-avocado-oil-curl-cream-pump-200ml",
  "avocado-oil-curl-cream-pump-400ml": "magic-cosmetics-avocado-oil-curl-cream-pump-400ml",
  "curl-therapy-keratin-200ml": "magic-cosmetics-curl-therapy-keratin-200ml",
  "curl-therapy-protein-200ml": "magic-cosmetics-curl-therapy-protein-200ml",
  "hair-styling-powder-gum-01": "magic-cosmetics-hair-styling-powder-20g-gum-01",
  "hair-styling-powder-berry-02": "magic-cosmetics-hair-styling-powder-20g-berry-02",
  "hair-styling-powder-melon-03": "magic-cosmetics-hair-styling-powder-20g-melon-03",
};
/** The Turkish store's own collection handles, by our collection key (both on the Online Store with 8 and 4 products when checked on 2026-12-14). */
export const TR_STORE_COLLECTIONS: Record<string, string> = { "curl-care": "curl-care-treatment", "styling-powder": "powder-wax" };
/** Where Shop now goes in each language. The Turkish site has no store until TR_SHOP_URL is set, so it points to the contact page and says "coming soon". */
export function shopFor(locale: Locale): { href: string; ready: boolean } {
  if (locale === "tr") return TR_SHOP_URL ? { href: TR_SHOP_URL, ready: true } : { href: "/pages/contact", ready: false };
  return { href: SHOP_URL, ready: true };
}
/** The site that is canonical for a language: the Turkish pages are canonical on the Turkish domain only once it serves them. */
export const originFor = (locale: Locale) => (locale === "tr" && TR_DOMAIN_LIVE ? TR_SITE_ORIGIN : SITE_URL);
/** The store's own product handles, each checked against the live store on 5 December 2026 (every one answers directly, none through a redirect). */
const STORE_PRODUCTS: Record<string, string> = {
  "curl-cream-200ml": "magic-cosmetics-curl-cream-200ml",
  "curl-cream-pump-200ml": "magic-cosmetics-curl-cream-pump-200ml",
  "curl-cream-pump-400ml": "magic-cosmetics-curl-cream-pump-400ml",
  "avocado-oil-curl-cream-250ml": "magic-cosmetics-avocado-oil-curl-cream-250ml",
  "avocado-oil-curl-cream-pump-200ml": "magic-cosmetics-avocado-oil-curl-cream-pump-200ml",
  "avocado-oil-curl-cream-pump-400ml": "magic-cosmetics-avocado-oil-curl-cream-pump-400ml",
  "curl-therapy-keratin-200ml": "magic-cosmetics-curl-therapy-keratin-200ml",
  "curl-therapy-protein-200ml": "magic-cosmetics-curl-therapy-protein-200ml",
  "hair-styling-powder-gum-01": "magic-cosmetics-hair-styling-powder-20g-gum-01",
  "hair-styling-powder-berry-02": "magic-cosmetics-hair-styling-powder-20g-berry-02",
  "hair-styling-powder-melon-03": "magic-cosmetics-hair-styling-powder-20g-melon-03",
};
const STORE_COLLECTIONS: Record<string, string> = { "curl-care": "curl-care-treatment", "styling-powder": "powder-wax" };
/** Only the production domains may be indexed (the English one and the Turkish one); any other host (preview, workers.dev) gets noindex and a blocking robots.txt. */
export const isProductionHost = (host: string) => ["magiccosmetics.co.uk", "www.magiccosmetics.co.uk"].includes(host.toLowerCase().split(":")[0]) || isTrHost(host);
/** Browser chrome colour (stage black from the design brief). */
export const THEME_COLOR = "#0a0b09";
export const BRAND = {
  name: "Magic Cosmetics",
  email: "info@magiccosmetics.co.uk",
  street: "85 Great Portland Street, 1st Floor",
  locality: "London",
  postcode: "W1W 7LT",
};
/** Policy value taken from the strategy doc; confirm before launch. */
export const FREE_DELIVERY_OVER = 30;

type Dim = { w: number; h: number; kb: number };
const M = manifest as Record<string, { lg: Dim; sm: Dim }>;

export function pimg(key: string, size: "lg" | "sm" = "sm") {
  const m = M[key][size];
  return { src: `/assets/products/${key}-${size}.webp`, width: m.w, height: m.h };
}

export type Faq = { q: string; a: string };

export type Product = {
  key: string;
  name: string;
  size: string;
  line: "Curl Cream" | "Avocado Oil Curl Cream" | "Curl Therapy" | "Hair Styling Powder";
  collection: "curl-care" | "styling-powder";
  pack: "Flip-cap bottle" | "Pump bottle" | "Jar" | "Shaker";
  price: number;
  short: string;
  benefits: string[];
  how: string[];
  suitable: string;
  faqs: Faq[];
  guides: string[];
  /** Set false until the real packshot / label art is available. */
  hasImage: boolean;
  hold?: { label: string; level: 1 | 2 | 3 | 4 | 5 };
};

const CURL_HOW = [
  "Start with clean, damp hair and detangle gently.",
  "Work a small amount through each section from the mid-lengths to the ends.",
  "Scrunch upwards, then air dry or diffuse on a low heat without touching.",
  "Add a little more next time only if your curls still feel dry.",
];

const CURL_FAQ: Faq[] = [
  { q: "Can I use it every day?", a: "Yes. It is a leave-in product, so use a small amount after washing or to refresh damp curls on non-wash days." },
  { q: "Will it make my curls crunchy?", a: "A small amount applied to damp hair and left to dry untouched should leave curls soft. Scrunch out any stiffness once your hair is fully dry." },
];

export const PRODUCTS: Product[] = [
  {
    key: "curl-cream-200ml", name: "Curl Cream", size: "200ml", line: "Curl Cream", collection: "curl-care", pack: "Flip-cap bottle", price: 12.99,
    short: "A lightweight leave-in cream that softens, moisturises and defines curls without weighing them down.",
    benefits: ["Softens and moisturises", "Defines curl pattern", "Helps control frizz", "For all curl types"],
    how: CURL_HOW, suitable: "Curly and wavy hair, all curl types.", faqs: CURL_FAQ,
    guides: ["how-to-define-curls", "why-is-my-curly-hair-frizzy"], hasImage: true,
  },
  {
    key: "curl-cream-pump-200ml", name: "Curl Cream Pump", size: "200ml", line: "Curl Cream", collection: "curl-care", pack: "Pump bottle", price: 12.99,
    short: "The same lightweight leave-in curl cream in a pump bottle for quick, even application.",
    benefits: ["Softens and moisturises", "Defines curl pattern", "Easy pump application", "For all curl types"],
    how: CURL_HOW, suitable: "Curly and wavy hair, all curl types.", faqs: CURL_FAQ,
    guides: ["how-to-define-curls", "why-is-my-curly-hair-frizzy"], hasImage: true,
  },
  {
    key: "curl-cream-pump-400ml", name: "Curl Cream Pump", size: "400ml", line: "Curl Cream", collection: "curl-care", pack: "Pump bottle", price: 19.99,
    short: "The larger pump bottle of our lightweight leave-in curl cream, made for regular use at a lower price per 100ml.",
    benefits: ["Softens and moisturises", "Defines curl pattern", "Larger 400ml pump", "For all curl types"],
    how: CURL_HOW, suitable: "Curly and wavy hair, all curl types.", faqs: CURL_FAQ,
    guides: ["how-to-define-curls", "why-is-my-curly-hair-frizzy"], hasImage: true,
  },
  {
    key: "avocado-oil-curl-cream-250ml", name: "Avocado Oil Curl Cream", size: "250ml", line: "Avocado Oil Curl Cream", collection: "curl-care", pack: "Jar", price: 14.99,
    short: "A creamy leave-in enriched with avocado oil that softens, moisturises and defines curly or wavy hair.",
    benefits: ["Enriched with avocado oil", "Softens and moisturises", "Defines curls and waves", "For all curl types"],
    how: CURL_HOW, suitable: "Dry or thirsty curls and waves.", faqs: CURL_FAQ,
    guides: ["how-to-define-curls", "why-is-my-curly-hair-frizzy"], hasImage: true,
  },
  {
    key: "avocado-oil-curl-cream-pump-200ml", name: "Avocado Oil Curl Cream Pump", size: "200ml", line: "Avocado Oil Curl Cream", collection: "curl-care", pack: "Pump bottle", price: 12.99,
    short: "Avocado oil curl cream in a pump bottle that softens, moisturises and defines curls.",
    benefits: ["Enriched with avocado oil", "Softens and moisturises", "Defines curls and waves", "Easy pump application"],
    how: CURL_HOW, suitable: "Dry or thirsty curls and waves.", faqs: CURL_FAQ,
    guides: ["how-to-define-curls", "why-is-my-curly-hair-frizzy"], hasImage: true,
  },
  {
    key: "avocado-oil-curl-cream-pump-400ml", name: "Avocado Oil Curl Cream Pump", size: "400ml", line: "Avocado Oil Curl Cream", collection: "curl-care", pack: "Pump bottle", price: 19.99,
    short: "The same avocado oil curl cream in a larger 400ml pump bottle, made for regular use at a lower price per 100ml.",
    benefits: ["Enriched with avocado oil", "Softens and moisturises", "Defines curls and waves", "Larger 400ml pump"],
    how: CURL_HOW, suitable: "Dry or thirsty curls and waves.", faqs: CURL_FAQ,
    guides: ["how-to-define-curls", "why-is-my-curly-hair-frizzy"], hasImage: true,
  },
  {
    key: "curl-therapy-keratin-200ml", name: "Curl Therapy Keratin", size: "200ml", line: "Curl Therapy", collection: "curl-care", pack: "Pump bottle", price: 12.99,
    short: "A keratin-enriched curl treatment that hydrates, repairs and defines tired, frizz-prone curls.",
    benefits: ["Hydrates", "Repairs", "Defines curls", "Lightweight formula"],
    how: [
      "Start with clean, damp hair.",
      "Smooth a small amount through your curls from mid-lengths to ends.",
      "Leave in and style as normal, or scrunch and air dry.",
      "Use it as often as your curls need it.",
    ],
    suitable: "Curls that feel dry, tired or frizz-prone.", faqs: [
      { q: "Keratin or protein: which should I choose?", a: "Both are curl treatments with the same hydrate, repair and define promise. Choose the one that suits your hair best and read our guide to protein and moisture to compare." },
      { q: "Is it a rinse-out or a leave-in?", a: "It is a lightweight leave-in treatment. Apply a small amount to damp hair and style as normal." },
    ],
    guides: ["why-is-my-curly-hair-frizzy", "how-to-define-curls"], hasImage: true,
  },
  {
    key: "curl-therapy-protein-200ml", name: "Curl Therapy Protein", size: "200ml", line: "Curl Therapy", collection: "curl-care", pack: "Pump bottle", price: 12.99,
    short: "A protein-enriched curl treatment that hydrates, repairs and defines tired, frizz-prone curls.",
    benefits: ["Hydrates", "Repairs", "Defines curls", "Lightweight formula"],
    how: [
      "Start with clean, damp hair.",
      "Smooth a small amount through your curls from mid-lengths to ends.",
      "Leave in and style as normal, or scrunch and air dry.",
      "Use it as often as your curls need it.",
    ],
    suitable: "Curls that feel dry, tired or frizz-prone.", faqs: [
      { q: "Keratin or protein: which should I choose?", a: "Both are curl treatments with the same hydrate, repair and define promise. Choose the one that suits your hair best and read our guide to protein and moisture to compare." },
      { q: "Is it a rinse-out or a leave-in?", a: "It is a lightweight leave-in treatment. Apply a small amount to damp hair and style as normal." },
    ],
    guides: ["why-is-my-curly-hair-frizzy", "how-to-define-curls"], hasImage: true,
  },
  ...(
    [
      { key: "hair-styling-powder-gum-01", shade: "GUM 01", hold: "Strong hold", level: 5 as const, short: "A lightweight styling powder for strong hold, volume and texture with a matte finish." },
      { key: "hair-styling-powder-berry-02", shade: "BERRY 02", hold: "Flexible hold", level: 3 as const, short: "A lightweight styling powder for flexible hold, volume and texture with a matte finish." },
      { key: "hair-styling-powder-melon-03", shade: "MELON 03", hold: "Natural hold", level: 2 as const, short: "A lightweight styling powder for a natural hold, volume and texture with a matte finish." },
    ] satisfies { key: string; shade: string; hold: string; level: 1 | 2 | 3 | 4 | 5; short: string }[]
  ).map<Product>((s) => ({
    key: s.key, name: `Hair Styling Powder ${s.shade}`, size: "20g", line: "Hair Styling Powder", collection: "styling-powder", pack: "Shaker", price: 9.99,
    short: s.short,
    benefits: [s.hold, "Instant volume and texture", "Matte finish", "Lightweight 20g shaker"],
    how: [
      "Start with dry hair.",
      "Shake a small amount onto your fingertips or at the roots.",
      "Work it through and style as normal.",
      "Build up gradually until you reach the hold you want.",
    ],
    suitable: "Fine, flat or low-volume hair, and anyone who wants a matte, textured finish.",
    faqs: [
      { q: "Does styling powder wash out?", a: "Yes. Wash it out with your normal shampoo." },
      { q: "Which shade has the strongest hold?", a: "GUM 01 is the strong-hold shade, BERRY 02 is flexible and MELON 03 is a natural hold. All three have a matte finish." },
    ],
    guides: ["how-to-use-hair-styling-powder", "how-to-define-curls"], hasImage: true, hold: { label: s.hold, level: s.level },
  })),
];

export const COLLECTIONS: Record<string, { title: string; h1: string; description: string; intro: string; guides: string[] }> = {
  "curl-care": {
    title: "Curl Care: Curl Creams and Curl Therapy | Magic Cosmetics",
    h1: "Curl care",
    description: "Leave-in curl creams and keratin or protein curl treatments from Magic Cosmetics. Soften, moisturise and define curls. UK delivery.",
    intro: "Leave-in curl creams and curl treatments that soften, moisturise and define, made for every curl type. Pick a lightweight Curl Cream for every day, Avocado Oil Curl Cream for thirstier curls, or a Curl Therapy treatment for tired, frizz-prone hair.",
    guides: ["how-to-define-curls", "why-is-my-curly-hair-frizzy"],
  },
  "styling-powder": {
    title: "Hair Styling Powder: Matte Volume Powder 20g | Magic Cosmetics",
    h1: "Hair styling powder",
    description: "Lightweight matte hair styling powder in GUM 01, BERRY 02 and MELON 03. Instant volume, texture and hold. 20g. UK delivery.",
    intro: "A lightweight styling powder for instant volume, texture and a matte finish. Choose strong hold with GUM 01, flexible hold with BERRY 02 or a natural hold with MELON 03.",
    guides: ["how-to-use-hair-styling-powder"],
  },
};

export function productsIn(collection: string) {
  return PRODUCTS.filter((p) => p.collection === collection);
}
/** The short "how to choose" lines under each collection, written from the products' own descriptions. */
export const COLLECTION_CHOICES: Record<string, string[]> = {
  "curl-care": [
    "Curl Cream: the lightweight everyday leave-in for all curl types.",
    "Avocado Oil Curl Cream: creamier, for thirstier curls and waves.",
    "Curl Therapy Keratin or Protein: a treatment for tired, frizz-prone curls.",
  ],
  "styling-powder": [
    "GUM 01: strong hold, volume and texture.",
    "BERRY 02: flexible hold you can restyle through the day.",
    "MELON 03: a natural hold for a lighter look.",
  ],
};
/** Heading above the other products of the same collection on a product page. */
export const MORE_FROM: Record<string, string> = { "curl-care": "More from curl care", "styling-powder": "More from hair styling powder" };
/** The part of a product page title after the name. */
export const PRODUCT_SUFFIX: Record<Product["line"], string> = {
  "Curl Cream": "Leave-in Curl Cream",
  "Avocado Oil Curl Cream": "Leave-in Curl Cream",
  "Curl Therapy": "Curl Treatment",
  "Hair Styling Powder": "Matte Volume Powder",
};
/** Questions and answers in a language: the English text is the key (see i18n.tsx), so English comes back unchanged. */
export const faqsIn = (faqs: Faq[], t: T): Faq[] => faqs.map((f) => ({ q: t(f.q), a: t(f.a) }));
export const productByKey = (key: string) => PRODUCTS.find((p) => p.key === key);
export const money = (n: number) => `£${n.toFixed(2)}`;
export const shopUrl = (p: Product) => {
  const handle = STORE_PRODUCTS[p.key];
  return handle ? `${SHOP_URL}/products/${handle}` : SHOP_URL;
};
export const shopCollectionUrl = (handle: string) => `${SHOP_URL}/collections/${STORE_COLLECTIONS[handle] ?? "all"}`;
/** Our own product key for a handle of the old store address (null when this site has no page for that product): used to send old product links to the new page. */
export const productKeyForStoreHandle = (handle: string): string | null => Object.keys(STORE_PRODUCTS).find((key) => STORE_PRODUCTS[key] === handle) ?? null;
/** Our own collection key for a collection handle of the old store address (null when this site has no page for it). */
export const collectionKeyForStoreHandle = (handle: string): string | null => Object.keys(STORE_COLLECTIONS).find((key) => STORE_COLLECTIONS[key] === handle) ?? null;
/** Name and size, in a language. The size goes through the dictionary too, because Turkish writes "200 ml" with a space. */
export const productTitle = (p: Product, t?: T) => `${t ? t(p.name) : p.name} ${t ? t(p.size) : p.size}`;
/** The product in the store of a language: the English store's own handle, or the Turkish store's page for it once its handle is known (null before that). */
export const storeUrlFor = (p: Product, locale: Locale): string | null => {
  if (locale !== "tr") return shopUrl(p);
  const handle = TR_STORE_PRODUCTS[p.key];
  return TR_SHOP_URL && handle ? `${TR_SHOP_URL}/products/${handle}` : null;
};
/** A collection in the store of a language: the English store's, or the Turkish store's once TR_SHOP_URL is set (null before that). A collection with no handle of its own goes to the whole catalogue. */
export const storeCollectionUrlFor = (handle: string, locale: Locale): string | null => {
  if (locale !== "tr") return shopCollectionUrl(handle);
  return TR_SHOP_URL ? `${TR_SHOP_URL}/collections/${TR_STORE_COLLECTIONS[handle] ?? "all"}` : null;
};
/** The lowest curl care price, shown as "from" wherever the site talks about price. */
export const FROM_PRICE = money(Math.min(...productsIn("curl-care").map((p) => p.price)));

export const FINDER = [
  { key: "frizz", word: "Frizz", line: "Dry, rough or puffy curls that will not settle.", products: ["curl-cream-pump-200ml", "avocado-oil-curl-cream-pump-200ml"], guide: "why-is-my-curly-hair-frizzy", guideLabel: "Why is my curly hair frizzy?" },
  { key: "definition", word: "No definition", line: "Curls that fall flat or clump into a shapeless puff.", products: ["curl-cream-pump-400ml", "curl-cream-200ml"], guide: "how-to-define-curls", guideLabel: "How to define curls" },
  { key: "dry", word: "Dry or tired", line: "Curls that feel thirsty, rough or worn out.", products: ["curl-therapy-keratin-200ml", "curl-therapy-protein-200ml"], guide: "why-is-my-curly-hair-frizzy", guideLabel: "Dryness and frizz fixes" },
  { key: "flat", word: "Flat and limp", line: "Fine hair with no lift at the roots.", products: ["hair-styling-powder-gum-01", "hair-styling-powder-melon-03"], guide: "how-to-use-hair-styling-powder", guideLabel: "How to use styling powder" },
  { key: "hold", word: "Will not hold", line: "A style that drops after an hour.", products: ["hair-styling-powder-gum-01", "hair-styling-powder-berry-02"], guide: "how-to-use-hair-styling-powder", guideLabel: "Which powder to pick" },
];

/** The kinetic words under the film: the products' own claims. */
export const MARQUEE = ["Softens", "Moisturises", "Defines", "Hydrates", "Repairs", "Instant volume", "Matte finish"];

export const ROUTINE = [
  { t: "Wash gently, condition well", d: "Detangle with your fingers or a wide-tooth comb while the conditioner is still in." },
  { t: "Apply to soaking wet hair", d: "Work curl cream through each section, then scrunch upwards so curls clump together." },
  { t: "Leave it alone to dry", d: "Air dry or diffuse on a low heat. Touching curls while they dry is what causes frizz." },
];

export const HOME_FAQS: Faq[] = [
  { q: "What is Magic Cosmetics?", a: "Magic Cosmetics is a UK curl care and hair styling brand. It sells leave-in curl creams, curl treatments and hair styling powders direct to customers, with delivery across the UK." },
  { q: "Which curl cream should I choose?", a: "Curl Cream is the lightweight everyday leave-in. Avocado Oil Curl Cream is creamier and suits thirstier curls. Curl Therapy Keratin and Protein are treatments for tired, frizz-prone curls." },
  { q: "Do I need a styling tool to get defined curls?", a: "No. A leave-in curl cream applied to wet hair does the defining. Scrunch upwards and let your curls dry without touching them. A diffuser on a low heat is optional." },
  { q: "How much do your curl creams cost?", a: `Our leave-in curl creams start at ${FROM_PRICE} for 200ml. The 400ml pump bottles are ${money(productByKey("curl-cream-pump-400ml")?.price ?? 19.99)}, which works out cheaper per 100ml. Current prices are always shown at checkout.` },
  { q: "How do I use hair styling powder?", a: "Apply it to dry hair, shake a small amount onto your fingertips or at the roots, work it through and style as normal. Build up gradually for more hold." },
  { q: "What is the difference between GUM 01, BERRY 02 and MELON 03?", a: "All three are matte 20g styling powders. GUM 01 gives strong hold, BERRY 02 gives flexible hold and MELON 03 gives a natural hold." },
  { q: "Do you deliver across the UK?", a: `Yes. We deliver within the UK, with free standard delivery on orders over £${FREE_DELIVERY_OVER}. Delivery options and times are shown at checkout.` },
  { q: "Where do I check out?", a: `Shop now takes you to our secure Shopify checkout at ${SHOP_HOST}, where you see current prices, stock and delivery options before you pay.` },
];

/** The questions on the home page and in its FAQPage data. The Turkish list has its own answers: no pound prices and no UK delivery. */
export const homeFaqs = (locale: Locale): Faq[] => (locale === "tr" ? HOME_FAQS_TR(Boolean(TR_SHOP_URL)) : HOME_FAQS);
