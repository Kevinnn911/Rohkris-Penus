// File: server/utils/auth/csrf.ts

import { createError, getMethod, getRequestHeader, getRequestURL, type H3Event } from "h3";

import { getSiteUrl } from "~~/server/utils/env";

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
};

export const BASELINE_CSP_HEADER =
  "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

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

function resolveExpectedHost(event: H3Event): string {
  const forwardedHost = getRequestHeader(event, "x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = getRequestHeader(event, "host")?.trim();
  const requestUrl = getRequestURL(event);

  if (isUsableHost(forwardedHost)) return forwardedHost;
  if (isUsableHost(hostHeader)) return hostHeader;
  if (!forwardedHost && !hostHeader && isUsableHost(requestUrl.host)) return requestUrl.host;
  return getSafeSiteHost();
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

function throwCrossOriginError(): never {
  throw createError({
    statusCode: 403,
    statusMessage: "Permintaan lintas origin ditolak",
  });
}

function assertUrlMatchesExpectedHost(
  rawUrl: string,
  expectedHost: string,
  requireHttps: boolean,
): void {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throwCrossOriginError();
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throwCrossOriginError();
  }

  if (
    requireHttps &&
    parsed.protocol !== "https:" &&
    parsed.hostname !== "localhost" &&
    parsed.hostname !== "127.0.0.1"
  ) {
    throwCrossOriginError();
  }

  if (!expectedHost || parsed.host.toLowerCase() !== expectedHost.toLowerCase()) {
    throwCrossOriginError();
  }
}

/**
 * Pemeriksaan CSRF same-origin untuk metode mutasi (`POST`, `PUT`, `PATCH`, `DELETE`).
 * Memeriksa `Sec-Fetch-Site`, `Origin`, dan fallback `Referer` terhadap host/protokol yang sah.
 */
export function assertSameOrigin(event: H3Event): void {
  const method = getMethod(event).toUpperCase();
  if (!MUTATING_METHODS.has(method)) return;

  const secFetchSite = getRequestHeader(event, "sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    throwCrossOriginError();
  }

  const forwardedProto = getRequestHeader(event, "x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const requireHttps = process.env.NODE_ENV === "production" && forwardedProto === "https";
  const expectedHost = resolveExpectedHost(event);

  const originHeader = getRequestHeader(event, "origin")?.trim();
  if (originHeader) {
    assertUrlMatchesExpectedHost(originHeader, expectedHost, requireHttps);
    return;
  }

  const refererHeader = getRequestHeader(event, "referer")?.trim();
  if (refererHeader) {
    assertUrlMatchesExpectedHost(refererHeader, expectedHost, requireHttps);
  }
}

export type AdminGateDecision = "allow" | "redirect_gate" | "not_found";

/**
 * Menentukan apakah path harus diberi header `Cache-Control: private, no-store, max-age=0`
 * (case-insensitive agar konsisten dengan routing Vue Router).
 * Mencakup panel admin, auth, API publik formulir/tiket, serta halaman PII tiket & daftar.
 */
export function isNoStorePath(pathname: string): boolean {
  const path = pathname.replace(/\/+/g, "/").toLowerCase();
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/api/admin" ||
    path.startsWith("/api/admin/") ||
    path === "/api/auth" ||
    path.startsWith("/api/auth/") ||
    path === "/api/health" ||
    path === "/tiket" ||
    path.startsWith("/tiket/") ||
    path.startsWith("/api/public/tickets/") ||
    path.startsWith("/api/public/forms/") ||
    /^\/kegiatan\/[^/]+\/daftar(?:\/|$)/.test(path)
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
