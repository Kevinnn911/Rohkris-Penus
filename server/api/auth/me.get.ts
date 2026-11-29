// File: server/api/auth/me.get.ts

import { defineEventHandler } from "h3";

import { hasAdminGateAccess } from "~~/server/utils/auth/gate";
import { getAdminContext } from "~~/server/utils/auth/guard";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async (event) => {
  const configured = isDatabaseConfigured();
  const hasGate = hasAdminGateAccess(event);
  const context = await getAdminContext(event);

  return {
    configured,
    hasGate,
    admin: context?.admin ?? null,
    email: context?.email ?? null,
  };
});
