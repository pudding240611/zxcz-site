---
title: "Hello, zxcz.de"
description: "Launching zxcz.de as a bilingual open-source developer portfolio with a live GitHub activity heatmap and automated GitHub Actions deployment."
date: "2026-12-02"
tags: ["zxcz", "open-source", "astro"]
---

Welcome to **zxcz.de** — the home for my open-source developer tools, self-hosted software, and engineering notes.

## Site Architecture

- **Framework**: Astro 6 + Tailwind CSS v4 + Pagefind static search, with native English (`/`) and Chinese (`/zh`) localization.
- **Content-Driven Portfolio**: Every project lives under `src/content/projects/{en,zh}/<slug>/index.mdx`. Adding a new open-source tool automatically updates the homepage Bento grid, Projects showcase, sitemap, and search index.
- **Live GitHub Activity Heatmap**: Fetched at build time and refreshed daily by GitHub Actions so contribution history stays current with zero runtime dependencies.
- **Automated Deployment**: Pushing to `main` automatically builds and publishes the static site via GitHub Actions.

The flagship project featured here is **[zxcz Code](/projects/zxcz-code)** — more open-source tools will follow.
