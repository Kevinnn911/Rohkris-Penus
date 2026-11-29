// File: server/api/admin/tickets/[ticketId]/members/[memberId]/checkin.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { claimParticipantCheckin } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const ticketId = getRouterParam(event, "ticketId") ?? "";
  const memberId = getRouterParam(event, "memberId") ?? "";
  return claimParticipantCheckin(ticketId, memberId, auth.admin.id);
});
