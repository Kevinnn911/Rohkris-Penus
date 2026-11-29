// File: server/api/admin/tickets/[ticketId]/checkin.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { claimCheckin } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);
  await ensureExtendedFormTicketSchema();

  const ticketId = getRouterParam(event, "ticketId") ?? "";
  return claimCheckin(ticketId, auth.admin.id);
});
