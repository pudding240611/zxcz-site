import type { Metadata, Site, Socials } from "@types";

export const SITE: Site = {
  TITLE: "zxcz",
  DESCRIPTION:
    "zxcz — Open-source developer tools, coding agent workspaces, and personal projects.",
  EMAIL: "hello@zxcz.de",
  NUM_POSTS_ON_HOMEPAGE: 5,
  NUM_PROJECTS_ON_HOMEPAGE: 6,
};

export const HOME: Metadata = {
  TITLE: "Home",
  DESCRIPTION:
    "zxcz — Open-source developer tools, multi-agent workflows, and personal projects.",
};

export const BLOG: Metadata = {
  TITLE: "Notes",
  DESCRIPTION: "Engineering notes, release logs, and thoughts on developer tooling.",
};

export const PROJECTS: Metadata = {
  TITLE: "Projects",
  DESCRIPTION: "Open-source developer tools and self-hosted software maintained by zxcz.",
};

export const SOCIALS: Socials = [
  {
    NAME: "GitHub",
    HREF: "https://github.com/pudding240611",
  },
  {
    NAME: "zxcz.de",
    HREF: "https://zxcz.de",
  },
];
