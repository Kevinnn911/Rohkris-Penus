// File: tests/unit/operational-enhancements.test.ts

import { readFileSync } from "node:fs";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import path from "node:path";

import { createEvent, type H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminUser, EventFormRow, EventRow, TicketWithBenefits } from "#shared/types/db";
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  escapeIcsText,
  formatCalendarUtcTimestamp,
  icsFileName,
  resolveCalendarRange,
} from "#shared/utils/calendar";
import {
  buildTicketWhatsappMessage,
  toWhatsappMessageUrl,
} from "#shared/utils/forms/collective";
import undoMemberCheckinHandler from "~~/server/api/admin/tickets/[ticketId]/members/[memberId]/checkin.delete";
import undoTicketCheckinHandler from "~~/server/api/admin/tickets/[ticketId]/checkin.delete";
import changePasswordHandler from "~~/server/api/auth/password.post";
import healthHandler from "~~/server/api/health.get";
import ticketCsvRouteHandler from "~~/server/routes/admin/kegiatan/[id]/tiket/csv.get";
import { isNoStorePath } from "~~/server/utils/auth/csrf";
import { hashPassword } from "~~/server/utils/auth/password";
import * as sessionUtils from "~~/server/utils/auth/session";
import * as dbUtils from "~~/server/utils/db";
import * as envUtils from "~~/server/utils/env";
import { buildTicketsCsv, ticketsCsvFileName } from "~~/server/utils/tickets/csv";
import * as ticketDataUtils from "~~/server/utils/tickets/data";

