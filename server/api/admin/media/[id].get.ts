// File: server/api/admin/media/[id].get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getMediaById, getPilihanEvent } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const [media, eventOptions] = await Promise.all([getMediaById(id), getPilihanEvent()]);

  if (!media) {
    throw createError({ statusCode: 404, statusMessage: "Dokumentasi tidak ditemukan" });
  }

  return { media, eventOptions };
});
