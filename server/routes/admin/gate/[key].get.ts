// File: server/routes/admin/gate/[key].get.ts

import { defineEventHandler, getRouterParam, sendRedirect } from "h3";

import { getPublicOrigin } from "~~/server/utils/auth/csrf";
import { setAdminGateCookie } from "~~/server/utils/auth/gate";
import { isGateKeyValid } from "~~/server/utils/auth/gate-crypto";

export default defineEventHandler((event) => {
  const origin = getPublicOrigin(event);

  try {
    const rawKey = getRouterParam(event, "key") ?? "";
    const decodedKey = rawKey ? decodeURIComponent(rawKey) : "";

    if (!isGateKeyValid(decodedKey)) {
      return sendRedirect(event, `${origin}/`, 302);
    }

    setAdminGateCookie(event, decodedKey);
    return sendRedirect(event, `${origin}/admin/login`, 302);
  } catch (error) {
    console.error("Gagal memproses gerbang admin:", error);
    return sendRedirect(event, `${origin}/`, 302);
  }
});
