// File: server/utils/tickets/png-cache.ts

import { createHash } from "node:crypto";

import { renderTicketPng, type RenderTicketPngInput } from "~~/server/utils/tickets/render-ticket-png";

/**
 * Cache LRU terbatas untuk hasil render PNG E-Tiket + penggabungan permintaan
 * paralel (in-flight coalescing) dan pembatas laju IP untuk endpoint publik PNG.
 *
 * Mencegah CPU starvation ketika ratusan siswa membuka halaman selesai,
 * mengunduh PNG, dan menerima lampiran email secara bersamaan.
 */

type CachedPngEntry = {
  buffer: Buffer;
  sizeBytes: number;
  expiresAt: number;
};

const MAX_CACHE_ENTRIES = 48;
const MAX_CACHE_BYTES = 24 * 1024 * 1024;
const CACHE_TTL_MS = 10 * 60 * 1000;

const pngCache = new Map<string, CachedPngEntry>();
const inFlightRenders = new Map<string, Promise<Buffer>>();
let totalCachedBytes = 0;

function evictIfNeeded(incomingBytes: number, now: number): void {
  for (const [key, entry] of pngCache.entries()) {
    if (entry.expiresAt <= now) {
      pngCache.delete(key);
      totalCachedBytes = Math.max(0, totalCachedBytes - entry.sizeBytes);
    }
  }

  while (
    pngCache.size >= MAX_CACHE_ENTRIES ||
    (totalCachedBytes + incomingBytes > MAX_CACHE_BYTES && pngCache.size > 0)
  ) {
    const oldestKey = pngCache.keys().next().value;
    if (!oldestKey) break;
    const old = pngCache.get(oldestKey);
    pngCache.delete(oldestKey);
    if (old) {
      totalCachedBytes = Math.max(0, totalCachedBytes - old.sizeBytes);
    }
  }
}

export function buildTicketPngCacheKey(
  input: RenderTicketPngInput,
  versionTag?: string | null,
): string {
  const hash = createHash("sha256");
  hash.update(
    JSON.stringify({
      v: versionTag ?? "",
      code: input.ticketCode,
      design: input.ticketDesign ?? "classic",
      name: input.attendeeName,
      email: input.attendeeEmail ?? "",
      phone: input.attendeePhone ?? "",
      org: input.attendeeOrg ?? "",
      repName: input.representativeName ?? "",
      repPhone: input.representativePhone ?? "",
      count: input.participantCount ?? 1,
      participants: input.participants ?? [],
      eventTitle: input.eventTitle,
      eventDate: input.eventDate ?? "",
      startAt: input.startAt ?? "",
      endAt: input.endAt ?? "",
      eventLocation: input.eventLocation ?? "",
      contactInfo: input.contactInfo ?? "",
      bannerUrl: input.bannerUrl ?? "",
      benefits: input.benefits ?? [],
      checkinStatus: input.checkinStatus ?? "unattended",
    }),
  );
  return hash.digest("hex");
}

export async function getOrRenderTicketPng(
  input: RenderTicketPngInput,
  versionTag?: string | null,
): Promise<Buffer> {
  const key = buildTicketPngCacheKey(input, versionTag);
  const now = Date.now();
  const cached = pngCache.get(key);
  if (cached && cached.expiresAt > now) {
    // Segarkan posisi LRU.
    pngCache.delete(key);
    pngCache.set(key, cached);
    return cached.buffer;
  }
  if (cached) {
    pngCache.delete(key);
    totalCachedBytes = Math.max(0, totalCachedBytes - cached.sizeBytes);
  }

  const existingJob = inFlightRenders.get(key);
  if (existingJob) {
    return existingJob;
  }

  const job = renderTicketPng(input)
    .then((buffer) => {
      const sizeBytes = buffer.byteLength;
      if (sizeBytes <= MAX_CACHE_BYTES / 2) {
        evictIfNeeded(sizeBytes, Date.now());
        pngCache.set(key, {
          buffer,
          sizeBytes,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        totalCachedBytes += sizeBytes;
      }
      return buffer;
    })
    .finally(() => {
      inFlightRenders.delete(key);
    });

  inFlightRenders.set(key, job);
  return job;
}

export function clearTicketPngCache(): void {
  pngCache.clear();
  inFlightRenders.clear();
  totalCachedBytes = 0;
}

// Pembatas laju ringan per IP untuk endpoint publik /tiket/[code]/png
const PNG_RATE_WINDOW_MS = 60_000;
const PNG_RATE_MAX_PER_WINDOW = 120;
const PNG_RATE_MAX_BUCKETS = 4000;

type RateBucket = { count: number; resetAt: number };
const pngRateBuckets = new Map<string, RateBucket>();

export function isTicketPngRateLimited(ip: string, now = Date.now()): boolean {
  const key = ip.trim() || "unknown";
  const bucket = pngRateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (pngRateBuckets.size >= PNG_RATE_MAX_BUCKETS) {
      for (const [k, b] of pngRateBuckets.entries()) {
        if (b.resetAt <= now) pngRateBuckets.delete(k);
      }
      if (pngRateBuckets.size >= PNG_RATE_MAX_BUCKETS) {
        const oldest = pngRateBuckets.keys().next().value;
        if (oldest) pngRateBuckets.delete(oldest);
      }
    }
    pngRateBuckets.set(key, { count: 1, resetAt: now + PNG_RATE_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > PNG_RATE_MAX_PER_WINDOW;
}

export function resetTicketPngRateBuckets(): void {
  pngRateBuckets.clear();
}