vi.mock("~~/server/utils/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/auth/session")>();
  return {
    ...actual,
    getSessionAdminId: vi.fn(actual.getSessionAdminId),
    isLoginThrottled: vi.fn().mockResolvedValue(false),
    recordLoginAttempt: vi.fn().mockResolvedValue(undefined),
    destroyOtherSessionsFor: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("~~/server/utils/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~~/server/utils/db")>();
  return {
    ...actual,
    queryOne: vi.fn(actual.queryOne),
    query: vi.fn(actual.query),
    execute: vi.fn(actual.execute),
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
    getEventTickets: vi.fn(actual.getEventTickets),
    revokeCheckin: vi.fn(actual.revokeCheckin),
    revokeParticipantCheckin: vi.fn(actual.revokeParticipantCheckin),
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

function makeSampleTickets(): TicketWithBenefits[] {
  return [
    {
      id: "tkt-2",
      response_id: "resp-2",
      event_id: "evt-1",
      ticket_code: "ROH-NATAL-222222",
      attendee_name: "=CMD('evil')",
      attendee_email: "pj@sekolah.id",
      representative_name: "Ibu Sari",
      representative_phone: "0812-3456-7890",
      attendee_phone: "0812-3456-7890",
      attendee_org: "SMK Penus",
      participant_count: 2,
      checkin_status: "unattended",
      checkin_at: null,
      checked_in_by: null,
      checked_in_by_name: null,
      created_at: "2026-12-10T02:00:00.000Z",
      updated_at: "2026-12-10T02:00:00.000Z",
      participants: [
        {
          id: "m-1",
          ticket_id: "tkt-2",
          sort_order: 1,
          participant_name: "Andi",
          participant_note: "XI RPL",
          checkin_status: "attended",
          checkin_at: "2026-12-19T03:00:00.000Z",
          checked_in_by: "admin-1",
          created_at: "2026-12-10T02:00:00.000Z",
        },
        {
          id: "m-2",
          ticket_id: "tkt-2",
          sort_order: 2,
          participant_name: "Budi",
          participant_note: null,
          checkin_status: "unattended",
          checkin_at: null,
          checked_in_by: null,
          created_at: "2026-12-10T02:00:00.000Z",
        },
      ],
      benefits: [
        {
          id: "b-2",
          ticket_id: "tkt-2",
          benefit_key: "konsumsi",
          benefit_name: "Konsumsi",
          total_qty: 2,
          claimed_qty: 1,
          status: "unclaimed",
          claimed_at: null,
          claimed_by: null,
          created_at: "2026-12-10T02:00:00.000Z",
        },
      ],
    },
    {
      id: "tkt-1",
      response_id: "resp-1",
      event_id: "evt-1",
      ticket_code: "ROH-NATAL-111111",
      attendee_name: "Yohanes Pratama",
      attendee_email: "yohanes@sekolah.id",
      representative_name: null,
      representative_phone: null,
      attendee_phone: "085712345678",
      attendee_org: "XII TKJ",
      participant_count: 1,
      checkin_status: "attended",
      checkin_at: "2026-12-19T03:15:00.000Z",
      checked_in_by: "admin-1",
      checked_in_by_name: "Panitia Meja 1",
      created_at: "2026-12-09T02:00:00.000Z",
      updated_at: "2026-12-19T03:15:00.000Z",
      participants: [],
      benefits: [
        {
          id: "b-1",
          ticket_id: "tkt-1",
          benefit_key: "konsumsi",
          benefit_name: "Konsumsi",
          total_qty: 1,
          claimed_qty: 1,
          status: "claimed",
          claimed_at: "2026-12-19T03:16:00.000Z",
          claimed_by: "admin-1",
          created_at: "2026-12-09T02:00:00.000Z",
        },
      ],
    },
  ];
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("LayarSelesai CSS color fix & UI wiring regression", () => {
  it("replaces undefined text-crimson-* classes with text-danger-700 and wires calendar/share & admin akun", () => {
    const rootDir = path.resolve(process.cwd());
    const layarSelesai = readFileSync(
      path.join(rootDir, "app/components/formulir/LayarSelesai.vue"),
      "utf8",
    );
    const detailKegiatan = readFileSync(
      path.join(rootDir, "app/pages/kegiatan/[slug]/index.vue"),
      "utf8",
    );
    const adminLayout = readFileSync(path.join(rootDir, "app/layouts/admin.vue"), "utf8");
    const adminAkun = readFileSync(path.join(rootDir, "app/pages/admin/akun.vue"), "utf8");
    const mainCss = readFileSync(path.join(rootDir, "app/assets/css/main.css"), "utf8");
    const adminEventsPage = readFileSync(
      path.join(rootDir, "app/pages/admin/kegiatan/index.vue"),
      "utf8",
    );
    const aksiEvent = readFileSync(
      path.join(rootDir, "app/components/admin/AksiEvent.vue"),
      "utf8",
    );

    expect(layarSelesai).not.toContain("crimson-");
    expect(layarSelesai).toContain("text-danger-700");
    expect(layarSelesai).toContain("SiteEventCalendarShare");
    expect(detailKegiatan).toContain("SiteEventCalendarShare");
    expect(adminLayout).toContain("/admin/akun");
    expect(adminAkun).toContain("AdminFormGantiSandi");
    expect(mainCss).toContain("scrollbar-width: none;");
    expect(mainCss).toContain("*::-webkit-scrollbar");
    expect(adminEventsPage).not.toContain("min-w-[66rem]");
    expect(adminEventsPage).not.toContain("min-w-[25rem]");
    expect(aksiEvent).toContain("flex-nowrap");
  });
});

describe("Tickets presensi & benefit CSV builder", () => {
  it("builds UTF-8 BOM CSV with formula-injection protection, partial attendance, and dynamic kupon columns", () => {
    const csv = buildTicketsCsv(makeSampleTickets(), { delimiter: "," });
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Kode Tiket,Nama Peserta,Jenis Tiket");
    expect(csv).toContain("Kupon: Konsumsi");
    // Formula neutralization for =CMD('evil')
    expect(csv).toContain("'=CMD('evil')");
    // Partial group attendance & individual attendance
    expect(csv).toContain("Sebagian (1/2)");
    expect(csv).toContain("1. Andi (XI RPL) [Hadir]");
    expect(csv).toContain("2. Budi [Belum]");
    expect(csv).toContain("1/2");
    expect(csv).toContain("Ditukar");
    expect(csv).toContain("Panitia Meja 1");

    const semiCsv = buildTicketsCsv(makeSampleTickets(), { delimiter: ";" });
    expect(semiCsv).toContain("Kode Tiket;Nama Peserta;Jenis Tiket");
  });

  it("generates sanitized presensi CSV filename in WIB", () => {
    const name = ticketsCsvFileName("Natal 2026 / Penus!!", new Date("2026-12-21T02:00:00.000Z"));
    expect(name).toBe("presensi-atal2026enus-20261221.csv");
    expect(ticketsCsvFileName("natal-bersama-2026", new Date("2026-12-21T02:00:00.000Z"))).toBe(
      "presensi-natal-bersama-2026-20261221.csv",
    );
  });
});

describe("WhatsApp ticket share helpers", () => {
  it("normalizes Indonesian phone numbers and appends encoded message", () => {
    const url = toWhatsappMessageUrl("0812-3456-7890", "Halo Peserta\nKode: ROH-1");
    expect(url).toBe("https://wa.me/6281234567890?text=Halo%20Peserta%0AKode%3A%20ROH-1");
    expect(toWhatsappMessageUrl("123", "Halo")).toBeNull();
  });

  it("formats official E-Tiket WhatsApp message with event details and URL", () => {
    const msg = buildTicketWhatsappMessage({
      attendeeName: "Yohanes",
      eventTitle: "Perayaan Natal 2026",
      ticketCode: "ROH-NATAL-7X9B2C",
      ticketUrl: "https://rohkrissmkpluspnb.biz.id/tiket/ROH-NATAL-7X9B2C?sig=abc",
      eventDate: "Sabtu, 19 Desember 2026",
      eventLocation: "Aula SMK Plus Pelita Nusantara",
      participantCount: 3,
    });
    expect(msg).toContain("Halo Yohanes,");
    expect(msg).toContain("*Perayaan Natal 2026*");
    expect(msg).toContain("ROH-NATAL-7X9B2C");
    expect(msg).toContain("Jumlah Peserta: 3 orang");
    expect(msg).toContain("https://rohkrissmkpluspnb.biz.id/tiket/ROH-NATAL-7X9B2C?sig=abc");
  });
});

describe("Calendar URL and RFC 5545 .ics helpers", () => {
  it("resolves range with default 2-hour fallback when endAt is missing or invalid", () => {
    expect(resolveCalendarRange(null)).toBeNull();
    expect(resolveCalendarRange("not-a-date")).toBeNull();

    const fallback = resolveCalendarRange("2026-12-25T03:00:00.000Z", null);
    expect(fallback).not.toBeNull();
    expect(formatCalendarUtcTimestamp(fallback!.start)).toBe("20261225T030000Z");
    expect(formatCalendarUtcTimestamp(fallback!.end)).toBe("20261225T050000Z");

    const reversed = resolveCalendarRange("2026-12-25T03:00:00.000Z", "2026-12-25T02:00:00.000Z");
    expect(formatCalendarUtcTimestamp(reversed!.end)).toBe("20261225T050000Z");
  });

  it("builds valid Google Calendar URL and RFC 5545 .ics payload", () => {
    const input = {
      title: "Ibadah Natal, Rohkris; 2026",
      startAt: "2026-12-25T03:00:00.000Z",
      endAt: "2026-12-25T06:00:00.000Z",
      location: "Aula SMK, Bogor",
      description: "Baris 1\nBaris 2",
      url: "https://rohkrissmkpluspnb.biz.id/kegiatan/natal-2026",
    };

    const gcal = buildGoogleCalendarUrl(input);
    expect(gcal).toContain("https://calendar.google.com/calendar/render?");
    expect(gcal).toContain("action=TEMPLATE");
    expect(gcal).toContain("dates=20261225T030000Z%2F20261225T060000Z");

    const ics = buildIcsContent(input, {
      uid: "natal-2026",
      now: new Date("2026-12-21T01:00:00.000Z"),
    });
    expect(ics).not.toBeNull();
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20261225T030000Z\r\n");
    expect(ics).toContain("DTEND:20261225T060000Z\r\n");
    expect(ics).toContain("SUMMARY:Ibadah Natal\\, Rohkris\\; 2026\r\n");
    expect(ics).toContain("LOCATION:Aula SMK\\, Bogor\r\n");
    expect(ics).toContain("DESCRIPTION:Baris 1\\nBaris 2");
    expect(ics).toContain("END:VEVENT\r\nEND:VCALENDAR\r\n");

    expect(escapeIcsText("a\\b;c,d\ne")).toBe("a\\\\b\\;c\\,d\\ne");
    expect(icsFileName("Ibadah Natal 2026!")).toBe("kegiatan-ibadah-natal-2026.ics");
  });
});

describe("Health endpoint contract (/api/health)", () => {
  it("marks /api/health as no-store and returns 503/200 accurately without leaking DB internals", async () => {
    expect(isNoStorePath("/api/health")).toBe(true);

    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValueOnce(false);
    const unconfEv = createTestEvent("https://rohkris.id/api/health");
    const unconfRes = await healthHandler(unconfEv);
    expect(unconfEv.node.res.statusCode).toBe(503);
    expect(unconfRes.ok).toBe(false);
    expect(unconfRes.status).toBe("unconfigured");

    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValueOnce(true);
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce({ ok: 1 });
    const okEv = createTestEvent("https://rohkris.id/api/health");
    const okRes = await healthHandler(okEv);
    expect(okEv.node.res.statusCode).toBe(200);
    expect(okRes.ok).toBe(true);
    expect(okRes.database).toBe("ok");
    expect(okEv.node.res.getHeader("cache-control")).toBe("no-store, max-age=0");

    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValueOnce(true);
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(dbUtils.queryOne).mockRejectedValueOnce(
      new Error("Access denied for user 'secret_db_user'@'10.0.0.5'"),
    );
    const errEv = createTestEvent("https://rohkris.id/api/health");
    const errRes = await healthHandler(errEv);
    expect(errEv.node.res.statusCode).toBe(503);
    expect(errRes.ok).toBe(false);
    expect(errRes.status).toBe("degraded");
    expect(JSON.stringify(errRes)).not.toContain("secret_db_user");
    errSpy.mockRestore();
  });
});

describe("Admin self-password change API contract (/api/auth/password)", () => {
  it("enforces CSRF, auth, validation, current password check, and revokes other sessions", async () => {
    const crossEvent = createTestEvent("https://rohkris.id/api/auth/password", {
      method: "POST",
      headers: { host: "rohkris.id", origin: "https://evil.example" },
    });
    await expect(changePasswordHandler(crossEvent)).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValueOnce(null);
    const unauthEvent = createTestEvent("https://rohkris.id/api/auth/password", {
      method: "POST",
      headers: { host: "rohkris.id", origin: "https://rohkris.id" },
    });
    await expect(changePasswordHandler(unauthEvent)).rejects.toMatchObject({ statusCode: 401 });

    // Validation failure: mismatch confirmation
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-editor");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    const mismatchEvent = createTestEvent("https://rohkris.id/api/auth/password", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        current_password: "old-password-123",
        new_password: "new-strong-password-456",
        confirm_password: "different-password-789",
      }),
    });
    const mismatchRes = await changePasswordHandler(mismatchEvent);
    expect(mismatchRes.ok).toBe(false);

    // Wrong current password
    const currentHash = await hashPassword("old-password-123");
    vi.mocked(dbUtils.queryOne)
      .mockResolvedValueOnce(makeMockAdmin("editor"))
      .mockResolvedValueOnce({ password_hash: currentHash });
    const wrongEvent = createTestEvent("https://rohkris.id/api/auth/password", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        current_password: "wrong-password-123",
        new_password: "new-strong-password-456",
        confirm_password: "new-strong-password-456",
      }),
    });
    const wrongRes = await changePasswordHandler(wrongEvent);
    expect(wrongRes.ok).toBe(false);
    expect(sessionUtils.recordLoginAttempt).toHaveBeenCalledWith(
      "editor@rohkris.id",
      expect.any(String),
      false,
    );

    // Valid password change
    vi.mocked(dbUtils.queryOne)
      .mockResolvedValueOnce(makeMockAdmin("editor"))
      .mockResolvedValueOnce({ password_hash: currentHash });
    vi.mocked(dbUtils.execute).mockResolvedValueOnce(1);
    const okEvent = createTestEvent("https://rohkris.id/api/auth/password", {
      method: "POST",
      headers: {
        host: "rohkris.id",
        origin: "https://rohkris.id",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        current_password: "old-password-123",
        new_password: "new-strong-password-456",
        confirm_password: "new-strong-password-456",
      }),
    });
    const okRes = await changePasswordHandler(okEvent);
    expect(okRes.ok).toBe(true);
    expect(dbUtils.execute).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE admin_users SET password_hash"),
      expect.arrayContaining(["admin-editor"]),
    );
    expect(sessionUtils.destroyOtherSessionsFor).toHaveBeenCalledWith(okEvent, "admin-editor");
  });
});

