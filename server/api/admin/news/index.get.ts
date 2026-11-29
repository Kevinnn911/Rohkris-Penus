// File: server/api/admin/news/index.get.ts

import { defineEventHandler } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getPilihanEvent, getSemuaBerita } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);
  const [news, eventOptions] = await Promise.all([getSemuaBerita(), getPilihanEvent()]);
  return { news, eventOptions };
});
