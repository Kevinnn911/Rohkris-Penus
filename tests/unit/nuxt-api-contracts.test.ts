// File: tests/unit/nuxt-api-contracts.test.ts

import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";

import { createEvent, type H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminUser } from "#shared/types/db";
import adminsIndexHandler from "~~/server/api/admin/admins/index.get";
import mediaUploadHandler from "~~/server/api/admin/media/upload.post";
import publicEventDetailHandler from "~~/server/api/public/events/[slug].get";
import publicTicketHandler from "~~/server/api/public/tickets/[code].get";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi, requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import * as sessionUtils from "~~/server/utils/auth/session";
import * as dbUtils from "~~/server/utils/db";
import * as envUtils from "~~/server/utils/env";
import { buildFormDataFromParts } from "~~/server/utils/http";

vi.mock("~~/server/utils/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/auth/session")>();
  return {
    ...actual,
    getSessionAdminId: vi.fn(actual.getSessionAdminId),
  };
});

vi.mock("~~/server/utils/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/db")>();
  return {
    ...actual,
    queryOne: vi.fn(actual.queryOne),
    query: vi.fn(actual.query),
  };
});

vi.mock("~~/server/utils/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/env")>();
  return {
    ...actual,
    isDatabaseConfigured: vi.fn(actual.isDatabaseConfigured),
  };
});

function createTestEvent(
  urlOrPath: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: Buffer | string;
    params?: Record<string, string>;
  } = {},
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

  if (options.body !== undefined) {
    const buf = typeof options.body === "string" ? Buffer.from(options.body, "utf8") : options.body;
    if (!headers["content-length"]) {
      headers["content-length"] = String(buf.length);
    }
    req.push(buf);
  }
  req.push(null);

  const res = new ServerResponse(req);
  const event = createEvent(req, res);
  if (options.params) {
    event.context.params = options.params;
  }
  return event;
}

