# zxcz.de

Bilingual (English + 中文) personal open-source developer portfolio and engineering notes for **zxcz**, built with Astro 6, Tailwind CSS v4, Pagefind search, and a build-time GitHub contributions heatmap, automatically deployed via GitHub Actions.

## Local Development

```sh
npm install
npm run dev
```

Typecheck and build:

```sh
npm run build
```

## Adding a New Open-Source Project

Add bilingual Markdown/MDX entries (or a single locale — the site automatically falls back cleanly if only one locale is written):

- English: `src/content/projects/en/<project-slug>/index.mdx`
- 中文: `src/content/projects/zh/<project-slug>/index.mdx`

Example frontmatter:

```mdx
---
title: "Project Name"
description: "One-line summary shown in cards and SEO metadata."
date: "2026-12-02"
status: "active" # active | beta | archived
featured: false
tags: ["TypeScript", "CLI"]
repoURL: "https://github.com/pudding240611/<repo>"
demoURL: "https://zxcz.de"
---
```

Push to `main` and GitHub Actions will automatically build and deploy to https://zxcz.de. A daily cron (`02:00 UTC`) also rebuilds the site automatically to keep the GitHub activity heatmap fresh.

## Editing Blog Posts & About Page

- **Blog / Essays**: add Markdown/MDX files under `src/content/blog/en/<slug>/index.md` and `src/content/blog/zh/<slug>/index.md` (with `tags`, e.g., `["essay", "open-source"]`).
- **About Page**: edit `src/content/about/en/index.mdx` and `src/content/about/zh/index.mdx`.
