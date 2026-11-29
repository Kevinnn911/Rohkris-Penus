// File: server/api/admin/announcements/index.get.ts

import { defineEventHandler } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getSemuaPengumuman } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);
  const announcements = await getSemuaPengumuman();
  return { announcements };
});
