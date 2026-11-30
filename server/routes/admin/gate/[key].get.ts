// File: server/routes/admin/gate/[key].get.ts

import { defineEventHandler, getRouterParam, sendRedirect, setResponseHeader } from "h3";

import { setAdminGateCookie } from "~~/server/utils/auth/gate";
import {
  isGateAttemptThrottled,
  isGateKeyValid,
  recordGateFailure,
} from "~~/server/utils/auth/gate-crypto";
import { getClientIp } from "~~/server/utils/auth/session";

export default defineEventHandler((event) => {
  setResponseHeader(event, "Referrer-Policy", "no-referrer");
  const ip = getClientIp(event);

  try {
    if (isGateAttemptThrottled(ip)) {
      return sendRedirect(event, "/", 302);
    }

    const rawKey = getRouterParam(event, "key") ?? "";
    const decodedKey = rawKey ? decodeURIComponent(rawKey) : "";

    if (!isGateKeyValid(decodedKey)) {
      recordGateFailure(ip);
      return sendRedirect(event, "/", 302);
    }

    setAdminGateCookie(event, decodedKey);
    return sendRedirect(event, "/admin/login", 302);
  } catch (error) {
    console.error("Gagal memproses gerbang admin:", error);
    return sendRedirect(event, "/", 302);
  }
});
