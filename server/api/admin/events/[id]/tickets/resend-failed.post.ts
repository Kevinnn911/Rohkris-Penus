// File: server/api/admin/events/[id]/tickets/resend-failed.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { resendUnsentTicketEmailsForEvent } from "~~/server/utils/tickets/resend-email";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");
  await ensureExtendedFormTicketSchema();

  const eventId = getRouterParam(event, "id") ?? "";
  return resendUnsentTicketEmailsForEvent(eventId);
});
