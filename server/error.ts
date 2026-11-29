// File: server/error.ts

import {
  getRequestURL,
  removeResponseHeader,
  send,
  setResponseHeaders,
  setResponseStatus,
} from "h3";
import { defineNitroErrorHandler } from "nitropack/runtime";

import { SECURITY_HEADERS, isNoStorePath } from "~~/server/utils/auth/csrf";

const SECURITY_HEADER_NAMES = new Set(
  Object.keys(SECURITY_HEADERS).map((name) => name.toLowerCase()),
);

/**
 * Penangan error Nitro untuk respons JSON/API agar `SECURITY_HEADERS`,
 * penghapusan `X-Powered-By`, dan `Cache-Control: private, no-store, max-age=0`
 * pada rute admin/auth tetap terjaga dan tidak tertimpa `defaultNitroErrorHandler`.
 */
export default defineNitroErrorHandler(async (error, event, { defaultHandler }) => {
  if (event.handled) {
    return;
  }

  const res = await defaultHandler(error, event);
  const pathname = getRequestURL(event).pathname.replace(/\/+/g, "/");
  const noStore = isNoStorePath(pathname);

  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(res.headers)) {
    const lowerKey = key.toLowerCase();
    if (lowerKey === "x-powered-by") continue;
    if (SECURITY_HEADER_NAMES.has(lowerKey)) continue;
    if (noStore && lowerKey === "cache-control") continue;
    headers[key] = value;
  }

  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers[key] = value;
  }

  if (noStore) {
    headers["Cache-Control"] = "private, no-store, max-age=0";
  }

  removeResponseHeader(event, "x-powered-by");
  setResponseStatus(event, res.status, res.statusText);
  setResponseHeaders(event, headers);

  const body =
    typeof res.body === "string" ? res.body : JSON.stringify(res.body, null, 2);
  return send(event, body);
});
