// File: server/api/admin/announcements/[id].get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getPengumumanById } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const announcement = await getPengumumanById(id);

  if (!announcement) {
    throw createError({ statusCode: 404, statusMessage: "Pengumuman tidak ditemukan" });
  }

  return { announcement };
});
