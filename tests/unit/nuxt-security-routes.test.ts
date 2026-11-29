// File: tests/unit/nuxt-security-routes.test.ts

import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import path from "node:path";

import { createEvent, type H3Event } from "h3";
import { describe, expect, it } from "vitest";

import {
  SECURITY_HEADERS,
  assertSameOrigin,
  getPublicOrigin,
  isNoStorePath,
  shouldBlockAdminPageRequest,
} from "~~/server/utils/auth/csrf";
import {
  clearAdminGateCookie,
  hasAdminGateAccess,
  setAdminGateCookie,
} from "~~/server/utils/auth/gate";
import { GATE_COOKIE_NAME, hashGateKey } from "~~/server/utils/auth/gate-crypto";
import { getSiteUrl } from "~~/server/utils/env";
import { resolveSafeUploadTarget } from "~~/server/utils/uploads";
import meHandler from "~~/server/api/auth/me.get";

function createTestEvent(
  urlOrPath: string,
  options: { method?: string; headers?: Record<string, string> } = {},
): H3Event {
  const socket = new Socket();
  const req = new IncomingMessage(socket);
  let targetPath = urlOrPath;
  let defaultHost: string | undefined;

  if (urlOrPath.startsWith("http://") || urlOrPath.startsWith("https://")) {
    const parsed = new URL(urlOrPath);
    targetPath = `${parsed.pathname}${parsed.search}`;
    defaultHost = parsed.host;
    if (parsed.protocol === "https:") {
      Object.defineProperty(socket, "encrypted", { value: true, configurable: true });
    }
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

function getSetCookies(event: H3Event): string[] {
  const header = event.node.res.getHeader("set-cookie");
  if (!header) return [];
  return Array.isArray(header) ? header.map(String) : [String(header)];
}

describe("CSRF & origin helpers", () => {
  it("SECURITY_HEADERS pins required hardening headers", () => {
    expect(SECURITY_HEADERS).toEqual({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
    });
  });

  it("getPublicOrigin respects x-forwarded-proto (case-insensitive) and x-forwarded-host", () => {
    const event = createTestEvent("http://0.0.0.0:3000/admin", {
      headers: {
        host: "0.0.0.0:3000",
        "x-forwarded-host": "rohkris.smk.sch.id",
        "x-forwarded-proto": "HTTPS",
      },
    });

    expect(getPublicOrigin(event)).toBe("https://rohkris.smk.sch.id");

    const mixedHttpEvent = createTestEvent("https://0.0.0.0:3000/admin", {
      headers: {
        host: "0.0.0.0:3000",
        "x-forwarded-host": "rohkris.smk.sch.id",
        "x-forwarded-proto": "Http",
      },
    });

    expect(getPublicOrigin(mixedHttpEvent)).toBe("http://rohkris.smk.sch.id");
  });

  it("getPublicOrigin uses host header when valid and ignores 0.0.0.0", () => {
    const validEvent = createTestEvent("http://localhost:3001/admin", {
      headers: {
        host: "panel.rohkris.local:3001",
      },
    });
    expect(getPublicOrigin(validEvent)).toBe("http://panel.rohkris.local:3001");

    const prevSiteUrl = process.env.NUXT_PUBLIC_SITE_URL;
    try {
      process.env.NUXT_PUBLIC_SITE_URL = "https://rohkrissmkpluspnb.biz.id";
      const zeroHostEvent = createTestEvent("http://0.0.0.0:3000/admin", {
        headers: {
          host: "0.0.0.0:3000",
        },
      });
      expect(getPublicOrigin(zeroHostEvent)).toBe("https://rohkrissmkpluspnb.biz.id");
    } finally {
      process.env.NUXT_PUBLIC_SITE_URL = prevSiteUrl;
    }
  });

  it("assertSameOrigin allows same-host mutating requests and safe GET requests", () => {
    const sameOriginPost = createTestEvent("https://rohkris.id/api/auth/login", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
      },
    });
    expect(() => assertSameOrigin(sameOriginPost)).not.toThrow();

    const forwardedSameOriginPost = createTestEvent("http://127.0.0.1:3001/api/auth/logout", {
      method: "POST",
      headers: {
        "x-forwarded-host": "rohkris.id",
        origin: "https://rohkris.id",
      },
    });
    expect(() => assertSameOrigin(forwardedSameOriginPost)).not.toThrow();

    const noOriginPost = createTestEvent("https://rohkris.id/api/auth/logout", {
      method: "POST",
      headers: {
        host: "rohkris.id",
      },
    });
    expect(() => assertSameOrigin(noOriginPost)).not.toThrow();

    const crossOriginGet = createTestEvent("https://rohkris.id/api/auth/me", {
      method: "GET",
      headers: {
        host: "rohkris.id",
        origin: "https://evil.example",
      },
    });
    expect(() => assertSameOrigin(crossOriginGet)).not.toThrow();
  });

  it("assertSameOrigin rejects cross-origin and malformed-origin mutating requests with 403", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"] as const) {
      const event = createTestEvent("https://rohkris.id/api/auth/login", {
        method,
        headers: {
          host: "rohkris.id",
          origin: "https://evil.example",
        },
      });

      let caught: { statusCode?: number; statusMessage?: string } | null = null;
      try {
        assertSameOrigin(event);
      } catch (err) {
        caught = err as { statusCode?: number; statusMessage?: string };
      }

      expect(caught).not.toBeNull();
      expect(caught?.statusCode).toBe(403);
      expect(caught?.statusMessage).toBe("Permintaan lintas origin ditolak");
    }

    const nullOriginPost = createTestEvent("https://rohkris.id/api/auth/login", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "null",
      },
    });
    expect(() => assertSameOrigin(nullOriginPost)).toThrow();

    const prevSiteUrl = process.env.NUXT_PUBLIC_SITE_URL;
    try {
      process.env.NUXT_PUBLIC_SITE_URL = "not-a-valid-url";
      const malformedSiteUrlEvent = createTestEvent("http://0.0.0.0:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "0.0.0.0:3000",
          origin: "https://rohkris.id",
        },
      });
      let malformedCaught: { statusCode?: number; statusMessage?: string } | null = null;
      try {
        assertSameOrigin(malformedSiteUrlEvent);
      } catch (err) {
        malformedCaught = err as { statusCode?: number; statusMessage?: string };
      }
      expect(malformedCaught).not.toBeNull();
      expect(malformedCaught?.statusCode).toBe(403);
      expect(malformedCaught?.statusMessage).toBe("Permintaan lintas origin ditolak");
    } finally {
      if (prevSiteUrl === undefined) {
        delete process.env.NUXT_PUBLIC_SITE_URL;
      } else {
        process.env.NUXT_PUBLIC_SITE_URL = prevSiteUrl;
      }
    }
  });
});

