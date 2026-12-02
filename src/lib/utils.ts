import type { Locale } from "@i18n/index";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function readingTime(markdown: string, locale: Locale) {
  const prose: string[] = [];
  let fence: string | undefined;
  for (const line of markdown.split(/\r?\n/)) {
    const delimiter = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (delimiter && delimiter[1].startsWith(fence) && !delimiter[2].trim())
        fence = undefined;
    } else if (
      delimiter &&
      (!delimiter[1].startsWith("`") || !delimiter[2].includes("`"))
    ) {
      fence = delimiter[1];
    } else {
      prose.push(line);
    }
  }

  const text = prose
    .join(" ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1 ")
    .replace(/<[^>]+>/g, " ");
  const cjk =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
  const characters = text.match(cjk)?.length ?? 0;
  const words =
    text.replace(cjk, " ").match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)
      ?.length ?? 0;
  const minutes = Math.max(1, Math.ceil(characters / 300 + words / 200));
  return locale === "zh" ? `${minutes} 分钟阅读` : `${minutes} min read`;
}
