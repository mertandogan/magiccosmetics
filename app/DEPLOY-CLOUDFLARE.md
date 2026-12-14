# Cloudflare'e deploy

Site Cloudflare Workers (SSR) ve D1 üzerinde çalışır. Deploy elle tetiklenir, otomatik deploy yoktur.

- Ayar: `app/wrangler.deploy.jsonc` (Worker adı `magiccosmetics`, D1 `magiccosmetics`, statik dosyalar). `app/wrangler.jsonc` yer tutucudur ve Higgsfield barındırması içindir, değiştirilmez.
- Hat: `.github/workflows/deploy-cloudflare.yml` ("Deploy to Cloudflare").
- Sıra: test, build, wrangler dry-run, D1 migration, deploy, `BLOG_INGEST_TOKEN` eşitleme, smoke test.

## Bir kerelik kurulum

1. **workers.dev alt alanı** (Cloudflare hesabı sahibi). Hesapta alt alan yoksa ilk deploy "register a workers.dev subdomain" hatasıyla durur. Cloudflare panelinde Workers & Pages bölümünden bir alt alan seçilir (hesap başına bir kez). Özel alan adı bağlanana kadar site `https://magiccosmetics.<alt-alan>.workers.dev` adresinde açılır.
2. **API token.** Cloudflare > My Profile > API Tokens: "Edit Cloudflare Workers" şablonu ve Account > D1 > Edit izni, yalnızca bu hesapla sınırlı.
3. **GitHub secret'ları.** Repo > Settings > Secrets and variables > Actions > New repository secret:
   - `CLOUDFLARE_API_TOKEN`: yukarıdaki token.
   - `CLOUDFLARE_ACCOUNT_ID`: Cloudflare hesap kimliği.
   - `BLOG_INGEST_TOKEN` (isteğe bağlı): en az 24 karakter, rastgele, parola yöneticisinden. Yoksa blog yayın API'si 503 verir ve kapalı kalır (bkz. `BLOG-API.md`).

   Bu değerleri sohbete, issue'ya ya da koda yazmayın.

## Deploy

1. GitHub > Actions > Deploy to Cloudflare > Run workflow. İlk seferde varsayılanları bırak: `dry_run` açık, test ve build çalışır, wrangler paketi derler, Cloudflare'e hiçbir şey gitmez ve secret gerekmez.
2. Gerçek deploy: `dry_run` kutusunu kapat ve "Use workflow from" olarak varsayılan dalı (`claude/site-overlay`) seç. Gerçek deploy başka daldan çalışmaz.
3. Bitince iş özeti workers.dev adresini verir. Smoke test adresin 200 verdiğini ve `X-Robots-Tag: noindex` gönderdiğini denetler (önizleme adresi indekslenmemeli).

`migrate` kutusu açık kalırsa D1 migration'ları uygulanır (`app/migrations`, yalnızca tablo ekler, veri silmez). Yeni D1 boş başlar: Higgsfield tarafındaki D1'de blog yazısı varsa buraya taşınmaz.

## İlk deploy sonrası kontrol

- Ana sayfa, `/blog` ve bir ürün sayfası açılıyor.
- `/api/blog/posts` token'sız 401 veriyor.
- Yanıtlarda `X-Robots-Tag: noindex, nofollow` var ve `/robots.txt` her şeyi engelliyor. Yalnızca `magiccosmetics.co.uk` ve `magiccosmetics.com.tr` alan adları indekslenebilir sayılır (`isProductionHost`).

## Lansman günü

Yayın sırası: önce `magiccosmetics.com.tr` (TR), sonra `magiccosmetics.co.uk` (UK). İki alan adı da aynı Worker'a bağlanır; dil, alan adından gelir.

### 1. magiccosmetics.com.tr (ilk)

Bu PR (`TR_DOMAIN_LIVE = true`, `TR_SHOP_URL = null`, `.com.tr` `routes`) yalnızca `.com.tr` bölgesi "active" olunca birleştirilir: aksi halde sonraki her gerçek deploy `routes` adımında hata verir.

Önkoşul: `magiccosmetics.com.tr` Cloudflare'de "active" (Türkticaret'te nameserver'lar Cloudflare'in verdiği ikisi). 8 Aralık'taki canlı DNS: `A @` 31.186.11.254, `CNAME www` apex'e, `CNAME shop` `shops.myshopify.com`; MX, TXT, AAAA, CAA ve DNSSEC (DS) yok; e-posta alt alanı yok. Cloudflare'de `shop` kaydı "yalnızca DNS" (gri bulut) kalır.