describe("shouldBlockAdminPageRequest fail-closed admin gate", () => {
  it("returns not_found for /admin and /admin/login without gate or session", () => {
    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("not_found");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin/login",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("not_found");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin/kegiatan",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("not_found");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/Admin",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("not_found");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/ADMIN/login",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("not_found");

    expect(isNoStorePath("/Admin")).toBe(true);
    expect(isNoStorePath("/ADMIN/login")).toBe(true);
    expect(isNoStorePath("/API/Admin/events")).toBe(true);
    expect(isNoStorePath("/api/auth/me")).toBe(true);
    expect(isNoStorePath("/kegiatan")).toBe(false);
  });

  it("returns redirect_gate when ?key=... is present on /admin", () => {
    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: true,
      }),
    ).toBe("redirect_gate");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin/login",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: true,
      }),
    ).toBe("redirect_gate");
  });

  it("allows /admin and /admin/login with valid gate or active session", () => {
    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin/login",
        hasSession: false,
        hasGate: true,
        hasValidKeyQuery: false,
      }),
    ).toBe("allow");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin",
        hasSession: true,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("allow");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/admin/gate/secret-uuid",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("allow");

    expect(
      shouldBlockAdminPageRequest({
        pathname: "/kegiatan",
        hasSession: false,
        hasGate: false,
        hasValidKeyQuery: false,
      }),
    ).toBe("allow");
  });
});

