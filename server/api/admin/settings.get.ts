// File: server/api/admin/settings.get.ts

import { defineEventHandler } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getSiteSettings } from "~~/server/utils/data/public";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);
  const settings = await getSiteSettings();
  return { settings };
});