1. Cloudflare DNS: `A @` ve `CNAME www` kayıtlarını sil (`shop` kalır).
2. Bu PR'ı birleştir, Actions > Deploy to Cloudflare, `dry_run` kapalı.
3. Doğrulama: `https://magiccosmetics.com.tr/` 200, `lang="tr-TR"`, `X-Robots-Tag` yok, `X-Frame-Options: DENY`, kanonik `https://magiccosmetics.com.tr/`; `www` apex'e tek adımda 301; `/robots.txt` indekse izin veriyor ve TR sitemap'ini gösteriyor; "Şimdi al" yerine "çok yakında" ve `/pages/contact`.
4. TR mağaza açıldığı gün (şifre sayfası kalktığında): `TR_SHOP_URL` mağaza adresine geri verilir, `TR_STORE_PRODUCTS` ve `TR_STORE_COLLECTIONS` mağazadaki tutamaklarla doldurulur, ölçüm ve CSP `form-action` kontrol edilir. Bu adımı `claude/tr-shop-links` PR'ı yapar (tutamaklar 14 Aralık 2026'da mağazadan doğrulandı); yalnızca şifre sayfası kalktıktan sonra birleştirilir, aksi halde TR sitesi açık olmayan bir mağazaya "Şimdi al" der. `form-action` değişmez: TR sitesinde mağazaya giden bir form yok (bülten formu yalnızca İngilizce sitede), düğmeler düz bağlantı.

`TR_DOMAIN_LIVE` açıkken dil düğmesi ve `hreflang` İngilizce tarafı `magiccosmetics.co.uk` adresine gösterir. UK alan adı henüz Shopify mağazasıyken bu bağlantılar mağazada karşılığı olmayan yollar için 404 verir; UK lansmanı bu pencereyi kapatır.

### 2. magiccosmetics.co.uk (sonra)

Geçiş sırası: mağaza hazır, `CHECKOUT_LIVE = true`, sonra alan adı siteye. Önkoşul: `.co.uk` bölgesi Cloudflare'de "active" (nameserver'lar değişti), kayıtlar 123-reg listesiyle karşılaştırıldı, `shop.magiccosmetics.co.uk` Shopify'da bağlı ve birincil.

1. Çakışan DNS kayıtlarını sil: özel alan adı, aynı adda CNAME veya A kaydı olan bir ana bilgisayara bağlanamaz (apex A, `www` CNAME). `shop.*` ve posta kayıtlarına dokunma.
2. `app/wrangler.deploy.jsonc` içindeki `routes` bloğuna `.co.uk` iki satırını ekle (yorumunu kaldır), `CHECKOUT_LIVE = true` yap, PR ile birleştir, deploy'u çalıştır. Token'da bölge izinleri (Zone DNS Edit, Workers Routes Edit) yoksa wrangler yetki hatası verir; token'a eklenip yeniden çalıştırılır.
3. Güvenlik başlığı: Higgsfield barındırması `frame-ancestors` başlığını kendisi koyuyordu, Cloudflare'de bunu kimse koymaz. Bu yüzden Worker üretim alan adlarında (`isProductionHost`) `frame-ancestors 'none'` ve `X-Frame-Options: DENY` gönderir; önizleme adreslerinde (Higgsfield, workers.dev) göndermez (`src/lib/security-headers.server.ts`, `tests/security-headers.test.ts`).
4. Eski Shopify adresleri (`src/lib/legacy-redirects.server.ts`, `tests/legacy-redirects.test.ts`): `www` ana makinesi her zaman alan adının kendisine 301 gider. `CHECKOUT_LIVE = true` olunca `magiccosmetics.co.uk` üzerindeki eski adresler 301 alır: sitede karşılığı olan ürün, koleksiyon ve sayfalar sitenin kendi adresine (`/products/<anahtar>`, `/collections/curl-care`, `/pages/about`), mağazaya ait her şey (`/cart`, `/account`, `/policies/*`, karşılığı olmayan ürün ve koleksiyonlar) `shop.magiccosmetics.co.uk` altındaki aynı yola gider. Yeni bir ürün sayfası eklenirse `STORE_PRODUCTS` eşlemesi (`src/site/data.ts`) güncellenir.

## Geri alma

Cloudflare > Workers & Pages > magiccosmetics > Deployments sayfasından önceki sürüme dönülür. D1 migration'ları yalnızca ekleme yaptığı için geri alınmaz.

## Plan notu

Workers Free'de HTTP isteği başına 10 ms CPU sınırı vardır; Paid'de varsayılan 30 sn. SSR sayfaları için Paid önerilir. Paket boyutu sorun değil: SSR paketi yaklaşık 2,3 MB, gzip yaklaşık 466 KiB (yerel `wrangler deploy --dry-run` ölçümü).

## Yerelde deneme

`bun run build`, sonra wrangler'ı `app/` dışında bir dizine kur: `mkdir /tmp/wr && cd /tmp/wr && npm init -y && npm install wrangler@4.171.1`. `npx wrangler` `app/` içinde EOVERRIDE hatası verir (`package.json` içindeki Bun `overrides` alanı); workflow da bu yüzden wrangler'ı ayrı bir dizine kurar. Sonra `app/` içinde `/tmp/wr/node_modules/.bin/wrangler d1 migrations apply DB --local -c wrangler.deploy.jsonc` ve `/tmp/wr/node_modules/.bin/wrangler dev --local -c wrangler.deploy.jsonc --var BLOG_INGEST_TOKEN:<en-az-24-karakterlik-deneme-değeri>`. `bun run dev` çalışmaz: SSR paketi `cloudflare:workers` içe aktarır ve yalnızca workerd'de çalışır.
