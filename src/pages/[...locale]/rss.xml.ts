import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import {
  getLocalizedCollection,
  HTML_LANG,
  localeStaticPaths,
  localizedPath,
  t,
} from "@i18n/index";
import { canonicalURL } from "@lib/metadata";

export const getStaticPaths = localeStaticPaths;

export const GET: APIRoute<
  ReturnType<typeof localeStaticPaths>[number]["props"]
> = async ({ site, props: { locale } }) => {
  const [posts, projects] = await Promise.all([
    getLocalizedCollection("blog", locale),
    getLocalizedCollection("projects", locale),
  ]);
  const items = [...posts, ...projects]
    .filter(({ isFallback }) => !isFallback)
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
  const copy = t(locale);
  const feedURL = canonicalURL(localizedPath(locale, "/rss.xml"), site);

  return rss({
    title: `zxcz · ${copy.rss}`,
    description: copy.siteDescription,
    site: canonicalURL(localizedPath(locale, "/"), site),
    stylesheet: "/rss-style.xml",
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
      dc: "http://purl.org/dc/elements/1.1/",
    },
    customData: `<language>${HTML_LANG[locale]}</language><atom:link href="${feedURL}" rel="self" type="application/rss+xml" />`,
    items: items.map(({ collection, slug, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.date,
      customData: `<dc:date>${data.date.toISOString().slice(0, 10)}</dc:date>`,
      link: canonicalURL(
        localizedPath(locale, `/${collection}/${slug}/`),
        site,
      ),
      categories: data.tags,
    })),
  });
};