describe("Undo check-in & presensi CSV RBAC enforcement", () => {
  it("blocks editor and unauthenticated access on undo check-in endpoints and allows admin", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);

    // Cross-origin rejected
    await expect(
      undoTicketCheckinHandler(
        createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/checkin", {
          method: "DELETE",
          headers: { host: "rohkris.id", origin: "https://evil.example" },
          params: { ticketId: "tkt-1" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Editor rejected with 403 on both ticket and member undo
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-editor");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    await expect(
      undoTicketCheckinHandler(
        createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/checkin", {
          method: "DELETE",
          headers: { host: "rohkris.id", origin: "https://rohkris.id" },
          params: { ticketId: "tkt-1" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    await expect(
      undoMemberCheckinHandler(
        createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/members/m-1/checkin", {
          method: "DELETE",
          headers: { host: "rohkris.id", origin: "https://rohkris.id" },
          params: { ticketId: "tkt-1", memberId: "m-1" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Admin succeeds on ticket undo & member undo
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-admin");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("admin"));
    vi.mocked(ticketDataUtils.revokeCheckin).mockResolvedValueOnce({
      ok: true,
      message: "Presensi peserta berhasil dibatalkan.",
    });
    const res1 = await undoTicketCheckinHandler(
      createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/checkin", {
        method: "DELETE",
        headers: { host: "rohkris.id", origin: "https://rohkris.id" },
        params: { ticketId: "tkt-1" },
      }),
    );
    expect(res1.ok).toBe(true);

    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("super_admin"));
    vi.mocked(ticketDataUtils.revokeParticipantCheckin).mockResolvedValueOnce({
      ok: true,
      message: "Presensi Andi berhasil dibatalkan.",
    });
    const res2 = await undoMemberCheckinHandler(
      createTestEvent("https://rohkris.id/api/admin/tickets/tkt-1/members/m-1/checkin", {
        method: "DELETE",
        headers: { host: "rohkris.id", origin: "https://rohkris.id" },
        params: { ticketId: "tkt-1", memberId: "m-1" },
      }),
    );
    expect(res2.ok).toBe(true);
  });

  it("blocks editor with 404 on presensi CSV route and exports CSV with BOM for admin", async () => {
    vi.mocked(envUtils.isDatabaseConfigured).mockReturnValue(true);
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-editor");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));

    const editorEv = createTestEvent("https://rohkris.id/admin/kegiatan/evt-1/tiket/csv", {
      params: { id: "evt-1" },
    });
    await ticketCsvRouteHandler(editorEv);
    expect(editorEv.node.res.statusCode).toBe(404);

    // Admin allowed
    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValue("admin-admin");
    vi.mocked(dbUtils.queryOne)
      .mockResolvedValueOnce(makeMockAdmin("admin"))
      .mockResolvedValueOnce({
        id: "evt-1",
        slug: "natal-2026",
        title: "Natal 2026",
      } as EventRow)
      .mockResolvedValueOnce({
        id: "form-1",
        event_id: "evt-1",
      } as EventFormRow);
    vi.mocked(ticketDataUtils.getEventTickets).mockResolvedValueOnce(makeSampleTickets());

    const adminEv = createTestEvent(
      "https://rohkris.id/admin/kegiatan/evt-1/tiket/csv?pemisah=titikkoma",
      { params: { id: "evt-1" } },
    );
    const body = await ticketCsvRouteHandler(adminEv);
    expect(adminEv.node.res.statusCode).toBe(200);
    expect(adminEv.node.res.getHeader("content-type")).toBe("text/csv; charset=utf-8");
    expect(String(adminEv.node.res.getHeader("content-disposition"))).toContain("presensi-natal-2026-");
    expect(String(body)).toContain("ROH-NATAL-111111");
  });
});
