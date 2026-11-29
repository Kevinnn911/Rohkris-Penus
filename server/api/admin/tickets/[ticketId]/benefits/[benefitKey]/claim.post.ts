// File: server/api/admin/tickets/[ticketId]/benefits/[benefitKey]/claim.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { parseJsonOrFormBody } from "~~/server/utils/http";
import { claimBenefit } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);
  await ensureExtendedFormTicketSchema();

  const ticketId = getRouterParam(event, "ticketId") ?? "";
  const rawKey = getRouterParam(event, "benefitKey") ?? "";
  let benefitKey = rawKey;
  try {
    benefitKey = rawKey ? decodeURIComponent(rawKey) : "";
  } catch {
    benefitKey = rawKey;
  }

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  let qty: number | "all" = 1;
  if (raw.qty === "all") {
    qty = "all";
  } else if (typeof raw.qty === "number" && Number.isFinite(raw.qty)) {
    qty = raw.qty;
  } else if (typeof raw.qty === "string" && raw.qty.trim() !== "") {
    const parsed = Number.parseInt(raw.qty, 10);
    if (Number.isFinite(parsed)) qty = parsed;
  }

  return claimBenefit(ticketId, benefitKey, auth.admin.id, qty);
});
