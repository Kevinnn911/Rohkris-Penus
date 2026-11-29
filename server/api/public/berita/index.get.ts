// File: server/api/public/berita/index.get.ts

import { defineEventHandler } from "h3";

import { getPublishedNews } from "~~/server/utils/data/public";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async () => {
  const { data: posts, failed } = await getPublishedNews();
  return {
    configured: isDatabaseConfigured(),
    failed,
    posts,
  };
});
