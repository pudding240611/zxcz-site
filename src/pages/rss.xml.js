import rss from "@astrojs/rss";
import { SITE } from "@consts";
import { getLocalizedCollection, localizedPath } from "@i18n/index";

export async function GET(context) {
  const blog = await getLocalizedCollection("blog", "en");
  const projects = await getLocalizedCollection("projects", "en");

  const items = [...blog, ...projects].sort(
    (a, b) => new Date(b.data.date).valueOf() - new Date(a.data.date).valueOf(),
  );

  return rss({
    title: SITE.TITLE,
    description: SITE.DESCRIPTION,
    site: context.site,
    items: items.map((item) => ({
      title: item.data.title,
      description: item.data.description,
      pubDate: item.data.date,
      link: `${localizedPath("en", `/${item.collection}/${item.slug}`)}/`,
    })),
  });
}