function createMultipartBody(
  boundary: string,
  fieldName: string,
  filename: string,
  contentType: string,
  payload: Buffer,
): Buffer {
  const head = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`,
    "utf8",
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, "utf8");
  return Buffer.concat([head, payload, tail]);
}

function makeMockAdmin(role: AdminUser["role"]): AdminUser {
  return {
    id: `admin-${role}`,
    email: `${role}@rohkris.id`,
    role,
    display_name: `Pengurus ${role}`,
    is_active: true,
    last_login_at: null,
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-10-01T00:00:00.000Z",
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("buildFormDataFromParts multipart helper", () => {
  it("converts text and binary file parts into FormData with File instances", async () => {
    const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const formData = buildFormDataFromParts([
      { name: "title", data: Buffer.from("Ibadah Natal", "utf8") },
      { name: "answers", data: Buffer.from('{"q1":"Hadir"}', "utf8") },
      { name: "file", filename: "poster.png", type: "image/png", data: Buffer.from(pngBytes) },
      { data: Buffer.from("ignored-no-name", "utf8") },
    ]);

    expect(formData.get("title")).toBe("Ibadah Natal");
    expect(formData.get("answers")).toBe('{"q1":"Hadir"}');

    const uploaded = formData.get("file");
    expect(uploaded).toBeInstanceOf(File);
    const file = uploaded as File;
    expect(file.name).toBe("poster.png");
    expect(file.type).toBe("image/png");
    expect(file.size).toBe(pngBytes.length);
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(pngBytes);
  });

  it("accepts payload exactly at 5 MB and rejects payloads exceeding 5 MB with 413", () => {
    const fiveMb = 5 * 1024 * 1024;
    const exactPayload = Buffer.alloc(fiveMb, 1);

    const exactResult = buildFormDataFromParts([
      { name: "file", filename: "exact.png", type: "image/png", data: exactPayload },
    ]);
    expect((exactResult.get("file") as File).size).toBe(fiveMb);

    const oversizedPayload = Buffer.alloc(fiveMb + 1, 1);
    let caught: { statusCode?: number; statusMessage?: string } | null = null;
    try {
      buildFormDataFromParts([
        { name: "file", filename: "too-big.png", type: "image/png", data: oversizedPayload },
      ]);
    } catch (error) {
      caught = error as { statusCode?: number; statusMessage?: string };
    }

    expect(caught).not.toBeNull();
    expect(caught?.statusCode).toBe(413);
    expect(caught?.statusMessage).toBe("Ukuran berkas melebihi batas");

    let multiPartCaught: { statusCode?: number } | null = null;
    try {
      buildFormDataFromParts([
        { name: "a", filename: "part1.bin", type: "application/octet-stream", data: Buffer.alloc(3 * 1024 * 1024) },
        { name: "b", filename: "part2.bin", type: "application/octet-stream", data: Buffer.alloc(2 * 1024 * 1024 + 1) },
      ]);
    } catch (error) {
      multiPartCaught = error as { statusCode?: number };
    }
    expect(multiPartCaught?.statusCode).toBe(413);
  });
});

describe("API auth guards & CSRF contracts", () => {
  it("requireAdminForApi throws 401 when session cookie is missing", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue(null);

    const event = createTestEvent("https://rohkris.id/api/admin/events", {
      method: "GET",
      headers: { host: "rohkris.id" },
    });

    let caught: { statusCode?: number; statusMessage?: string } | null = null;
    try {
      await requireAdminForApi(event);
    } catch (error) {
      caught = error as { statusCode?: number; statusMessage?: string };
    }

    expect(caught).not.toBeNull();
    expect(caught?.statusCode).toBe(401);
  });

  it("requireSuperAdminForApi throws 403 when admin role is editor or admin, and allows super_admin", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-session-1");

    for (const deniedRole of ["editor", "admin"] as const) {
      vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin(deniedRole));
      const event = createTestEvent("https://rohkris.id/api/admin/admins", {
        method: "POST",
        headers: { host: "rohkris.id", origin: "https://rohkris.id" },
      });

      let caught: { statusCode?: number; statusMessage?: string } | null = null;
      try {
        await requireSuperAdminForApi(event);
      } catch (error) {
        caught = error as { statusCode?: number; statusMessage?: string };
      }

      expect(caught).not.toBeNull();
      expect(caught?.statusCode).toBe(403);
    }

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("super_admin"));
    const allowedEvent = createTestEvent("https://rohkris.id/api/admin/admins", {
      method: "GET",
      headers: { host: "rohkris.id" },
    });
    const ctx = await requireSuperAdminForApi(allowedEvent);
    expect(ctx.admin.role).toBe("super_admin");
  });

  it("cross-origin Origin on mutating admin request triggers 403 via assertSameOrigin", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"] as const) {
      const badEvent = createTestEvent("https://rohkris.id/api/admin/events", {
        method,
        headers: {
          host: "rohkris.id",
          origin: "https://attacker.example",
        },
      });

      let caught: { statusCode?: number; statusMessage?: string } | null = null;
      try {
        assertSameOrigin(badEvent);
      } catch (error) {
        caught = error as { statusCode?: number; statusMessage?: string };
      }

      expect(caught).not.toBeNull();
      expect(caught?.statusCode).toBe(403);
    }

    const okEvent = createTestEvent("https://rohkris.id/api/admin/events", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
      },
    });
    expect(() => assertSameOrigin(okEvent)).not.toThrow();
  });
});

describe("Endpoint handler smoke contracts", () => {
  it("adminsIndexHandler enforces 401/403 across unauthenticated, editor, admin, and super_admin", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValueOnce(null);

    await expect(
      adminsIndexHandler(createTestEvent("https://rohkris.id/api/admin/admins")),
    ).rejects.toMatchObject({ statusCode: 401 });

    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-session-1");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    await expect(
      adminsIndexHandler(createTestEvent("https://rohkris.id/api/admin/admins")),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("super_admin"));
    vi.mocked(dbUtils.query).mockResolvedValueOnce([makeMockAdmin("super_admin")]);
    const res = await adminsIndexHandler(createTestEvent("https://rohkris.id/api/admin/admins"));
    expect(res.currentAdminId).toBe("admin-super_admin");
    expect(res.admins).toHaveLength(1);
  });

  it("mediaUploadHandler rejects cross-origin, unauthenticated, fake magic bytes, and >5 MB uploads", async () => {
    const crossOriginEvent = createTestEvent("https://rohkris.id/api/admin/media/upload", {
      method: "POST",
      headers: { host: "rohkris.id", origin: "https://evil.example" },
    });
    await expect(mediaUploadHandler(crossOriginEvent)).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValueOnce(null);
    const unauthEvent = createTestEvent("https://rohkris.id/api/admin/media/upload", {
      method: "POST",
      headers: { host: "rohkris.id", origin: "https://rohkris.id" },
    });
    await expect(mediaUploadHandler(unauthEvent)).rejects.toMatchObject({ statusCode: 401 });

    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-session-1");
    vi.mocked(dbUtils.queryOne).mockResolvedValue(makeMockAdmin("admin"));

    const boundary = "----RohkrisTestBoundary";
    const fakeJpgBody = createMultipartBody(
      boundary,
      "file",
      "shell.jpg",
      "image/jpeg",
      Buffer.from("not actually a jpeg image", "utf8"),
    );
    const fakeJpgEvent = createTestEvent("https://rohkris.id/api/admin/media/upload", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      body: fakeJpgBody,
    });
    const fakeResult = await mediaUploadHandler(fakeJpgEvent);
    expect(fakeResult).toEqual({
      ok: false,
      message: "Isi berkas bukan gambar JPG, PNG, WebP, atau AVIF yang valid.",
    });

    const oversizedBody = createMultipartBody(
      boundary,
      "file",
      "huge.png",
      "image/png",
      Buffer.alloc(5 * 1024 * 1024 + 100, 0),
    );
    const oversizedEvent = createTestEvent("https://rohkris.id/api/admin/media/upload", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      body: oversizedBody,
    });
    await expect(mediaUploadHandler(oversizedEvent)).rejects.toMatchObject({ statusCode: 413 });

    const hugeHeaderEvent = createTestEvent("https://rohkris.id/api/admin/media/upload", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
        "content-type": `multipart/form-data; boundary=${boundary}`,
        "content-length": String(6 * 1024 * 1024),
      },
    });
    await expect(mediaUploadHandler(hugeHeaderEvent)).rejects.toMatchObject({ statusCode: 413 });
  });

  it("public endpoints return 404 for unpublished events and invalid ticket signatures", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(null);

    const missingEventReq = createTestEvent("https://rohkris.id/api/public/events/draft-secret", {
      params: { slug: "draft-secret" },
    });
    await expect(publicEventDetailHandler(missingEventReq)).rejects.toMatchObject({
      statusCode: 404,
    });

    const badSigTicketReq = createTestEvent("https://rohkris.id/api/public/tickets/ROH-NATAL-ABC?sig=deadbeef", {
      params: { code: "ROH-NATAL-ABC" },
    });
    await expect(publicTicketHandler(badSigTicketReq)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
