// File: server/api/admin/media/index.get.ts

import { defineEventHandler } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getPilihanEvent, getSemuaMedia } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);
  const [media, eventOptions] = await Promise.all([getSemuaMedia(), getPilihanEvent()]);
  return { media, eventOptions };
});
