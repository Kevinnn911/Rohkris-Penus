// File: server/api/admin/mail-settings.get.ts

import { defineEventHandler } from "h3";

import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { getAdminMailSettingsView } from "~~/server/utils/email/config";

export default defineEventHandler(async (event) => {
  await requireRolesForApi(event, "super_admin", "admin");
  return getAdminMailSettingsView();
});
