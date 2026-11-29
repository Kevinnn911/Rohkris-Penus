// File: server/api/admin/events/[id].get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getEventById } from "~~/server/utils/data/admin";
import { getFormByEventId, summaryFromRow } from "~~/server/utils/data/forms";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const [eventRow, form] = await Promise.all([getEventById(id), getFormByEventId(id)]);

  if (!eventRow) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  return {
    event: eventRow,
    formSummary: form ? summaryFromRow(form) : null,
    responseCount: form ? Number(form.response_count ?? 0) : null,
  };
});
