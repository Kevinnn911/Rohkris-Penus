// File: server/api/admin/mail-settings.get.ts

import { defineEventHandler } from "h3";

import { requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import { getAdminMailSettingsView } from "~~/server/utils/email/config";

export default defineEventHandler(async (event) => {
  await requireSuperAdminForApi(event);
  return getAdminMailSettingsView();
});
