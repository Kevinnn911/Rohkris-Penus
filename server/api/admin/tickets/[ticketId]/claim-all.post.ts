// File: server/api/admin/tickets/[ticketId]/claim-all.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { claimAll } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);
  await ensureExtendedFormTicketSchema();

  const ticketId = getRouterParam(event, "ticketId") ?? "";
  return claimAll(ticketId, auth.admin.id);
});
