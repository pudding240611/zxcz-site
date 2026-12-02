import { SITE, SOCIALS } from "@consts";
import { localizedPath, type Locale, type RouteAlternates } from "@i18n/index";

export interface PageMetadata {
  alternates?: RouteAlternates;
  noindex?: boolean;
  ogType?: "website" | "article" | "profile";
  image?: string;
  imageAlt?: string;
  publishedTime?: Date;
  modifiedTime?: Date;
  tags?: string[];
  jsonLd?: Record<string, unknown>;
}

export function canonicalURL(path: string, site: URL | undefined) {
  if (!site) throw new Error("Set the canonical site URL in astro.config.mjs");
  return new URL(path, site).href;
}

export function sitePerson(site: URL | undefined, locale: Locale) {
  return {
    "@type": "Person",
    "@id": canonicalURL("/#person", site),
    name: SITE.TITLE,
    url: canonicalURL(localizedPath(locale, "/about/"), site),
    sameAs: SOCIALS.filter(({ NAME }) => NAME === "GitHub").map(
      ({ HREF }) => HREF,
    ),
  };
}
