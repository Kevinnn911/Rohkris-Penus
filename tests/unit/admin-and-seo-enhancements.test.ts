// File: tests/unit/admin-and-seo-enhancements.test.ts

import { readFileSync } from "node:fs";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import path from "node:path";

import { createEvent, type H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminUser, EventFormRow, EventRow, NewsPostRow } from "#shared/types/db";
import {
  buildEventJsonLd,
  buildNewsArticleJsonLd,
  serializeJsonLd,
} from "#shared/utils/structured-data";
import resetAdminPasswordHandler from "~~/server/api/admin/admins/[id]/password.patch";
import duplicateEventHandler from "~~/server/api/admin/events/[id]/duplicate.post";
import undoBenefitHandler from "~~/server/api/admin/tickets/[ticketId]/benefits/[benefitKey]/claim.delete";
import * as sessionUtils from "~~/server/utils/auth/session";
import * as dbUtils from "~~/server/utils/db";
import * as envUtils from "~~/server/utils/env";
import * as ticketDataUtils from "~~/server/utils/tickets/data";

vi.mock("~~/server/utils/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/auth/session")>();
  return {
    ...actual,
    getSessionAdminId: vi.fn(actual.getSessionAdminId),
    destroyAllSessionsFor: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("~~/server/utils/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/db")>();
  return {
    ...actual,
    queryOne: vi.fn(actual.queryOne),
    query: vi.fn(actual.query),
    execute: vi.fn(actual.execute),
    transaction: vi.fn(actual.transaction),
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

vi.mock("~~/server/utils/tickets/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/tickets/data")>();
  return {
    ...actual,
    revokeBenefit: vi.fn(actual.revokeBenefit),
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

function makeMockAdmin(role: AdminUser["role"], id = `admin-${role}`): AdminUser {
  return {
    id,
    email: `${role}@rohkris.id`,
    role,
    display_name: `Pengurus ${role}`,
    is_active: true,
    last_login_at: null,
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-10-01T00:00:00.000Z",
  };
}

function makeSampleEvent(overrides: Partial<EventRow> = {}): EventRow {
  return {
    id: "evt-src-1",
    title: "Ibadah Natal 2026",
    slug: "ibadah-natal-2026",
    category: "Natal",
    summary: "Perayaan Natal Rohkris",
    description: "Mari merayakan Natal bersama.",
    cover_image_url: "/uploads/natal.jpg",
    cover_image_layout: null,
    start_at: "2026-12-25T03:00:00.000Z",
    end_at: "2026-12-25T06:00:00.000Z",
    location: "Aula SMK Plus Pelita Nusantara",
    event_mode: "offline",
    registration_url: null,
    registration_open_at: null,
    registration_close_at: null,
    registration_status: "open",
    registration_mode: "internal",
    ticket_design: "natal",
    cost_info: "Gratis",
    dress_code: "Bebas rapi",
    participant_rules: null,
    contact_info: "0812-3456-7890",
    resource_url: null,
    is_featured: true,
    status: "published",
    created_by: "admin-1",
    updated_by: "admin-1",
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    published_at: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("SEO JSON-LD builders (Event & NewsArticle)", () => {
  it("builds Schema.org Event JSON-LD for scheduled, cancelled, and online events", () => {
    const scheduled = buildEventJsonLd({
      event: makeSampleEvent(),
      siteUrl: "https://rohkrissmkpluspnb.biz.id",
      description: "Perayaan Natal Rohkris",
      imageUrl: "https://rohkrissmkpluspnb.biz.id/uploads/natal.jpg",
    });

    expect(scheduled["@type"]).toBe("Event");
    expect(scheduled.eventStatus).toBe("https://schema.org/EventScheduled");
    expect(scheduled.eventAttendanceMode).toBe("https://schema.org/OfflineEventAttendanceMode");
    expect(scheduled.startDate).toBe("2026-12-25T03:00:00.000Z");
    expect(scheduled.image).toEqual(["https://rohkrissmkpluspnb.biz.id/uploads/natal.jpg"]);

    const cancelledOnline = buildEventJsonLd({
      event: makeSampleEvent({ status: "cancelled", event_mode: "online" }),
      siteUrl: "https://rohkrissmkpluspnb.biz.id",
      description: "Dibatalkan",
    });
    expect(cancelledOnline.eventStatus).toBe("https://schema.org/EventCancelled");
    expect(cancelledOnline.eventAttendanceMode).toBe("https://schema.org/OnlineEventAttendanceMode");
    expect((cancelledOnline.location as { "@type": string })["@type"]).toBe("VirtualLocation");
  });

  it("builds NewsArticle JSON-LD and escapes script tags in serializeJsonLd", () => {
    const post: NewsPostRow = {
      id: "news-1",
      title: "Recap Ibadah Natal </script><script>alert(1)</script>",
      slug: "recap-natal-2026",
      excerpt: "Ringkasan acara",
      body: "Isi berita",
      cover_image_url: "/uploads/recap.jpg",
      cover_image_layout: null,
      event_id: "evt-1",
      status: "published",
      published_at: "2026-12-20T05:00:00.000Z",
      created_by: "admin-1",
      updated_by: "admin-1",
      created_at: "2026-12-20T05:00:00.000Z",
      updated_at: "2026-12-21T01:00:00.000Z",
    };

    const schema = buildNewsArticleJsonLd({
      post,
      siteUrl: "https://rohkrissmkpluspnb.biz.id",
      description: "Ringkasan acara",
      imageUrl: "https://rohkrissmkpluspnb.biz.id/uploads/recap.jpg",
    });

    expect(schema["@type"]).toBe("NewsArticle");
    expect(schema.datePublished).toBe("2026-12-20T05:00:00.000Z");

    const serialized = serializeJsonLd(schema);
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script>");
  });
});

describe("Benefit undo endpoint RBAC contract", () => {
  it("blocks cross-origin and editor role, allows admin and passes qty", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);

    await expect(
      undoBenefitHandler(
        createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/benefits/konsumsi/claim", {
          method: "DELETE",
          headers: { host: "rohkris.id", origin: "https://evil.example" },
          params: { ticketId: "tkt-1", benefitKey: "konsumsi" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-editor");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    await expect(
      undoBenefitHandler(
        createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/benefits/konsumsi/claim", {
          method: "DELETE",
          headers: { host: "rohkris.id", origin: "https://rohkris.id" },
          params: { ticketId: "tkt-1", benefitKey: "konsumsi" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-admin");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("admin"));
    vi.mocked(ticketDataUtils.revokeBenefit).mockResolvedValueOnce({
      ok: true,
      claimedQty: 1,
      totalQty: 2,
      message: 'Penukaran kupon "Konsumsi" dikurangi -1 (terpakai 1/2).',
    });

    const res = await undoBenefitHandler(
      createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/benefits/konsumsi/claim", {
        method: "DELETE",
        headers: {
          host: "rohkris.id",
          origin: "https://rohkris.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({ qty: 1 }),
        params: { ticketId: "tkt-1", benefitKey: "konsumsi" },
      }),
    );

    expect(res.ok).toBe(true);
    expect(ticketDataUtils.revokeBenefit).toHaveBeenCalledWith("tkt-1", "konsumsi", 1);
  });
});

describe("Admin & Super Admin password reset endpoint contract", () => {
  it("blocks editor with 403, allows admin and super_admin, blocks self-reset & updates hash + revokes sessions", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);

    // Editor blocked with 403
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-editor");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor", "admin-editor"));
    await expect(
      resetAdminPasswordHandler(
        createTestEvent("https://rohkris.id/api/admin/admins/target-1/password", {
          method: "PATCH",
          headers: { host: "rohkris.id", origin: "https://rohkris.id" },
          params: { id: "target-1" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Admin cannot reset own password via this endpoint
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-utama");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("admin", "admin-utama"));
    const selfRes = await resetAdminPasswordHandler(
      createTestEvent("https://rohkris.id/api/admin/admins/admin-utama/password", {
        method: "PATCH",
        headers: {
          host: "rohkris.id",
          origin: "https://rohkris.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({ password: "new-password-1234" }),
        params: { id: "admin-utama" },
      }),
    );
    expect(selfRes.ok).toBe(false);

    // Valid reset by Admin updates hash and revokes target's sessions
    vi.mocked(dbUtils.queryOne)
      .mockResolvedValueOnce(makeMockAdmin("admin", "admin-utama"))
      .mockResolvedValueOnce({ id: "target-1", display_name: "Pengurus Editor" });
    vi.mocked(dbUtils.execute).mockResolvedValueOnce(1);

    const okRes = await resetAdminPasswordHandler(
      createTestEvent("https://rohkris.id/api/admin/admins/target-1/password", {
        method: "PATCH",
        headers: {
          host: "rohkris.id",
          origin: "https://rohkris.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({ password: "temporary-strong-pass-2026" }),
        params: { id: "target-1" },
      }),
    );
    expect(okRes.ok).toBe(true);
    expect(dbUtils.execute).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE admin_users SET password_hash"),
      expect.arrayContaining(["target-1"]),
    );
    expect(sessionUtils.destroyAllSessionsFor).toHaveBeenCalledWith("target-1");
  });
});

describe("Event duplication endpoint contract", () => {
  it("clones event as draft along with internal form definition and resets response_count to 0", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-editor");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));

    const executedCalls: Array<{ sql: string; params: unknown[] }> = [];
    const mockSourceEvent = makeSampleEvent();
    const mockSourceForm: EventFormRow = {
      id: "form-src-1",
      event_id: "evt-src-1",
      definition: JSON.stringify({ schemaVersion: 1, sections: [] }),
      definition_hash: "a".repeat(64),
      version: 4,
      revision: 9,
      question_count: 3,
      response_count: 42,
      quota: 100,
      collect_email: true,
      limit_one_per_email: true,
      allow_edit: false,
      send_confirmation: true,
      confirmation_message: "Terima kasih",
      consent_text: "Setuju",
      ticket_enabled: true,
      ticket_name_question_id: "q1",
      ticket_redemption_mode: "flexible",
      ticket_benefits_config: "[]",
      whatsapp_enabled: false,
      whatsapp_url: null,
      whatsapp_message: null,
      collective_enabled: true,
      registration_type: "both",
      collective_ticket_mode: "group_single",
      collective_max_participants: 20,
      collective_rep_phone_question_id: null,
      collective_participants_question_id: null,
      school_quota_enabled: true,
      school_quotas_config: "[]",
      created_by: "admin-1",
      updated_by: "admin-1",
      created_at: "2026-10-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    };

    vi.mocked(dbUtils.transaction).mockImplementationOnce(async (fn) => {
      const tx: dbUtils.TxConnection = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes("FROM events WHERE id = ?")) return [mockSourceEvent] as never[];
          if (sql.includes("FROM events WHERE slug = ?")) return [] as never[];
          if (sql.includes("FROM event_forms WHERE event_id = ?")) {
            return [mockSourceForm] as never[];
          }
          return [] as never[];
        }),
        execute: vi.fn(async (sql: string, params: readonly unknown[] = []) => {
          executedCalls.push({ sql, params: [...params] });
          return 1;
        }),
      };
      return fn(tx);
    });

    const res = await duplicateEventHandler(
      createTestEvent("https://rohkris.id/api/admin/events/evt-src-1/duplicate", {
        method: "POST",
        headers: { host: "rohkris.id", origin: "https://rohkris.id" },
        params: { id: "evt-src-1" },
      }),
    );

    expect(res.ok).toBe(true);
    expect(res.message).toContain("formulir internalnya");
    expect(executedCalls).toHaveLength(3);
    expect(executedCalls[0]!.sql).toContain("INSERT INTO `events`");
    expect(executedCalls[0]!.params).toContain("draft");
    expect(executedCalls[0]!.params).toContain("ibadah-natal-2026-salinan");
    expect(executedCalls[0]!.params).toContain("Salinan - Ibadah Natal 2026");
    expect(executedCalls[1]!.sql).toContain("INSERT INTO `event_forms`");
    expect(executedCalls[2]!.sql).toContain("INSERT INTO event_form_versions");
  });
});

describe("UI regression checks for gallery, roles, scan empty state, news, and filters", () => {
  it("verifies all UI fixes and enhancements are wired cleanly", () => {
    const rootDir = path.resolve(process.cwd());
    const galeriAdmin = readFileSync(path.join(rootDir, "app/pages/admin/galeri/index.vue"), "utf8");
    const aksiAdmin = readFileSync(path.join(rootDir, "app/components/admin/AksiAdmin.vue"), "utf8");
    const beritaDetail = readFileSync(path.join(rootDir, "app/pages/berita/[slug].vue"), "utf8");
    const kegiatanDetail = readFileSync(path.join(rootDir, "app/pages/kegiatan/[slug]/index.vue"), "utf8");
    const scanPage = readFileSync(path.join(rootDir, "app/pages/admin/kegiatan/[id]/scan.vue"), "utf8");
    const kegiatanAdmin = readFileSync(path.join(rootDir, "app/pages/admin/kegiatan/index.vue"), "utf8");
    const beritaAdmin = readFileSync(path.join(rootDir, "app/pages/admin/berita/index.vue"), "utf8");

    expect(galeriAdmin).toContain("item.media_type === 'image'");
    expect(galeriAdmin).toContain("filterType");
    expect(aksiAdmin).toContain("ROLE_OPTIONS");
    expect(aksiAdmin).toContain("/password");
    expect(beritaDetail).toContain("beritaTerkait");
    expect(beritaDetail).toContain("SiteEventCalendarShare");
    expect(beritaDetail).toContain("article-json-ld");
    expect(kegiatanDetail).toContain("event-json-ld");
    expect(scanPage).toContain("AdminKosongAdmin");
    expect(kegiatanAdmin).toContain(":can-delete=\"canDeleteEvent\"");
    expect(kegiatanAdmin).toContain("filterStatus");
    expect(beritaAdmin).toContain("filterStatus");
  });
});
