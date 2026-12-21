// File: server/api/admin/tickets/[ticketId]/checkin.delete.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { revokeCheckin } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");
  await ensureExtendedFormTicketSchema();

  const ticketId = getRouterParam(event, "ticketId") ?? "";
  return revokeCheckin(ticketId);
});