describe("H3 admin gate cookie helpers", () => {
  it("validates, sets, and clears gate cookie via H3Event", () => {
    const prevKey = process.env.ADMIN_SECRET_KEY;
    try {
      const secret = "00000000-0000-4000-8000-000000000001";
      process.env.ADMIN_SECRET_KEY = secret;

      const setEvent = createTestEvent("/admin/gate/test");
      expect(setAdminGateCookie(setEvent, "wrong-key")).toBe(false);
      expect(setAdminGateCookie(setEvent, secret)).toBe(true);

      const cookiesOut = getSetCookies(setEvent);
      expect(cookiesOut.some((c) => c.startsWith(`${GATE_COOKIE_NAME}=${hashGateKey(secret)}`))).toBe(true);

      const authedEvent = createTestEvent("/admin/login", {
        headers: {
          cookie: `${GATE_COOKIE_NAME}=${hashGateKey(secret)}`,
        },
      });
      expect(hasAdminGateAccess(authedEvent)).toBe(true);

      const unauthEvent = createTestEvent("/admin/login", {
        headers: {
          cookie: `${GATE_COOKIE_NAME}=invalid-hash`,
        },
      });
      expect(hasAdminGateAccess(unauthEvent)).toBe(false);

      const clearEvent = createTestEvent("/api/auth/logout");
      clearAdminGateCookie(clearEvent);
      const cleared = getSetCookies(clearEvent);
      expect(cleared.some((c) => c.startsWith(`${GATE_COOKIE_NAME}=`) && c.includes("Max-Age=0"))).toBe(true);
    } finally {
      process.env.ADMIN_SECRET_KEY = prevKey;
    }
  });
});

describe("resolveSafeUploadTarget upload path isolation", () => {
  const uploadDir = path.resolve(process.cwd(), "storage", "uploads");

  it("allows safe nested upload paths like 2026/poster.jpg", () => {
    const resolved = resolveSafeUploadTarget(uploadDir, ["2026", "poster.jpg"]);
    expect(resolved).toBe(path.resolve(uploadDir, "2026", "poster.jpg"));
  });

  it("rejects traversal, dotfiles, backslashes, and sibling form-uploads escape", () => {
    expect(resolveSafeUploadTarget(uploadDir, [])).toBeNull();
    expect(resolveSafeUploadTarget(uploadDir, ["..", ".env"])).toBeNull();
    expect(resolveSafeUploadTarget(uploadDir, [".env"])).toBeNull();
    expect(resolveSafeUploadTarget(uploadDir, ["2026", ".htaccess"])).toBeNull();
    expect(resolveSafeUploadTarget(uploadDir, ["..\\secret.jpg"])).toBeNull();
    expect(resolveSafeUploadTarget(uploadDir, ["2026\\..\\poster.jpg"])).toBeNull();
    expect(resolveSafeUploadTarget(uploadDir, ["%2e%2e", ".env"])).toBeNull();
    expect(resolveSafeUploadTarget(uploadDir, ["..", "form-uploads", "a", "b", "c"])).toBeNull();
  });
});

describe("getSiteUrl fallback chain", () => {
  it("resolves NUXT_PUBLIC_SITE_URL -> NEXT_PUBLIC_SITE_URL -> SITE_URL", () => {
    const prevNuxt = process.env.NUXT_PUBLIC_SITE_URL;
    const prevNext = process.env.NEXT_PUBLIC_SITE_URL;
    const prevSite = process.env.SITE_URL;

    try {
      process.env.NUXT_PUBLIC_SITE_URL = "https://nuxt.rohkris.id/";
      process.env.NEXT_PUBLIC_SITE_URL = "https://next.rohkris.id/";
      process.env.SITE_URL = "https://site.rohkris.id/";
      expect(getSiteUrl()).toBe("https://nuxt.rohkris.id");

      delete process.env.NUXT_PUBLIC_SITE_URL;
      expect(getSiteUrl()).toBe("https://next.rohkris.id");

      process.env.NEXT_PUBLIC_SITE_URL = "   ";
      expect(getSiteUrl()).toBe("https://site.rohkris.id");
    } finally {
      process.env.NUXT_PUBLIC_SITE_URL = prevNuxt;
      process.env.NEXT_PUBLIC_SITE_URL = prevNext;
      process.env.SITE_URL = prevSite;
    }
  });
});

describe("GET /api/auth/me ?key= verification", () => {
  it("returns hasValidKeyParam=false when ?key= is missing or invalid and true when valid", async () => {
    const prevKey = process.env.ADMIN_SECRET_KEY;
    try {
      const secret = "00000000-0000-4000-8000-000000000001";
      process.env.ADMIN_SECRET_KEY = secret;

      const noKeyRes = await meHandler(createTestEvent("/api/auth/me"));
      expect(noKeyRes.hasValidKeyParam).toBe(false);

      const invalidKeyRes = await meHandler(createTestEvent("/api/auth/me?key=wrong-secret-key"));
      expect(invalidKeyRes.hasValidKeyParam).toBe(false);

      const validKeyRes = await meHandler(createTestEvent(`/api/auth/me?key=${encodeURIComponent(secret)}`));
      expect(validKeyRes.hasValidKeyParam).toBe(true);
    } finally {
      process.env.ADMIN_SECRET_KEY = prevKey;
    }
  });
});
