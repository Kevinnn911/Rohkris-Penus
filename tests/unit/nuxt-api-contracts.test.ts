// File: tests/unit/nuxt-api-contracts.test.ts

import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";

import { createEvent, type H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminUser, EventFormRow, EventRow } from "#shared/types/db";
import adminsIndexHandler from "~~/server/api/admin/admins/index.get";
import mediaUploadHandler from "~~/server/api/admin/media/upload.post";
import publicEventDetailHandler from "~~/server/api/public/events/[slug].get";
import publicFormEditGetHandler from "~~/server/api/public/forms/edit/[token].get";
import publicFormGetHandler from "~~/server/api/public/forms/[slug].get";
import publicTicketHandler from "~~/server/api/public/tickets/[code].get";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi, requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import * as sessionUtils from "~~/server/utils/auth/session";
import { toPublicFormSettings } from "~~/server/utils/data/forms";
import * as dbUtils from "~~/server/utils/db";
import * as envUtils from "~~/server/utils/env";
import { buildFormDataFromParts, parseJsonOrFormBody } from "~~/server/utils/http";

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

vi.mock("~~/server/utils/db/ensure-collective-schema", () => ({
  ensureExtendedFormTicketSchema: vi.fn().mockResolvedValue(undefined),
}));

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

  it("requireSuperAdminForApi throws 403 for editor, and allows both admin and super_admin", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-session-1");

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    const deniedEvent = createTestEvent("https://rohkris.id/api/admin/admins", {
      method: "POST",
      headers: { host: "rohkris.id", origin: "https://rohkris.id" },
    });

    let caught: { statusCode?: number; statusMessage?: string } | null = null;
    try {
      await requireSuperAdminForApi(deniedEvent);
    } catch (error) {
      caught = error as { statusCode?: number; statusMessage?: string };
    }

    expect(caught).not.toBeNull();
    expect(caught?.statusCode).toBe(403);

    for (const allowedRole of ["admin", "super_admin"] as const) {
      vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin(allowedRole));
      const allowedEvent = createTestEvent("https://rohkris.id/api/admin/admins", {
        method: "GET",
        headers: { host: "rohkris.id" },
      });
      const ctx = await requireSuperAdminForApi(allowedEvent);
      expect(ctx.admin.role).toBe(allowedRole);
    }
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

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("admin"));
    vi.mocked(dbUtils.query).mockResolvedValueOnce([makeMockAdmin("admin")]);
    const adminRes = await adminsIndexHandler(createTestEvent("https://rohkris.id/api/admin/admins"));
    expect(adminRes.currentAdminId).toBe("admin-admin");
    expect(adminRes.admins).toHaveLength(1);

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

