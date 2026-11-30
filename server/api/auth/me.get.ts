// File: server/api/auth/me.get.ts

import { defineEventHandler, getQuery, setResponseHeader } from "h3";

import { hasAdminGateAccess } from "~~/server/utils/auth/gate";
import {
  isGateAttemptThrottled,
  isGateKeyValid,
  recordGateFailure,
} from "~~/server/utils/auth/gate-crypto";
import { getAdminContext } from "~~/server/utils/auth/guard";
import { getClientIp } from "~~/server/utils/auth/session";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async (event) => {
  const configured = isDatabaseConfigured();
  const hasGate = hasAdminGateAccess(event);
  const context = await getAdminContext(event);

  const query = getQuery(event);
  const rawKey = Array.isArray(query.key) ? query.key[0] : query.key;
  const key = typeof rawKey === "string" && rawKey.trim().length > 0 ? rawKey.trim() : undefined;

  let hasValidKeyParam = false;
  if (key) {
    setResponseHeader(event, "Referrer-Policy", "no-referrer");
    const ip = getClientIp(event);
    if (!isGateAttemptThrottled(ip)) {
      if (isGateKeyValid(key)) {
        hasValidKeyParam = true;
      } else {
        recordGateFailure(ip);
      }
    }
  }

  return {
    configured,
    hasGate,
    hasValidKeyParam,
    admin: context?.admin ?? null,
    email: context?.email ?? null,
  };
});
