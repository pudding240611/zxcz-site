import { getCollection, type CollectionEntry } from "astro:content";

export const LOCALES = ["en", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const HTML_LANG: Record<Locale, string> = {
  en: "en",
  zh: "zh-CN",
};

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "EN",
  zh: "中文",
};

export const LOCALE_OPTIONS: ReadonlyArray<{
  code: Locale;
  short: string;
  nativeName: string;
}> = [
  { code: "en", short: "EN", nativeName: "English" },
  { code: "zh", short: "中文", nativeName: "简体中文" },
];

export function localeStaticPaths() {
  return [
    { params: { locale: undefined }, props: { locale: "en" as Locale } },
    { params: { locale: "zh" }, props: { locale: "zh" as Locale } },
  ];
}

export function getLocaleFromPath(pathname: string): Locale {
  if (pathname === "/zh" || pathname.startsWith("/zh/")) {
    return "zh";
  }
  return "en";
}

export function stripLocalePrefix(pathname: string): string {
  if (pathname === "/zh" || pathname === "/zh/") {
    return "/";
  }
  if (pathname.startsWith("/zh/")) {
    return pathname.slice(3);
  }
  return pathname || "/";
}

export function localizedPath(locale: Locale, path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) {
    return normalized;
  }
  return `/${locale}${normalized}`;
}

export type RouteAlternates = Partial<Record<Locale, string>>;

export function routeAlternates(
  pathname: string,
  availableLocales: readonly Locale[],
): RouteAlternates {
  const barePath = stripLocalePrefix(pathname);
  const path = barePath.endsWith("/") ? barePath : `${barePath}/`;
  return Object.fromEntries(
    availableLocales.map((locale) => [locale, localizedPath(locale, path)]),
  );
}

export function getEntryLocale(id: string): Locale {
  return id === "zh" || id.startsWith("zh/") ? "zh" : "en";
}

export function stripLocaleFromId(id: string): string {
  return id.replace(/^(?:en|zh)\//, "");
}

export type LocalizedEntry<C extends "blog" | "projects"> =
  CollectionEntry<C> & {
    slug: string;
    entryLocale: Locale;
    isFallback: boolean;
    availableLocales: Locale[];
  };

export async function getLocalizedCollection<C extends "blog" | "projects">(
  collection: C,
  locale: Locale,
): Promise<LocalizedEntry<C>[]> {
  const entries = await getCollection(collection, ({ data }) => !data.draft);
  const bySlug = new Map<string, Partial<Record<Locale, CollectionEntry<C>>>>();
  for (const entry of entries) {
    const slug = stripLocaleFromId(entry.id);
    const translations = bySlug.get(slug) ?? {};
    translations[getEntryLocale(entry.id)] = entry;
    bySlug.set(slug, translations);
  }

  return [...bySlug].map(([slug, translations]) => {
    const availableLocales = LOCALES.filter(
      (candidate) => translations[candidate],
    );
    const entryLocale = translations[locale] ? locale : availableLocales[0];
    return {
      ...translations[entryLocale]!,
      slug,
      entryLocale,
      isFallback: entryLocale !== locale,
      availableLocales,
    };
  });
}

export const UI = {
  en: {
    siteTitle: "zxcz",
    siteDescription:
      "Open-source developer tools, coding agent workspaces, and engineering notes by zxcz.",
    homeTitle: "Home",
    homeEyebrow: "zxcz.de · Open-Source Developer Tools",
    homeBio1:
      "Independent developer portfolio and open-source workshop. Focused on self-hosted coding tools, multi-agent workflows, and practical developer infrastructure.",
    homeBio2:
      "Every project here is built to be fast, self-hostable, and cleanly maintainable.",
    navProjects: "projects",
    navNotes: "blog",
    navAbout: "about",
    search: "Search",
    skipToContent: "Skip to content",
    rss: "RSS feed",
    copyLink: "Copy link",
    openSourceProjects: "Open-Source Projects",
    seeAllProjects: "See all projects",
    latestNotes: "Latest Posts",
    seeAllNotes: "See all posts",
    connect: "Connect",
    connectBio:
      "Open an issue, explore the repositories on GitHub, or reach out directly via email.",
    projectsTitle: "Projects",
    projectsDescription:
      "Open-source developer tools and self-hosted software maintained by zxcz.",
    notesTitle: "Blog",
    notesDescription: "Personal essays, engineering notes, and release logs.",
    aboutTitle: "About",
    aboutDescription:
      "About zxcz — background, focus areas, and how to get in touch.",
    tagsTitle: "Tags",
    tagsDescription: "Browse posts by tag.",
    allTags: "All tags",
    taggedWith: (tag: string) => `Posts tagged with "${tag}"`,
    backToProjects: "Back to projects",
    backToNotes: "Back to blog",
    backToHome: "Go to home page",
    backToTop: "Back to top",
    toc: "Table of Contents",
    demo: "releases / demo",
    repo: "repo",
  },
  zh: {
    siteTitle: "zxcz",
    siteDescription:
      "zxcz 个人开源作品集：自托管编程工具、多 Agent 协作工作流与工程笔记。",
    homeTitle: "首页",
    homeEyebrow: "zxcz.de · 开源编程工具与作品集",
    homeBio1:
      "独立开发者的开源作品集与工程主页。专注构建自托管编程工具、多 Agent 协作工作流与高效开发基础设施。",
    homeBio2:
      "所有开源项目都坚持自托管友好、克制设计与长期可维护性，后续新项目会持续收纳在这里。",
    navProjects: "项目",
    navNotes: "博客",
    navAbout: "关于",
    search: "搜索",
    skipToContent: "跳转到正文",
    rss: "RSS 订阅",
    copyLink: "复制链接",
    openSourceProjects: "开源项目",
    seeAllProjects: "查看全部项目",
    latestNotes: "最新博客",
    seeAllNotes: "查看全部文章",
    connect: "联系与交流",
    connectBio: "欢迎在 GitHub 交流项目、提交 Issue，或直接发邮件联系。",
    projectsTitle: "项目",
    projectsDescription: "zxcz 独立开发与维护的开源编程工具及自托管项目。",
    notesTitle: "博客",
    notesDescription: "个人随笔、工程实践记录与开源项目更新日志。",
    aboutTitle: "关于",
    aboutDescription: "关于 zxcz —— 个人介绍、关注方向与联系方式。",
    tagsTitle: "标签",
    tagsDescription: "按标签浏览博客文章。",
    allTags: "全部标签",
    taggedWith: (tag: string) => `标签为「${tag}」的文章`,
    backToProjects: "返回项目列表",
    backToNotes: "返回博客列表",
    backToHome: "返回首页",
    backToTop: "返回顶部",
    toc: "目录",
    demo: "发行版 / 演示",
    repo: "源码仓库",
  },
} as const;

export function t(locale: Locale) {
  return UI[locale];
}
