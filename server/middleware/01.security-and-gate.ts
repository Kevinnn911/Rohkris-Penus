// File: server/middleware/01.security-and-gate.ts

import {
  createError,
  defineEventHandler,
  getRequestURL,
  removeResponseHeader,
  sendRedirect,
  setResponseHeader,
} from "h3";

import {
  BASELINE_CSP_HEADER,
  SECURITY_HEADERS,
  isNoStorePath,
  shouldBlockAdminPageRequest,
} from "~~/server/utils/auth/csrf";
import { hasAdminGateAccess } from "~~/server/utils/auth/gate";
import { getAdminContext } from "~~/server/utils/auth/guard";

export default defineEventHandler(async (event) => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    setResponseHeader(event, name, value);
  }
  // Baseline CSP non-breaking (melindungi dari framing, base-uri hijacking, dan object plugin).
  setResponseHeader(event, "Content-Security-Policy", BASELINE_CSP_HEADER);
  removeResponseHeader(event, "x-powered-by");

  const url = getRequestURL(event);
  const pathname = url.pathname.replace(/\/+/g, "/");
  const lowerPathname = pathname.toLowerCase();
  const errorTargetPath =
    lowerPathname === "/__nuxt_error"
      ? (url.searchParams.get("url") ?? "").split("?")[0]?.replace(/\/+/g, "/") ?? ""
      : "";

  if (isNoStorePath(pathname) || (errorTargetPath && isNoStorePath(errorTargetPath))) {
    setResponseHeader(event, "Cache-Control", "private, no-store, max-age=0");
  }

  if (lowerPathname === "/admin/login" || lowerPathname.startsWith("/admin/gate/")) {
    setResponseHeader(event, "Referrer-Policy", "no-referrer");
  }

  const isAdminPath =
    (lowerPathname === "/admin" || lowerPathname.startsWith("/admin/")) &&
    lowerPathname !== "/admin/gate" &&
    !lowerPathname.startsWith("/admin/gate/");

  if (!isAdminPath) {
    return;
  }

  const keyParam = url.searchParams.get("key")?.trim() ?? "";
  if (keyParam) {
    setResponseHeader(event, "Referrer-Policy", "no-referrer");
    // Gunakan path relatif agar kebal terhadap Host / X-Forwarded-Host header poisoning.
    return sendRedirect(
      event,
      `/admin/gate/${encodeURIComponent(keyParam)}`,
      302,
    );
  }

  const hasGate = hasAdminGateAccess(event);
  const hasSession = hasGate ? false : Boolean(await getAdminContext(event));
  const decision = shouldBlockAdminPageRequest({
    pathname,
    hasSession,
    hasGate,
    hasValidKeyQuery: false,
  });

  if (decision === "not_found") {
    throw createError({
      statusCode: 404,
      statusMessage: "Not Found",
    });
  }
});
