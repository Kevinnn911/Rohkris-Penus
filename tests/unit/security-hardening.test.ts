// File: tests/unit/security-hardening.test.ts

import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { deflateSync } from "node:zlib";

import { createEvent, type H3Event } from "h3";
import { afterEach, describe, expect, it } from "vitest";

import {
  BASELINE_CSP_HEADER,
  assertSameOrigin,
  isNoStorePath,
} from "~~/server/utils/auth/csrf";
import {
  isGateAttemptThrottled,
  isGateKeyValid,
  recordGateFailure,
  resetGateThrottleBuckets,
} from "~~/server/utils/auth/gate-crypto";
import { getClientIp } from "~~/server/utils/auth/session";
import { decodePngToRgba } from "~~/server/utils/tickets/png";
import {
  signTicketCode,
  verifyScannedQrSignature,
  verifyTicketSignature,
} from "~~/server/utils/tickets/ticket-code";

function createTestEvent(
  urlOrPath: string,
  options: { method?: string; headers?: Record<string, string>; remoteAddress?: string } = {},
): H3Event {
  const socket = new Socket();
  if (options.remoteAddress) {
    Object.defineProperty(socket, "remoteAddress", {
      value: options.remoteAddress,
      configurable: true,
    });
  }
  const req = new IncomingMessage(socket);
  let targetPath = urlOrPath;
  let defaultHost: string | undefined;

  if (urlOrPath.startsWith("http://") || urlOrPath.startsWith("https://")) {
    const parsed = new URL(urlOrPath);
    targetPath = `${parsed.pathname}${parsed.search}`;
    defaultHost = parsed.host;
  }

  req.url = targetPath;
  req.method = (options.method ?? "GET").toUpperCase();

  const headers: Record<string, string> = {};
  if (defaultHost) {
    headers.host = defaultHost;
  }
  if (options.headers) {
    for (const [k, v] of Object.entries(options.headers)) {
      headers[k.toLowerCase()] = v;
    }
  }
  req.headers = headers;

  const res = new ServerResponse(req);
  return createEvent(req, res);
}

function buildCustomPngChunk(typeAscii: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(typeAscii, "ascii");
  const crc = Buffer.alloc(4);
  return Buffer.concat([len, typeBuf, data, crc]);
}

afterEach(() => {
  resetGateThrottleBuckets();
});

