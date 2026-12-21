// File: server/api/public/berita/[slug].get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import {
  getNewsBySlug,
  getPublishedEventById,
  getRelatedNews,
} from "~~/server/utils/data/public";
import { markdownToPlainText, renderMarkdown } from "~~/server/utils/markdown";

export default defineEventHandler(async (event) => {
  const rawSlug = getRouterParam(event, "slug") ?? "";
  let slug = rawSlug;
  try {
    slug = rawSlug ? decodeURIComponent(rawSlug) : "";
  } catch {
    throw createError({ statusCode: 404, statusMessage: "Berita tidak ditemukan" });
  }

  const post = await getNewsBySlug(slug);
  if (!post) {
    throw createError({ statusCode: 404, statusMessage: "Berita tidak ditemukan" });
  }

  const [bodyHtml, relatedEvent, relatedPosts] = await Promise.all([
    renderMarkdown(post.body),
    post.event_id ? getPublishedEventById(post.event_id) : Promise.resolve(null),
    getRelatedNews(post.id, 3),
  ]);

  const plainDescription = post.excerpt ?? markdownToPlainText(post.body);

  return {
    post,
    bodyHtml,
    plainDescription,
    relatedEvent,
    relatedPosts,
  };
});
