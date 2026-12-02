import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    draft: z.boolean().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    draft: z.boolean().optional(),
    demoURL: z.string().optional(),
    repoURL: z.string().optional(),
    status: z.enum(["active", "beta", "archived"]).optional(),
    tags: z.array(z.string()).optional(),
    featured: z.boolean().optional(),
    license: z.string().optional(),
    platforms: z.array(z.string()).optional(),
    installCmd: z.string().optional(),
    highlights: z
      .array(
        z.object({
          badge: z.string().optional(),
          title: z.string(),
          description: z.string(),
        }),
      )
      .optional(),
  }),
});

const about = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/about" }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string(),
    description: z.string(),
    role: z.string().optional(),
    location: z.string().optional(),
    focus: z.array(z.string()).optional(),
  }),
});

export const collections = { blog, projects, about };
