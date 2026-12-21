// File: server/utils/auth/session.ts

import { createHash, randomBytes } from "node:crypto";

import { deleteCookie, getCookie, getRequestHeader, setCookie, type H3Event } from "h3";

import { execute, nowDb, query, queryOne, toMysqlDatetime } from "~~/server/utils/db";
import { getSiteUrl, isDatabaseConfigured } from "~~/server/utils/env";

/**
 * Sesi login admin berbasis cookie + tabel admin_sessions.
 *
 * - Cookie hanya berisi token acak 32 byte; database menyimpan hash
 *   SHA-256-nya. Isi database yang bocor tidak dapat dipakai sebagai sesi.
 * - Cookie: httpOnly (tak terbaca JavaScript), sameSite=lax (menahan CSRF
 *   lintas situs), secure bila berjalan di produksi / HTTPS.
 * - Sesi berlaku 7 hari dan bisa dicabut kapan saja dari database
 *   (logout, admin dinonaktifkan).
 */

export const SESSION_COOKIE = "rohkris_sesi";
const SESSION_DAYS = 7;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** True bila cookie harus ditandai `Secure` (produksi, siteUrl HTTPS, atau proxy HTTPS). */
export function isSecureCookieContext(event: H3Event): boolean {
  if (process.env.NODE_ENV === "production") return true;
  const forwardedProto = getRequestHeader(event, "x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === "https") return true;
  return getSiteUrl().startsWith("https://");
}

export async function createSession(event: H3Event, adminId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const userAgent = (getRequestHeader(event, "user-agent") ?? "").slice(0, 255);

  await execute(
    "INSERT INTO admin_sessions (token_hash, admin_id, expires_at, user_agent) VALUES (?, ?, ?, ?)",
    [hashToken(token), adminId, toMysqlDatetime(expires), userAgent || null],
  );

  // Bersihkan sesi kedaluwarsa sesekali agar tabel tidak membengkak.
  await execute("DELETE FROM admin_sessions WHERE expires_at < ?", [nowDb()]);

  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(event),
    path: "/",
    expires,
  });
}

/** ID admin pemilik sesi yang masih berlaku, atau null. */
export async function getSessionAdminId(event: H3Event): Promise<string | null> {
  const token = getCookie(event, SESSION_COOKIE);
  if (!token || token.length > 128) return null;

  const row = await queryOne<{ admin_id: string }>(
    "SELECT admin_id FROM admin_sessions WHERE token_hash = ? AND expires_at > ?",
    [hashToken(token), nowDb()],
  );
  return row?.admin_id ?? null;
}

export async function destroySession(event: H3Event): Promise<void> {
  const token = getCookie(event, SESSION_COOKIE);
  if (token && isDatabaseConfigured()) {
    await execute("DELETE FROM admin_sessions WHERE token_hash = ?", [hashToken(token)]);
  }
  deleteCookie(event, SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(event),
    path: "/",
  });
}

/** Mencabut semua sesi milik seorang admin (mis. saat dinonaktifkan). */
export async function destroyAllSessionsFor(adminId: string): Promise<void> {
  await execute("DELETE FROM admin_sessions WHERE admin_id = ?", [adminId]);
}

/**
 * Mencabut seluruh sesi admin pada perangkat lain, mempertahankan sesi aktif saat ini.
 * Dipakai saat admin mengganti kata sandinya sendiri.
 */
export async function destroyOtherSessionsFor(event: H3Event, adminId: string): Promise<void> {
  const token = getCookie(event, SESSION_COOKIE);
  if (!token || token.length > 128) {
    await execute("DELETE FROM admin_sessions WHERE admin_id = ?", [adminId]);
    return;
  }
  await execute("DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?", [
    adminId,
    hashToken(token),
  ]);
}

// ---------------------------------------------------------------------
// Pembatas percobaan login
// ---------------------------------------------------------------------

const WINDOW_MINUTES = 15;
const MAX_FAILS_PER_EMAIL = 5;
const MAX_FAILS_PER_IP = 20;

/**
 * Mengambil IP klien yang tahan spoofing `X-Forwarded-For` kiri di belakang Nginx:
 * prioritaskan `cf-connecting-ip` / `x-real-ip` -> entri paling kanan `x-forwarded-for`
 * -> `socket.remoteAddress`.
 */
export function getClientIp(event: H3Event): string {
  const cfIp = getRequestHeader(event, "cf-connecting-ip")?.trim();
  if (cfIp) return cfIp.slice(0, 64);

  const realIp = getRequestHeader(event, "x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  const xff = getRequestHeader(event, "x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost) return rightmost.slice(0, 64);
  }

  const socketIp = event.node?.req.socket?.remoteAddress?.trim();
  return (socketIp || "unknown").slice(0, 64);
}

/** True bila email/IP ini sudah terlalu sering gagal dalam 15 menit terakhir. */
export async function isLoginThrottled(email: string, ip: string): Promise<boolean> {
  const since = toMysqlDatetime(new Date(Date.now() - WINDOW_MINUTES * 60 * 1000));
  const [byEmail, byIp] = await Promise.all([
    query<{ n: number }>(
      "SELECT COUNT(*) AS n FROM login_attempts WHERE email = ? AND success = 0 AND created_at > ?",
      [email, since],
    ),
    query<{ n: number }>(
      "SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND success = 0 AND created_at > ?",
      [ip, since],
    ),
  ]);
  return Number(byEmail[0]?.n ?? 0) >= MAX_FAILS_PER_EMAIL || Number(byIp[0]?.n ?? 0) >= MAX_FAILS_PER_IP;
}

export async function recordLoginAttempt(email: string, ip: string, success: boolean): Promise<void> {
  await execute("INSERT INTO login_attempts (email, ip, success) VALUES (?, ?, ?)", [
    email,
    ip,
    success ? 1 : 0,
  ]);
  // Simpan riwayat 30 hari saja.
  await execute("DELETE FROM login_attempts WHERE created_at < ?", [
    toMysqlDatetime(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
  ]);
}
