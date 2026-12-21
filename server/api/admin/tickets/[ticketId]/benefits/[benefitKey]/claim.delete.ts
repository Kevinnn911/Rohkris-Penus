// File: server/api/admin/tickets/[ticketId]/benefits/[benefitKey]/claim.delete.ts

import { defineEventHandler, getQuery, getRouterParam } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { parseJsonOrFormBody } from "~~/server/utils/http";
import { revokeBenefit } from "~~/server/utils/tickets/data";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");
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
  const queryParams = getQuery(event);
  const rawQty = raw.qty ?? queryParams.qty;

  let qty: number | "all" = 1;
  if (rawQty === "all") {
    qty = "all";
  } else if (typeof rawQty === "number" && Number.isFinite(rawQty)) {
    qty = rawQty;
  } else if (typeof rawQty === "string" && rawQty.trim() !== "") {
    const parsed = Number.parseInt(rawQty, 10);
    if (Number.isFinite(parsed)) qty = parsed;
  }

  return revokeBenefit(ticketId, benefitKey, qty);
});
