type Site = {
  TITLE: string;
  DESCRIPTION: string;
  EMAIL: string;
  NUM_POSTS_ON_HOMEPAGE: number;
  NUM_PROJECTS_ON_HOMEPAGE: number;
};

type Socials = { NAME: string; HREF: string }[];

export const SITE: Site = {
  TITLE: "zxcz",
  DESCRIPTION:
    "zxcz — Open-source developer tools, coding agent workspaces, and personal projects.",
  EMAIL: "hello@zxcz.de",
  NUM_POSTS_ON_HOMEPAGE: 5,
  NUM_PROJECTS_ON_HOMEPAGE: 6,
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