describe("Wave 1 security hardening regressions", () => {
  it("separates TICKET_SIGNING_SECRET from ADMIN_SECRET_KEY and supports key rotation via TICKET_SIGNING_SECRET_PREVIOUS", () => {
    const prevAdmin = process.env.ADMIN_SECRET_KEY;
    const prevPrimary = process.env.TICKET_SIGNING_SECRET;
    const prevOld = process.env.TICKET_SIGNING_SECRET_PREVIOUS;

    try {
      process.env.ADMIN_SECRET_KEY = "admin-gate-secret-1111";
      process.env.TICKET_SIGNING_SECRET = "ticket-secret-v1";
      delete process.env.TICKET_SIGNING_SECRET_PREVIOUS;

      const code = "ROH-NATAL-7X9B2C";
      const v1Sig = signTicketCode(code);
      expect(verifyTicketSignature(code, v1Sig)).toBe(true);
      expect(verifyScannedQrSignature(`ROHKRIS:TICKET:${code}:${v1Sig}`)).toBe(true);

      // Rotate primary secret while keeping v1 in TICKET_SIGNING_SECRET_PREVIOUS
      process.env.TICKET_SIGNING_SECRET = "ticket-secret-v2";
      process.env.TICKET_SIGNING_SECRET_PREVIOUS = "ticket-secret-v1";

      const v2Sig = signTicketCode(code);
      expect(v2Sig).not.toBe(v1Sig);
      expect(verifyTicketSignature(code, v2Sig)).toBe(true);
      expect(verifyTicketSignature(code, v1Sig)).toBe(true);
      expect(verifyScannedQrSignature(`ROHKRIS:TICKET:${code}:${v1Sig}`)).toBe(true);
      expect(verifyTicketSignature(code, "0000000000000000")).toBe(false);
    } finally {
      if (prevAdmin === undefined) delete process.env.ADMIN_SECRET_KEY;
      else process.env.ADMIN_SECRET_KEY = prevAdmin;
      if (prevPrimary === undefined) delete process.env.TICKET_SIGNING_SECRET;
      else process.env.TICKET_SIGNING_SECRET = prevPrimary;
      if (prevOld === undefined) delete process.env.TICKET_SIGNING_SECRET_PREVIOUS;
      else process.env.TICKET_SIGNING_SECRET_PREVIOUS = prevOld;
    }
  });

  it("validates gate key in constant-time and throttles repeated failed attempts per IP", () => {
    const prevKey = process.env.ADMIN_SECRET_KEY;
    try {
      process.env.ADMIN_SECRET_KEY = "super-secret-gate-uuid";
      expect(isGateKeyValid("super-secret-gate-uuid")).toBe(true);
      expect(isGateKeyValid("super secret gate uuid")).toBe(true);
      expect(isGateKeyValid("wrong-key")).toBe(false);

      const now = 1_700_000_000_000;
      const ip = "203.0.113.55";
      expect(isGateAttemptThrottled(ip, now)).toBe(false);
      for (let i = 0; i < 15; i += 1) {
        recordGateFailure(ip, now + i * 100);
      }
      expect(isGateAttemptThrottled(ip, now + 2000)).toBe(true);
      // Expired window recovers automatically
      expect(isGateAttemptThrottled(ip, now + 16 * 60 * 1000)).toBe(false);
    } finally {
      if (prevKey === undefined) delete process.env.ADMIN_SECRET_KEY;
      else process.env.ADMIN_SECRET_KEY = prevKey;
    }
  });

  it("extracts client IP safely against spoofed leftmost X-Forwarded-For", () => {
    const spoofedXff = createTestEvent("/api/auth/login", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 198.51.100.42",
      },
    });
    expect(getClientIp(spoofedXff)).toBe("198.51.100.42");

    const cfEvent = createTestEvent("/api/auth/login", {
      headers: {
        "cf-connecting-ip": "198.51.100.99",
        "x-real-ip": "10.0.0.1",
        "x-forwarded-for": "1.2.3.4, 10.0.0.1",
      },
    });
    expect(getClientIp(cfEvent)).toBe("198.51.100.99");

    const directSocket = createTestEvent("/api/auth/login", {
      remoteAddress: "192.0.2.10",
    });
    expect(getClientIp(directSocket)).toBe("192.0.2.10");
  });

  it("blocks cross-site Fetch Metadata and cross-origin Referer on mutating requests", () => {
    const crossSiteFetch = createTestEvent("https://rohkris.id/api/admin/events", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(() => assertSameOrigin(crossSiteFetch)).toThrow();

    const crossReferer = createTestEvent("https://rohkris.id/api/admin/events", {
      method: "DELETE",
      headers: {
        host: "rohkris.id",
        referer: "https://attacker.example/exploit",
      },
    });
    expect(() => assertSameOrigin(crossReferer)).toThrow();

    expect(BASELINE_CSP_HEADER).toContain("frame-ancestors 'none'");
    expect(BASELINE_CSP_HEADER).toContain("object-src 'none'");
  });

  it("marks PII ticket, form, and registration routes as no-store", () => {
    expect(isNoStorePath("/tiket/ROH-NATAL-7X9B2C")).toBe(true);
    expect(isNoStorePath("/tiket/ROH-NATAL-7X9B2C/png")).toBe(true);
    expect(isNoStorePath("/api/public/tickets/ROH-NATAL-7X9B2C")).toBe(true);
    expect(isNoStorePath("/api/public/forms/natal-2026")).toBe(true);
    expect(isNoStorePath("/kegiatan/natal-2026/daftar")).toBe(true);
    expect(isNoStorePath("/kegiatan/natal-2026/daftar/ubah/token123")).toBe(true);
    expect(isNoStorePath("/kegiatan/natal-2026")).toBe(false);
  });

  it("rejects malformed PNG IHDR length, oversized dimensions, and zlib decompression bombs", () => {
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

    // 1. Invalid IHDR length (< 13 bytes)
    const badIhdr = Buffer.concat([
      sig,
      buildCustomPngChunk("IHDR", Buffer.alloc(4)),
      buildCustomPngChunk("IDAT", deflateSync(Buffer.from([0, 0, 0, 0, 0]))),
      buildCustomPngChunk("IEND", Buffer.alloc(0)),
    ]);
    expect(() => decodePngToRgba(badIhdr)).toThrow(/IHDR/i);

    // 2. Oversized dimensions (10000 x 10000)
    const hugeIhdr = Buffer.alloc(13);
    hugeIhdr.writeUInt32BE(10000, 0);
    hugeIhdr.writeUInt32BE(10000, 4);
    hugeIhdr[8] = 8;
    hugeIhdr[9] = 6;
    const hugePng = Buffer.concat([
      sig,
      buildCustomPngChunk("IHDR", hugeIhdr),
      buildCustomPngChunk("IDAT", deflateSync(Buffer.alloc(16))),
      buildCustomPngChunk("IEND", Buffer.alloc(0)),
    ]);
    expect(() => decodePngToRgba(hugePng)).toThrow(/batas aman/i);

    // 3. Decompression bomb: 1x1 PNG whose IDAT inflates to 64 KB (far above expected 5 + 1024 bytes)
    const tinyIhdr = Buffer.alloc(13);
    tinyIhdr.writeUInt32BE(1, 0);
    tinyIhdr.writeUInt32BE(1, 4);
    tinyIhdr[8] = 8;
    tinyIhdr[9] = 6;
    const bombPng = Buffer.concat([
      sig,
      buildCustomPngChunk("IHDR", tinyIhdr),
      buildCustomPngChunk("IDAT", deflateSync(Buffer.alloc(64 * 1024))),
      buildCustomPngChunk("IEND", Buffer.alloc(0)),
    ]);
    expect(() => decodePngToRgba(bombPng)).toThrow();
  });
});
