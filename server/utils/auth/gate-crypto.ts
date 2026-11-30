// File: server/utils/auth/gate-crypto.ts

import { createHash, timingSafeEqual } from "node:crypto";

import { getAdminSecretKey } from "~~/server/utils/env";

export const GATE_COOKIE_NAME = "rohkris_admin_gate";
export const GATE_COOKIE_MAX_AGE = 60 * 60 * 24; // 24 jam

const GATE_WINDOW_MS = 15 * 60 * 1000;
const GATE_MAX_FAILS_PER_IP = 15;
const GATE_BUCKET_MAX_KEYS = 5_000;

const gateFailureBuckets = new Map<string, number[]>();

/** Menghasilkan hash SHA-256 dari kunci rahasia agar nilai mentah tidak tersimpan di cookie. */
export function hashGateKey(key: string): string {
  const cleanKey = key.trim().replace(/\s+/g, "-");
  return createHash("sha256").update(cleanKey).digest("hex");
}

/**
 * Memeriksa kecocokan parameter kunci terhadap ADMIN_SECRET_KEY secara constant-time
 * (mendukung toleransi spasi ke tanda hubung tanpa membocorkan panjang/prefiks).
 */
export function isGateKeyValid(key?: string | null): boolean {
  if (!key) return false;
  const configuredKey = getAdminSecretKey();
  if (!configuredKey) return false;

  const providedHash = Buffer.from(hashGateKey(key), "hex");
  const expectedHash = Buffer.from(hashGateKey(configuredKey), "hex");
  if (providedHash.length !== expectedHash.length) return false;
  return timingSafeEqual(providedHash, expectedHash);
}

function pruneGateBucket(ip: string, now: number): number[] {
  const list = gateFailureBuckets.get(ip);
  if (!list) return [];
  const cutoff = now - GATE_WINDOW_MS;
  const fresh = list.filter((ts) => ts > cutoff);
  if (fresh.length === 0) {
    gateFailureBuckets.delete(ip);
  } else {
    gateFailureBuckets.set(ip, fresh);
  }
  return fresh;
}

/** True bila IP ini melebihi batas percobaan kunci gerbang gagal dalam 15 menit terakhir. */
export function isGateAttemptThrottled(ip: string, now = Date.now()): boolean {
  const key = (ip || "unknown").slice(0, 64);
  return pruneGateBucket(key, now).length >= GATE_MAX_FAILS_PER_IP;
}

/** Mencatat kegagalan validasi kunci gerbang dari IP tertentu. */
export function recordGateFailure(ip: string, now = Date.now()): void {
  const key = (ip || "unknown").slice(0, 64);
  if (gateFailureBuckets.size >= GATE_BUCKET_MAX_KEYS && !gateFailureBuckets.has(key)) {
    const oldestKey = gateFailureBuckets.keys().next().value;
    if (oldestKey) gateFailureBuckets.delete(oldestKey);
  }
  const fresh = pruneGateBucket(key, now);
  fresh.push(now);
  gateFailureBuckets.set(key, fresh);
}

/** Khusus unit test: membersihkan bucket throttling gerbang. */
export function resetGateThrottleBuckets(): void {
  gateFailureBuckets.clear();
}
