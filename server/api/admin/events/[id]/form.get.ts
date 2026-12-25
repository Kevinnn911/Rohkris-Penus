// File: server/api/admin/events/[id]/form.get.ts

import { createError, defineEventHandler, getRouterParam } from "h3";

import { allQuestions } from "#shared/types/forms";
import { DEFAULT_FORM_SETTINGS } from "#shared/utils/forms/definition-schema";
import { normalizeTicketDesign } from "#shared/utils/tickets/designs";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { getEventById } from "~~/server/utils/data/admin";
import {
  getFormByEventId,
  getSchoolUsageCounts,
  readDefinition,
  settingsFromRow,
} from "~~/server/utils/data/forms";
import { isEmailConfigured } from "~~/server/utils/email/mailer";

export default defineEventHandler(async (event) => {
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const [eventRow, form] = await Promise.all([getEventById(id), getFormByEventId(id)]);
  if (!eventRow) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
  }

  const definition = form ? readDefinition(form.definition) : null;
  const lockedIds =
    form && form.response_count > 0 && definition ? allQuestions(definition).map((q) => q.id) : [];
  const schoolUsageMap = form ? await getSchoolUsageCounts(form.id) : new Map<string, number>();

  return {
    event: eventRow,
    definition,
    settings: form
      ? settingsFromRow(form, eventRow.ticket_design)
      : {
          ...DEFAULT_FORM_SETTINGS,
          ticketDesign: normalizeTicketDesign(eventRow.ticket_design),
        },
    revision: form?.revision ?? 0,
    version: form?.version ?? 0,
    responseCount: Number(form?.response_count ?? 0),
    lockedIds,
    schoolUsage: Object.fromEntries(schoolUsageMap.entries()),
    emailConfigured: await isEmailConfigured(),
    modeInternal: eventRow.registration_mode === "internal",
  };
});
