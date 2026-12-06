import { Link, createFileRoute } from "@tanstack/react-router";

import { currentLocale } from "@/site/current-locale";
import { makeT, tRich, useT } from "@/site/i18n";
import { GuideCards } from "@/site/sections";
import { breadcrumbLd, orgLd, pageHead } from "@/site/seo";
import { Crumbs, Shell } from "@/site/shell";

export const Route = createFileRoute("/guides/")({
  head: () => {
    const locale = currentLocale();
    const t = makeT(locale);
    return pageHead({
      title: t("Curl and Hair Styling Guides | Magic Cosmetics"),
      description: t("Straight answers on defining curls, beating frizz and using hair styling powder, from Magic Cosmetics."),
      path: "/guides",
      locale,
      ld: [
        orgLd(locale),
        breadcrumbLd(
          [
            { name: t("Home"), path: "/" },
            { name: t("Guides"), path: "/guides" },
          ],
          locale,
        ),
      ],
    });
  },
  component: GuidesIndex,
});

function GuidesIndex() {
  const t = useT();
  return (
    <Shell>
      <section className="page">
        <div className="wrap">
          <Crumbs
            items={[
              { name: t("Home"), href: "/" },
              { name: t("Guides"), href: "/guides" },
            ]}
          />
          <h1>{t("Guides")}</h1>
          <p className="lede page__intro">{t("Straight answers on curls and style: how to define curls, why curls go frizzy and how to use styling powder.")}</p>
          <GuideCards headingLevel={2} />
          <p className="lede" style={{ marginTop: "2.5rem" }}>
            {tRich(t, "Want more? {link}", {
              link: (
                <Link to="/blog" className="read-link">
                  {t("Read the blog")}
                </Link>
              ),
            })}
          </p>
        </div>
      </section>
    </Shell>
  );
}
