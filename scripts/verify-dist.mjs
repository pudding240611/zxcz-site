import { readFile, readdir, stat } from "node:fs/promises";

import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const errors = [];
const pages = new Map();
const report = (file, message) => errors.push(`${file}: ${message}`);

const requiredFiles = [
  "rss.xml",
  "zh/rss.xml",
  "rss-style.xml",
  "llms.txt",
  "sitemap-index.xml",
  "pagefind/pagefind-entry.json",
];

function decodeAttribute(value) {
  const entities = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };
  return value.replace(
    /&(#(?:x[\da-f]+|\d+)|amp|quot|apos|lt|gt);/gi,
    (match, entity) => {
      if (entity[0] !== "#") return entities[entity.toLowerCase()] ?? match;
      const number =
        entity[1].toLowerCase() === "x"
          ? Number.parseInt(entity.slice(2), 16)
          : Number(entity.slice(1));
      return number > 0 && number <= 0x10ffff
        ? String.fromCodePoint(number)
        : match;
    },
  );
}

function readTags(html) {
  const markup =
    /<!--[\s\S]*?-->|<![^>]*>|<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  const attributes =
    /([^\s/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`=<>]+)))?/g;
  const tags = [];
  let inHead = false;
  for (const match of html.matchAll(markup)) {
    const [, closing, rawName, rawAttributes] = match;
    if (!rawName) continue;
    // Raw-text elements are consumed below without scanning their contents for HTML tags.
    if (match.index < (tags.at(-1)?.end ?? 0)) continue;
    const name = rawName.toLowerCase();
    if (name === "head") inHead = !closing;
    if (closing) continue;
    const attrs = new Map();
    for (const [, key, double, single, unquoted] of rawAttributes.matchAll(
      attributes,
    )) {
      attrs.set(
        key.toLowerCase(),
        decodeAttribute(double ?? single ?? unquoted ?? ""),
      );
    }
    const start = match.index + match[0].length;
    let end = start;
    let text = "";
    if (["script", "style", "textarea", "title"].includes(name)) {
      const close = new RegExp(`</${name}\\s*>`, "gi");
      close.lastIndex = start;
      const closingTag = close.exec(html);
      end = closingTag ? close.lastIndex : html.length;
      text = html.slice(start, closingTag?.index ?? end);
    }
    tags.push({ name, attrs, inHead, text, end });
  }
  return tags;
}

function routeFor(file) {
  return `/${file.replace(/(^|\/)index\.html$/, "$1")}`;
}

let files;
try {
  files = new Set(
    (await readdir(dist, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => relative(dist, join(entry.parentPath, entry.name))),
  );
} catch (error) {
  console.error(`Cannot read dist/. Run npm run build first. ${error.message}`);
  process.exit(1);
}

for (const file of requiredFiles) {
  if (!files.has(file) || !(await stat(join(dist, file))).size) {
    report(file, "required output is missing or empty");
  }
}

const htmlFiles = [...files].filter((file) => file.endsWith(".html")).sort();
if (!htmlFiles.length) report("dist/", "no HTML pages");

for (const file of htmlFiles) {
  const tags = readTags(await readFile(join(dist, file), "utf8"));
  const head = tags.filter((tag) => tag.inHead);
  const canonical = head.filter(
    ({ name, attrs }) => name === "link" && attrs.get("rel") === "canonical",
  );
  const feed = head.filter(
    ({ name, attrs }) =>
      name === "link" &&
      attrs.get("rel") === "alternate" &&
      attrs.get("type") === "application/rss+xml",
  );
  const lang = tags.find(({ name }) => name === "html")?.attrs.get("lang");
  const expectedFeed = lang?.startsWith("zh") ? "/zh/rss.xml" : "/rss.xml";
  const canonicalHref = canonical[0]?.attrs.get("href");
  const href = canonicalHref ? URL.parse(canonicalHref) : null;
  const ids = new Set(
    tags.flatMap(({ attrs }) => (attrs.has("id") ? [attrs.get("id")] : [])),
  );
  pages.set(file, { tags, ids, href });

  for (const { attrs } of head) {
    if (
      [attrs.get("src"), attrs.get("href")].some(
        (url) => url && /(?:^|\/)pagefind\//.test(url),
      )
    ) {
      report(file, "eager Pagefind assets in the head");
    }
  }

  const headings = tags
    .filter(({ name }) => /^h[1-6]$/.test(name))
    .map(({ name }) => Number(name[1]));
  const h1Count = headings.filter((level) => level === 1).length;
  if (h1Count !== 1) report(file, `expected one h1, found ${h1Count}`);
  let previous = 0;
  for (const level of headings) {
    if (level > previous + 1)
      report(
        file,
        `heading jump from ${previous ? `h${previous}` : "page start"} to h${level}`,
      );
    previous = level;
  }

  for (const { name, attrs, text } of tags) {
    if (name === "button" && !attrs.get("type"))
      report(file, "button missing type");
    if (name === "img" && !attrs.has("alt")) report(file, "image missing alt");
    if (name === "script" && attrs.get("type") === "application/ld+json") {
      try {
        const data = JSON.parse(text);
        if (!data || typeof data !== "object")
          throw new Error("expected a JSON object or array");
      } catch (error) {
        report(file, `invalid JSON-LD: ${error.message}`);
      }
    }
  }

  if (file === "404.html") {
    const robots = head.find(
      ({ name, attrs }) => name === "meta" && attrs.get("name") === "robots",
    );
    if (robots?.attrs.get("content") !== "noindex, nofollow")
      report(file, "missing noindex, nofollow");
    if (
      canonical.length ||
      tags.some(
        ({ attrs }) =>
          attrs.has("hreflang") || attrs.get("property") === "og:url",
      )
    ) {
      report(file, "unexpected canonical, hreflang or og:url");
    }
    if (tags.some(({ attrs }) => attrs.get("aria-current") === "page"))
      report(file, "unexpected aria-current=page");
  } else {
    if (
      canonical.length !== 1 ||
      !href ||
      !["https:", "http:"].includes(href.protocol) ||
      decodeURIComponent(href.pathname) !== routeFor(file) ||
      href.search ||
      href.hash
    ) {
      report(file, "missing or invalid canonical URL");
    }
    if (feed.length !== 1 || feed[0].attrs.get("href") !== expectedFeed)
      report(file, `missing RSS autodiscovery for ${expectedFeed}`);
  }
}

if (!pages.has("404.html")) report("404.html", "missing 404 page");
const site = pages.get("index.html")?.href;
if (!site) report("index.html", "missing site canonical URL");
if (site) {
  for (const [file, { tags, href }] of pages) {
    const base = href ?? new URL(routeFor(file), site);
    if (base.origin !== site.origin)
      report(file, "canonical uses a different site origin");
    for (const { name, attrs } of tags) {
      if (!attrs.has("href")) continue;
      const link = attrs.get("href");
      const url = URL.parse(link, base);
      if (!url) {
        report(file, `invalid href ${link}`);
        continue;
      }
      if (url.origin !== site.origin) continue;
      try {
        const path = decodeURIComponent(url.pathname).slice(1);
        const direct = path && files.has(path) ? path : null;
        const index = `${path.replace(/\/?$/, path ? "/" : "")}index.html`;
        const target = direct ?? (files.has(index) ? index : null);
        if (!target) {
          report(file, `broken internal href ${link}`);
        } else if (
          url.hash &&
          ["a", "area"].includes(name) &&
          pages.has(target)
        ) {
          const fragment = decodeURIComponent(
            url.hash.slice(1).split(":~:")[0],
          );
          if (
            fragment &&
            !pages.get(target).ids.has(fragment) &&
            fragment.toLowerCase() !== "top"
          ) {
            report(file, `broken internal fragment ${link}`);
          }
        }
      } catch {
        report(file, `invalid internal href ${link}`);
      }
    }
  }
}

for (const error of errors) console.error(error);
console.log(
  `Verified ${pages.size} HTML pages and ${requiredFiles.length} required files. ${errors.length} errors.`,
);
process.exitCode = errors.length ? 1 : 0;
