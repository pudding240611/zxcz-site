import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import {
  getEntryLocale,
  getLocalizedCollection,
  LOCALE_LABELS,
  LOCALES,
  localizedPath,
  t,
} from "@i18n/index";
import { canonicalURL } from "@lib/metadata";

function link(label: string, url: string, description?: string) {
  const title = label.replace(/[\\\[\]]/g, "\\$&");
  const href = url.replace(/[\s()<>]/g, encodeURIComponent);
  return `[${title}](${href})${description ? `: ${description.replace(/\s+/g, " ").trim()}` : ""}`;
}

export const GET: APIRoute = async ({ site }) => {
  const [about, projectsByLocale, postsByLocale] = await Promise.all([
    getCollection("about"),
    Promise.all(
      LOCALES.map((locale) => getLocalizedCollection("projects", locale)),
    ),
    Promise.all(
      LOCALES.map((locale) => getLocalizedCollection("blog", locale)),
    ),
  ]);

  const projects = projectsByLocale
    .flat()
    .filter(({ isFallback }) => !isFallback)
    .sort((a, b) => {
      const feat = Number(Boolean(b.data.featured)) - Number(Boolean(a.data.featured));
      if (feat !== 0) return feat;
      const dateDiff = b.data.date.valueOf() - a.data.date.valueOf();
      if (dateDiff !== 0) return dateDiff;
      return a.entryLocale.localeCompare(b.entryLocale);
    });
  const posts = postsByLocale
    .flat()
    .filter(({ isFallback }) => !isFallback)
    .sort((a, b) => {
      const dateDiff = b.data.date.valueOf() - a.data.date.valueOf();
      if (dateDiff !== 0) return dateDiff;
      return a.entryLocale.localeCompare(b.entryLocale);
    });

  const formatSection = (heading: string, items: string[]) =>
    `${heading}\n\n${items.join("\n")}`;

  const sections = [
    "# zxcz",
    `> ${t("en").siteDescription}`,
    t("zh").siteDescription,
    formatSection(
      "## About / 关于",
      about
        .sort((a, b) => a.id.localeCompare(b.id))
        .map(({ id, data }) => {
          const locale = getEntryLocale(id);
          return `- ${link(data.title, canonicalURL(localizedPath(locale, "/about/"), site), data.description)}`;
        }),
    ),
    formatSection(
      "## Projects / 项目",
      projects.map(({ slug, entryLocale: locale, data }) => {
        const resources = [
          data.repoURL && link(t(locale).repo, data.repoURL),
          data.demoURL && link(t(locale).demo, data.demoURL),
        ]
          .filter(Boolean)
          .join(" · ");
        const url = canonicalURL(
          localizedPath(locale, `/projects/${slug}/`),
          site,
        );
        return `- ${link(`${data.title} (${LOCALE_LABELS[locale]})`, url, data.description)}${resources ? ` — ${resources}` : ""}`;
      }),
    ),
    formatSection(
      "## Blog / 博客",
      posts.map(({ slug, entryLocale: locale, data }) => {
        const url = canonicalURL(localizedPath(locale, `/blog/${slug}/`), site);
        return `- ${link(`${data.title} (${LOCALE_LABELS[locale]})`, url, data.description)}`;
      }),
    ),
    formatSection(
      "## Feeds / 订阅",
      LOCALES.map(
        (locale) =>
          `- ${link(`${t(locale).rss} (${LOCALE_LABELS[locale]})`, canonicalURL(localizedPath(locale, "/rss.xml"), site))}`,
      ),
    ),
  ];

  return new Response(sections.join("\n\n") + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
