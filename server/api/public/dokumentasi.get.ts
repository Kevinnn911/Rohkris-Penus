// File: server/api/public/dokumentasi.get.ts

import { defineEventHandler } from "h3";

import { getPublishedMedia } from "~~/server/utils/data/public";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async () => {
  const { data: media, failed } = await getPublishedMedia();
  return {
    configured: isDatabaseConfigured(),
    failed,
    media,
  };
});
