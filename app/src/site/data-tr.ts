import type { Faq } from "./data";

/**
 * Home page questions for the Turkish site. They are written for Turkey on purpose, not translated one to one:
 * no pound prices, no UK delivery, no UK checkout. Once the Turkish store opens (TR_SHOP_URL), the last answer changes.
 */
export const HOME_FAQS_TR = (shopReady: boolean): Faq[] => [
  { q: "Magic Cosmetics nedir?", a: "Magic Cosmetics; durulanmayan bukle kremleri, bukle terapi bakımları ve saç şekillendirici pudralar sunan bir bukle bakımı ve saç şekillendirme markasıdır." },
  { q: "Hangi bukle kremini seçmeliyim?", a: "Bukle Kremi, her gün kullanabileceğin hafif ve durulanmayan seçenektir. Avokado Yağlı Bukle Kremi daha kremsidir ve susamış buklelere iyi gelir. Bukle Terapi Keratin ve Protein ise yorgun, kabarmaya yatkın bukleler için bakım ürünleridir." },
  { q: "Belirgin bukleler için saç şekillendirme aletine ihtiyacım var mı?", a: "Hayır. Islak saça sürülen durulanmayan bir bukle kremi belirginleştirme işini yapar. Yukarı doğru sık ve bukleler kuruyana kadar dokunma. Düşük ısıda diffuser kullanmak isteğe bağlıdır." },
  { q: "Saç şekillendirici pudra nasıl kullanılır?", a: "Kuru saça uygula: parmak uçlarına ya da diplere az miktarda serp, saça yedir ve her zamanki gibi şekillendir. Daha fazla tutuş için katman katman artır." },
  { q: "GUM 01, BERRY 02 ve MELON 03 arasındaki fark nedir?", a: "Üçü de mat, 20 g'lık şekillendirici pudradır. GUM 01 güçlü, BERRY 02 esnek, MELON 03 doğal tutuş sağlar." },
  {
    q: "Nereden satın alabilirim?",
    a: shopReady
      ? "Şimdi al düğmesi seni Türkiye mağazamıza götürür. Güncel fiyatı, stoğu ve teslimat seçeneklerini ödemeden önce orada görürsün."
      : "Türkiye mağazamız çok yakında açılıyor. Açıldığında bu sayfadaki Şimdi al düğmesi seni doğrudan mağazaya götürecek.",
  },
];

export type InfoPage = { title: string; description: string; h1: string; lede: string; body: { h: string; p: string[] }[] };

/**
 * The company pages of the Turkish site. They are written for Turkey: no UK address, no UK delivery, no pound prices.
 * Two states, because the store opens (TR_SHOP_URL set) without the pages being rewritten: before it, they say it is coming soon.
 * Legal pages (distance sales contract, KVKK notice, returns) follow when the company details and policies are confirmed.
 */
export const pagesTr = (email: string, shopReady: boolean): Record<string, InfoPage> => ({
  about: {
    title: "Magic Cosmetics Hakkında | Bukle Bakımı ve Saç Şekillendirme Markası",
    description: "Magic Cosmetics; durulanmayan bukle kremleri, bukle terapi bakımları ve mat şekillendirici pudralar sunan bir bukle bakımı ve saç şekillendirme markasıdır.",
    h1: "Magic Cosmetics Hakkında",
    lede: "Magic Cosmetics bir bukle bakımı ve saç şekillendirme markasıdır. Serimiz; durulanmayan bukle kremleri, bukle terapi bakımları ve saç şekillendirici pudralardan oluşur.",
    body: [
      {
        h: "Seri",
        p: [
          "Bukle bakımımız, bukleleri yumuşatan, nemlendiren ve belirginleştiren durulanmayan kremler ve bakımlar etrafında şekillenir. Saç şekillendirici pudralarımız anında hacim, doku ve mat bir bitiş katar.",
          shopReady
            ? "Şimdi al düğmesi seni doğrudan Türkiye mağazamıza götürür. Güncel fiyatı, stoğu ve teslimat seçeneklerini ödemeden önce orada görürsün."
            : "Türkiye mağazamız çok yakında açılıyor. Açıldığında Şimdi al düğmesi seni doğrudan mağazaya götürecek.",
        ],
      },
      {
        h: "Makul fiyat",
        p: [
          shopReady
            ? "Yumuşak, belirgin bukleler premium bir fiyat etiketiyle gelmek zorunda değil. Güncel fiyatlar mağazada, ödemeden önce gösterilir."
            : "Yumuşak, belirgin bukleler premium bir fiyat etiketiyle gelmek zorunda değil. Fiyatlar, mağaza açıldığında ürün sayfalarında ve ödeme adımında gösterilecek.",
        ],
      },
      { h: "Bize ulaş", p: [`E-posta: ${email}`] },
    ],
  },
  delivery: {
    title: "Teslimat | Magic Cosmetics",
    description: shopReady
      ? "Magic Cosmetics Türkiye mağazasında teslimat seçenekleri, süreleri ve ücretleri ödemeden önce gösterilir."
      : "Magic Cosmetics Türkiye mağazası çok yakında açılıyor. Teslimat seçenekleri, süreleri ve ücretleri mağaza açıldığında paylaşılacak.",
    h1: "Teslimat",
    lede: shopReady ? "Teslimat bilgilerini ödemeden önce mağazada görürsün." : "Türkiye mağazamız çok yakında açılıyor.",
    body: [
      {
        h: "Teslimat",
        p: [
          shopReady
            ? "Teslimat seçenekleri, süreleri ve ücretleri ödemeden önce mağazada gösterilir."
            : "Teslimat seçenekleri, süreleri ve ücretleri mağaza açıldığında, ödemeden önce gösterilecek.",
        ],
      },
      { h: "Sorular", p: [shopReady ? `Siparişinle ilgili sorular için sipariş numaranla birlikte ${email} adresine yaz, yardımcı olalım.` : `Sorularını ${email} adresine yazabilirsin, yardımcı olalım.`] },
    ],
  },
  contact: {
    title: "Magic Cosmetics İletişim",
    description: "Magic Cosmetics'e e-postayla ulaş. Ürünler ve mağaza hakkında sorularını sor.",
    h1: "Bize ulaş",
    lede: shopReady ? "Ürünler ya da siparişin hakkında soruların mı var? Bize e-posta gönder, yanıtlayalım." : "Ürünler hakkında soruların mı var? Bize e-posta gönder, yanıtlayalım.",
    body: [{ h: "E-posta", p: [email] }],
  },
});