function makeMockFormRow(overrides: Partial<EventFormRow> = {}): EventFormRow {
  return {
    id: "form-1",
    event_id: "evt-1",
    definition: JSON.stringify({
      schemaVersion: 1,
      sections: [
        {
          id: "sec12345",
          title: "Data Diri",
          items: [{ id: "q1234567", kind: "short_text", title: "Nama", required: true }],
        },
      ],
    }),
    definition_hash: "hash-1",
    version: 1,
    revision: 1,
    question_count: 1,
    response_count: 2,
    quota: 100,
    collect_email: true,
    limit_one_per_email: true,
    allow_edit: true,
    send_confirmation: true,
    confirmation_message: "Pesan rahasia pasca daftar",
    consent_text: "Setuju",
    ticket_enabled: true,
    ticket_name_question_id: "q1234567",
    ticket_redemption_mode: "flexible",
    ticket_benefits_config: JSON.stringify([{ key: "konsumsi", name: "Kupon Konsumsi" }]),
    whatsapp_enabled: true,
    whatsapp_url: "https://chat.whatsapp.com/SecretInviteToken123",
    whatsapp_message: "Gabung grup peserta",
    collective_enabled: true,
    collective_ticket_mode: "per_participant",
    collective_max_participants: 15,
    collective_rep_phone_question_id: "q2345678",
    collective_participants_question_id: "q3456789",
    created_by: "admin-1",
    updated_by: "admin-1",
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-10-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeMockPublishedEvent(overrides: Partial<EventRow> = {}): EventRow {
  return {
    id: "evt-1",
    title: "Natal Rohkris 2026",
    slug: "natal-2026",
    category: "Natal",
    summary: "Perayaan Natal",
    description: "Deskripsi",
    cover_image_url: null,
    start_at: "2099-12-20T10:00:00.000Z",
    end_at: "2099-12-20T14:00:00.000Z",
    location: "Aula Sekolah",
    event_mode: "offline",
    registration_url: null,
    registration_open_at: null,
    registration_close_at: null,
    registration_status: "open",
    registration_mode: "internal",
    ticket_design: "natal",
    cost_info: null,
    dress_code: null,
    participant_rules: null,
    contact_info: null,
    resource_url: null,
    is_featured: false,
    status: "published",
    created_by: "admin-1",
    updated_by: "admin-1",
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-10-01T00:00:00.000Z",
    published_at: "2026-10-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("Sanitized public form settings & JSON body safety", () => {
  it("toPublicFormSettings omits whatsappUrl and admin-only fields while preserving public UI settings", () => {
    const publicSettings = toPublicFormSettings(makeMockFormRow(), "natal");

    expect(publicSettings).toEqual({
      quota: 100,
      collectEmail: true,
      allowEdit: true,
      consentText: "Setuju",
      ticketEnabled: true,
      ticketDesign: "natal",
      collectiveEnabled: true,
      registrationType: "collective",
      collectiveTicketMode: "per_participant",
      collectiveMaxParticipants: 15,
      schoolQuotaEnabled: false,
    });

    const record = publicSettings as Record<string, unknown>;
    for (const forbidden of [
      "whatsappUrl",
      "whatsappMessage",
      "whatsappEnabled",
      "confirmationMessage",
      "limitOnePerEmail",
      "sendConfirmation",
      "ticketNameQuestionId",
      "ticketRedemptionMode",
      "ticketBenefitsConfig",
      "collectiveRepPhoneQuestionId",
      "collectiveParticipantsQuestionId",
      "schoolQuotasConfig",
    ]) {
      expect(forbidden in record).toBe(false);
    }
  });

  it("public form GET and edit GET sanitize settings and hide closed edit payloads", async () => {
    const prevSecret = process.env.ADMIN_SECRET_KEY;
    process.env.ADMIN_SECRET_KEY = "test-secret-key-for-public-form-tests";

    try {
      vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);

      const mockEvent = makeMockPublishedEvent();
      const mockForm = makeMockFormRow();

      vi.mocked(dbUtils.queryOne)
        .mockResolvedValueOnce(mockEvent)
        .mockResolvedValueOnce(mockForm);

      const openFormRes = await publicFormGetHandler(
        createTestEvent("https://rohkris.id/api/public/forms/natal-2026", {
          params: { slug: "natal-2026" },
        }),
      );
      expect(openFormRes.open).toBe(true);
      expect(openFormRes.settings).not.toBeNull();
      expect("whatsappUrl" in (openFormRes.settings as Record<string, unknown>)).toBe(false);
      expect("confirmationMessage" in (openFormRes.settings as Record<string, unknown>)).toBe(false);

      const validEditToken = "A".repeat(43);
      vi.mocked(dbUtils.queryOne)
        .mockResolvedValueOnce({
          id: "resp-1",
          form_id: "form-1",
          form_version: 1,
          respondent_email: "siswa@smk.id",
          email_norm: "siswa@smk.id",
          dedupe_key: null,
          answers: JSON.stringify({ q1234567: "Budi" }),
          edit_token_hash: "hash",
          edit_count: 0,
          email_status: "sent",
          email_sent_at: null,
          ip: "127.0.0.1",
          user_agent: "Test",
          submitted_at: "2026-10-02T00:00:00.000Z",
          edited_at: null,
        })
        .mockResolvedValueOnce(makeMockFormRow({ allow_edit: false }))
        .mockResolvedValueOnce(mockEvent);
      vi.mocked(dbUtils.query)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const closedEditRes = await publicFormEditGetHandler(
        createTestEvent(`https://rohkris.id/api/public/forms/edit/${validEditToken}`, {
          params: { token: validEditToken },
        }),
      );
      expect(closedEditRes.canEdit).toBe(false);
      expect(closedEditRes.settings).toBeNull();
      expect(closedEditRes.definition).toBeNull();
      expect(closedEditRes.token).toBeNull();
    } finally {
      process.env.ADMIN_SECRET_KEY = prevSecret;
    }
  });

  it("parseJsonOrFormBody safely returns {} for non-object JSON payloads (string, number, null, array)", async () => {
    for (const rawJson of ['"foo"', "123", "null", "[]"]) {
      const event = createTestEvent("https://rohkris.id/api/admin/events/evt-1/featured", {
        method: "PATCH",
        headers: {
          host: "rohkris.id",
          origin: "https://rohkris.id",
          "content-type": "application/json",
        },
        body: rawJson,
      });

      const parsed = await parseJsonOrFormBody<Record<string, unknown>>(event);
      expect(parsed).toEqual({});
      expect("unggulan" in parsed).toBe(false);
      expect("is_active" in parsed).toBe(false);
    }

    const validObjEvent = createTestEvent("https://rohkris.id/api/admin/events/evt-1/featured", {
      method: "PATCH",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
        "content-type": "application/json",
      },
      body: JSON.stringify({ unggulan: true }),
    });
    const validParsed = await parseJsonOrFormBody<Record<string, unknown>>(validObjEvent);
    expect(validParsed).toEqual({ unggulan: true });
    expect("unggulan" in validParsed).toBe(true);
  });
});
