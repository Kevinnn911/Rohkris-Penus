// File: server/api/admin/news/[id].get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getBeritaById, getPilihanEvent } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const [post, eventOptions] = await Promise.all([getBeritaById(id), getPilihanEvent()]);

  if (!post) {
    throw createError({ statusCode: 404, statusMessage: "Berita tidak ditemukan" });
  }

  return { post, eventOptions };
});
