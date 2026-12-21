// File: server/api/admin/tickets/[ticketId]/members/[memberId]/checkin.delete.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { revokeParticipantCheckin } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");
  await ensureExtendedFormTicketSchema();

  const ticketId = getRouterParam(event, "ticketId") ?? "";
  const memberId = getRouterParam(event, "memberId") ?? "";
  return revokeParticipantCheckin(ticketId, memberId);
});
