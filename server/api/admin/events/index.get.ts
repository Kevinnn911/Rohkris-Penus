// File: server/api/admin/events/index.get.ts

import { defineEventHandler } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getSemuaEvent } from "~~/server/utils/data/admin";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);
  const events = await getSemuaEvent();
  return { events };
});
