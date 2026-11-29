// File: server/api/auth/me.get.ts

import { defineEventHandler, getQuery } from "h3";

import { hasAdminGateAccess } from "~~/server/utils/auth/gate";
import { isGateKeyValid } from "~~/server/utils/auth/gate-crypto";
import { getAdminContext } from "~~/server/utils/auth/guard";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async (event) => {
  const configured = isDatabaseConfigured();
  const hasGate = hasAdminGateAccess(event);
  const context = await getAdminContext(event);

  const query = getQuery(event);
  const rawKey = Array.isArray(query.key) ? query.key[0] : query.key;
  const key = typeof rawKey === "string" ? rawKey : undefined;
  const hasValidKeyParam = isGateKeyValid(key);

  return {
    configured,
    hasGate,
    hasValidKeyParam,
    admin: context?.admin ?? null,
    email: context?.email ?? null,
  };
});
