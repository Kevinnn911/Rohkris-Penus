// File: server/api/admin/admins/index.get.ts

import { defineEventHandler } from "h3";

import { requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import { getSemuaAdmin } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  const auth = await requireSuperAdminForApi(event);
  const admins = await getSemuaAdmin();
  return {
    admins,
    currentAdminId: auth.admin.id,
  };
});
