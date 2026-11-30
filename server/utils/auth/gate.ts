// File: server/utils/auth/gate.ts

import { timingSafeEqual } from "node:crypto";

import { deleteCookie, getCookie, setCookie, type H3Event } from "h3";

import {
  GATE_COOKIE_MAX_AGE,
  GATE_COOKIE_NAME,
  hashGateKey,
  isGateKeyValid,
} from "~~/server/utils/auth/gate-crypto";
import { isSecureCookieContext } from "~~/server/utils/auth/session";
import { getAdminSecretKey } from "~~/server/utils/env";

/** Memeriksa apakah permintaan saat ini memiliki izin gerbang admin yang valid via cookie. */
export function hasAdminGateAccess(event: H3Event): boolean {
  const configuredKey = getAdminSecretKey();
  if (!configuredKey) return false;

  const token = getCookie(event, GATE_COOKIE_NAME);
  if (!token) return false;

  const expectedHash = hashGateKey(configuredKey);
  const tokenBuf = Buffer.from(token, "utf8");
  const expectedBuf = Buffer.from(expectedHash, "utf8");
  return tokenBuf.length === expectedBuf.length && timingSafeEqual(tokenBuf, expectedBuf);
}

/** Menyetel cookie gerbang admin yang aman (HttpOnly, SameSite Lax). */
export function setAdminGateCookie(event: H3Event, key: string): boolean {
  if (!isGateKeyValid(key)) return false;

  setCookie(event, GATE_COOKIE_NAME, hashGateKey(key), {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(event),
    path: "/",
    maxAge: GATE_COOKIE_MAX_AGE,
  });

  return true;
}

/** Menghapus cookie gerbang admin (misal saat logout). */
export function clearAdminGateCookie(event: H3Event): void {
  deleteCookie(event, GATE_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(event),
    path: "/",
  });
}
