import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { ScrollScrub } from "@/components/scroll-scrub/scroll-scrub";
import { fetchLatestPosts } from "@/lib/api/blog.functions";
import { buildScenes, scrollScrubTheme } from "@/scroll-scrub-scenes";
import { FROM_PRICE, homeFaqs, productsIn } from "@/site/data";
import { currentLocale } from "@/site/current-locale";
import { makeT, useLocale, useT } from "@/site/i18n";
import { Faq, Finder, Journal, Marquee, Powder, Range, Routine, Value } from "@/site/sections";
import { faqLd, itemListLd, orgLd, pageHead, siteLd } from "@/site/seo";
import { Shell } from "@/site/shell";

export const Route = createFileRoute("/")({
  // The newest blog posts for the journal row. If the blog has no posts yet, or its database cannot be read, this is simply an empty list.
  loader: () => fetchLatestPosts({ data: { limit: 3 } }),
  head: () => {
    const locale = currentLocale();
    const t = makeT(locale);
    const base = pageHead({
      locale,
      title: t("Curl Cream & Hair Styling Powder UK | Magic Cosmetics"),
      description: t("Leave-in curl cream from {price}, curl therapy and matte hair styling powder from Magic Cosmetics, a UK curl care brand. Sold direct with UK delivery.", { price: FROM_PRICE }),
      path: "/",
      ld: [orgLd(locale), siteLd(locale), faqLd(homeFaqs(locale)), itemListLd(t("Curl care"), productsIn("curl-care"), locale), itemListLd(t("Hair styling powder"), productsIn("styling-powder"), locale)],
    });
    return {
      ...base,
      links: [
        ...base.links,
        { rel: "preload", as: "image", href: "/assets/world/scene-01-poster.webp", media: "(min-width: 861px)", fetchPriority: "high" as const },
        { rel: "preload", as: "image", href: "/assets/world/scene-01-mobile-poster.webp", media: "(max-width: 860px)", fetchPriority: "high" as const },
      ],
    };
  },
  component: Home,
});

function Home() {
  const posts = Route.useLoaderData();
  const locale = useLocale();
  const t = useT();
  // The scenes are rebuilt only when the language changes: the film restarts whenever it gets new ones.
  const scenes = useMemo(() => buildScenes(locale), [locale]);
  const tr = locale === "tr";
  return (
    <Shell>
      <ScrollScrub scenes={scenes} theme={scrollScrubTheme} chaptersLabel={t("Scroll chapters")} />
      <Marquee />
      <Finder />
      <Powder />
      <Range />
      {/* The price section and the blog row are English only until the Turkish store has prices and the blog has Turkish posts. */}
      {tr ? null : <Value />}
      <Routine />
      <Journal posts={tr ? [] : posts} />
      <Faq />
    </Shell>
  );
}
