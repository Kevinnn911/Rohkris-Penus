// File: server/utils/auth/csrf.ts

import { createError, getMethod, getRequestHeader, getRequestURL, type H3Event } from "h3";

import { getSiteUrl } from "~~/server/utils/env";

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
};

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function isUsableHost(value: string | undefined): value is string {
  return Boolean(value && !value.includes("0.0.0.0") && !/[/\\?#@\s]/.test(value));
}

function getSafeSiteHost(): string {
  try {
    return new URL(getSiteUrl()).host;
  } catch {
    return "";
  }
}

/**
 * Mengembalikan origin publik permintaan saat ini dengan menghormati header reverse proxy
 * (`x-forwarded-host`, `x-forwarded-proto`), mengabaikan bind address `0.0.0.0`,
 * dan jatuh kembali ke `getSiteUrl()`.
 */
export function getPublicOrigin(event: H3Event): string {
  const forwardedHost = getRequestHeader(event, "x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = getRequestHeader(event, "host")?.trim();
  const host = isUsableHost(forwardedHost)
    ? forwardedHost
    : isUsableHost(hostHeader)
      ? hostHeader
      : "";

  const url = getRequestURL(event);
  const forwardedProto = getRequestHeader(event, "x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const proto =
    forwardedProto === "https" || forwardedProto === "http"
      ? forwardedProto
      : url.protocol === "https:"
        ? "https"
        : "http";

  if (host) {
    return `${proto}://${host}`;
  }

  return getSiteUrl();
}

/**
 * Pemeriksaan CSRF same-origin untuk metode mutasi (`POST`, `PUT`, `PATCH`, `DELETE`).
 * Bila header `Origin` dikirim oleh browser, memverifikasi `origin.host === expectedHost`.
 */
export function assertSameOrigin(event: H3Event): void {
  const method = getMethod(event).toUpperCase();
  if (!MUTATING_METHODS.has(method)) return;

  const originHeader = getRequestHeader(event, "origin")?.trim();
  if (!originHeader) return;

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    throw createError({
      statusCode: 403,
      statusMessage: "Permintaan lintas origin ditolak",
    });
  }

  if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
    throw createError({
      statusCode: 403,
      statusMessage: "Permintaan lintas origin ditolak",
    });
  }

  const forwardedHost = getRequestHeader(event, "x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = getRequestHeader(event, "host")?.trim();
  const requestUrl = getRequestURL(event);

  let expectedHost = "";
  if (isUsableHost(forwardedHost)) {
    expectedHost = forwardedHost;
  } else if (isUsableHost(hostHeader)) {
    expectedHost = hostHeader;
  } else if (!forwardedHost && !hostHeader && isUsableHost(requestUrl.host)) {
    expectedHost = requestUrl.host;
  } else {
    expectedHost = getSafeSiteHost();
  }

  if (!expectedHost || parsedOrigin.host.toLowerCase() !== expectedHost.toLowerCase()) {
    throw createError({
      statusCode: 403,
      statusMessage: "Permintaan lintas origin ditolak",
    });
  }
}

export type AdminGateDecision = "allow" | "redirect_gate" | "not_found";

/**
 * Menentukan apakah path harus diberi header `Cache-Control: private, no-store, max-age=0`
 * (case-insensitive agar konsisten dengan routing Vue Router).
 */
export function isNoStorePath(pathname: string): boolean {
  const path = pathname.replace(/\/+/g, "/").toLowerCase();
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/api/admin" ||
    path.startsWith("/api/admin/") ||
    path === "/api/auth" ||
    path.startsWith("/api/auth/")
  );
}

/** Keputusan akses halaman admin fail-closed yang dapat diuji secara murni. */
export function shouldBlockAdminPageRequest(input: {
  pathname: string;
  hasSession: boolean;
  hasGate: boolean;
  hasValidKeyQuery: boolean;
}): AdminGateDecision {
  const path = input.pathname.replace(/\/+/g, "/").toLowerCase();
  const isAdminPath = path === "/admin" || path.startsWith("/admin/");
  if (!isAdminPath) return "allow";

  if (path === "/admin/gate" || path.startsWith("/admin/gate/")) {
    return "allow";
  }

  if (input.hasValidKeyQuery) {
    return "redirect_gate";
  }

  if (input.hasSession || input.hasGate) {
    return "allow";
  }

  return "not_found";
}
