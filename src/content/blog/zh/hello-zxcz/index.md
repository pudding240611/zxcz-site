---
title: "Hello, zxcz.de"
description: "zxcz 个人开源作品集与工程主页上线，支持中英双语、真实 GitHub 贡献热力图与 GitHub Actions 自动部署。"
date: "2026-12-02"
tags: ["zxcz", "open-source", "astro"]
---

这里是 **zxcz** 的个人开源作品集与工程主页。

随着自研与二次开发的编程工具不断增多，需要一个统一、清晰、长期可维护的品牌入口来归档开源项目、版本说明和工程笔记。

## 站点架构

- **框架与双语**：基于 Astro 6 + Tailwind CSS v4 + Pagefind 静态全文搜索，原生支持英文（`/`）与中文（`/zh`）一键切换。
- **作品集扩展**：所有开源项目维护在 `src/content/projects/{en,zh}/<slug>/index.mdx`，新增项目后首页 Bento 网格、项目页、Sitemap 与搜索索引自动同步生成。
- **真实 GitHub 热力图**：构建期直接拉取 GitHub 公开贡献数据生成原生 SVG，并配合 GitHub Actions 每日定时任务自动刷新。
- **自动化发布**：推送 `main` 后由 GitHub Actions 自动构建并发布上线。

首个主打项目是 **[zxcz Code](/zh/projects/zxcz-code)**，后续新的开源工具也会陆续收纳在这里。
