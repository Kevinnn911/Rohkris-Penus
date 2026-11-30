// File: server/utils/forms/rate-limit.ts

import { getRequestHeader, type H3Event } from "h3";

import { execute, query, toMysqlDatetime } from "~~/server/utils/db";
import { getFormSubmitRateLimitPerIp } from "~~/server/utils/env";

/**
 * Pembatas laju formulir publik (tanpa login) berbasis IP jaringan.
 *
 * Batasnya sengaja longgar karena satu sekolah sering berbagi satu IP publik (NAT),
 * sehingga ratusan siswa sah dapat mengirim dari IP yang sama. Pertahanan utama
 * terhadap bot adalah honeypot + token waktu render (server/utils/forms/token.ts).
 */

export type RateKind = "submit" | "edit" | "email";

function getRateConfig(kind: RateKind): { windowMs: number; perIp: number } {
  if (kind === "submit") {
    return { windowMs: 10 * 60 * 1000, perIp: getFormSubmitRateLimitPerIp() };
  }
  if (kind === "edit") {
    return { windowMs: 10 * 60 * 1000, perIp: 60 };
  }
  return { windowMs: 24 * 60 * 60 * 1000, perIp: 600 };
}

/**
 * IP klien untuk pembatas laju. Memprioritaskan header proxy terpercaya
 * (cf-connecting-ip -> x-real-ip -> entri PALING KANAN x-forwarded-for -> socket),
 * bukan entri pertama yang bisa diisi sembarang oleh klien.
 */
export function getFormClientIp(event: H3Event): string {
  const cfIp = getRequestHeader(event, "cf-connecting-ip")?.trim();
  if (cfIp) return cfIp.slice(0, 64);

  const realIp = getRequestHeader(event, "x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  const forwarded = getRequestHeader(event, "x-forwarded-for")
    ?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const ip =
    forwarded?.[forwarded.length - 1] ||
    event.node?.req?.socket?.remoteAddress?.trim() ||
    "unknown";
  return ip.slice(0, 64);
}

export function getUserAgent(event: H3Event): string | null {
  const ua = getRequestHeader(event, "user-agent");
  return ua ? ua.slice(0, 255) : null;
}

export async function isRateLimited(formId: string, kind: RateKind, ip: string): Promise<boolean> {
  const { windowMs, perIp } = getRateConfig(kind);
  const since = toMysqlDatetime(new Date(Date.now() - windowMs));
  const rows = await query<{ n: number }>(
    "SELECT COUNT(*) AS n FROM form_rate_events WHERE form_id = ? AND kind = ? AND ip = ? AND created_at > ?",
    [formId, kind, ip, since],
  );
  return Number(rows[0]?.n ?? 0) >= perIp;
}

export async function recordRateEvent(
  formId: string,
  kind: RateKind,
  ip: string,
  emailNorm: string | null = null,
): Promise<void> {
  await execute("INSERT INTO form_rate_events (form_id, kind, ip, email_norm) VALUES (?, ?, ?, ?)", [
    formId,
    kind,
    ip,
    emailNorm,
  ]);
  // Pangkas oportunistik (~1 dari 20 panggilan): riwayat > 2 hari tidak dipakai lagi.
  if (Math.random() < 0.05) {
    await execute("DELETE FROM form_rate_events WHERE created_at < ?", [
      toMysqlDatetime(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)),
    ]);
  }
}
