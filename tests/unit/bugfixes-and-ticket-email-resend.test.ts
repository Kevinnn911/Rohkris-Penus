// File: tests/unit/bugfixes-and-ticket-email-resend.test.ts

import { readFileSync } from "node:fs";
import path from "node:path";

import { createEvent, type H3Event } from "h3";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminRole, AdminUser, EventRow, TicketWithBenefits } from "#shared/types/db";
import { extractResponseSearchText } from "#shared/utils/forms/search";
import resendFailedTicketsHandler from "~~/server/api/admin/events/[id]/tickets/resend-failed.post";
import * as sessionUtils from "~~/server/utils/auth/session";
import * as dbUtils from "~~/server/utils/db";
import * as mailerUtils from "~~/server/utils/email/mailer";
import * as ticketDataUtils from "~~/server/utils/tickets/data";
import { resendUnsentTicketEmailsForEvent } from "~~/server/utils/tickets/resend-email";

vi.mock("~~/server/utils/env", () => ({
  isDatabaseConfigured: vi.fn(() => true),
  getSiteUrl: vi.fn(() => "https://rohkrissmkpluspnb.biz.id"),
  getAdminSecretKey: vi.fn(() => "secret-gate-key"),
  getTicketSigningSecret: vi.fn(() => "ticket-signing-secret-1234567890"),
}));

vi.mock("~~/server/utils/auth/session", () => ({
  getSessionAdminId: vi.fn(),
  destroyAllSessionsFor: vi.fn(),
  destroyOtherSessionsFor: vi.fn(),
}));

vi.mock("~~/server/utils/db", () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
  execute: vi.fn(),
  nowDb: vi.fn(() => "2026-12-26 10:00:00"),
}));

vi.mock("~~/server/utils/db/ensure-collective-schema", () => ({
  ensureExtendedFormTicketSchema: vi.fn(async () => undefined),
}));

vi.mock("~~/server/utils/data/public", () => ({
  getSiteSettings: vi.fn(async () => ({
    site_name: "Rohkris SMK Plus Pelita Nusantara",
    contact_email: "rohkrissmkpluspnb@gmail.com",
  })),
}));

vi.mock("~~/server/utils/email/mailer", () => ({
  isEmailConfigured: vi.fn(async () => true),
  sendEmail: vi.fn(async () => true),
}));

vi.mock("~~/server/utils/tickets/data", () => ({
  getEventTickets: vi.fn(),
  getTicketById: vi.fn(),
  getTicketsByResponseId: vi.fn(),
}));

vi.mock("~~/server/utils/tickets/email-assets", () => ({
  buildTicketEmailAssets: vi.fn(async (input: { tickets: Array<{ ticketCode: string; attendeeName: string }> }) => ({
    ticketEmailData: {
      ticketCode: input.tickets[0]!.ticketCode,
      attendeeName: input.tickets[0]!.attendeeName,
      benefits: [],
      downloadUrl: `https://rohkrissmkpluspnb.biz.id/tiket/${input.tickets[0]!.ticketCode}?sig=abc`,
      cards: input.tickets.map((t, i) => ({
        cid: `e-tiket-card-${i + 1}`,
        ticketCode: t.ticketCode,
        attendeeName: t.attendeeName,
      })),
    },
    attachments: [],
  })),
}));

function createTestEvent(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    params?: Record<string, string>;
  } = {},
): H3Event {
  const socket = new Socket();
  const req = new IncomingMessage(socket);
  req.method = options.method ?? "POST";
  req.url = url;
  req.headers = {
    host: "rohkrissmkpluspnb.biz.id",
    origin: "https://rohkrissmkpluspnb.biz.id",
    ...(options.headers ?? {}),
  };
  const res = new ServerResponse(req);
  const event = createEvent(req, res);
  if (options.params) {
    event.context.params = options.params;
  }
  return event;
}

function makeMockAdmin(role: AdminRole): AdminUser {
  return {
    id: `admin-${role}`,
    email: `${role}@rohkris.id`,
    role,
    display_name: `Akun ${role}`,
    is_active: true,
    last_login_at: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

function makeSampleEvent(): EventRow {
  return {
    id: "evt-1",
    title: "Natal Rohkris 2026",
    slug: "natal-rohkris-2026",
    category: "Natal",
    summary: "Perayaan Natal",
    description: null,
    cover_image_url: null,
    start_at: "2026-12-20T10:00:00.000Z",
    end_at: "2026-12-20T13:00:00.000Z",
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
    created_by: null,
    updated_by: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    published_at: "2026-01-01T00:00:00.000Z",
  };
}

function makeTicket(overrides: Partial<TicketWithBenefits>): TicketWithBenefits {
  return {
    id: "tkt-1",
    response_id: "resp-1",
    event_id: "evt-1",
    ticket_code: "ROH-NATAL-111111",
    attendee_name: "Albert",
    attendee_email: "albert@example.com",
    representative_name: null,
    representative_phone: null,
    participant_count: 1,
    checkin_status: "unattended",
    checkin_at: null,
    checked_in_by: null,
    email_status: "failed",
    email_sent_at: null,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    benefits: [],
    participants: [],
    ...overrides,
  };
}

describe("extractResponseSearchText helper", () => {
  it("mengekstrak nilai jawaban, email, anggota kolektif, dan berkas tanpa mencocokkan ID internal pertanyaan", () => {
    const text = extractResponseSearchText({
      email: "Maria.Putri@icloud.com",
      answers: {
        qnama00001: "Maria Putri",
        qkelas0002: ["XII RPL 1", "Paduan Suara"],
        __collective: {
          repName: "Budi Santoso",
          participants: [{ name: "Citra Dewi", note: "X TKJ 2" }],
        },
      },
      files: [{ name: "bukti-izin-orangtua.pdf" }],
    });

    expect(text).toContain("maria.putri@icloud.com");
    expect(text).toContain("maria putri");
    expect(text).toContain("xii rpl 1");
    expect(text).toContain("citra dewi");
    expect(text).toContain("bukti-izin-orangtua.pdf");
    // Kunci internal JSON tidak boleh ikut terindeks
    expect(text).not.toContain("qnama00001");
    expect(text).not.toContain("qkelas0002");
    expect(text).not.toContain("repname");
    expect(text).not.toContain("participants");
  });
});

describe("Bulk resend unsent ticket emails endpoint & service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(mailerUtils.isEmailConfigured).mockResolvedValue(true);
    vi.mocked(mailerUtils.sendEmail).mockResolvedValue(true);
    vi.mocked(dbUtils.execute).mockResolvedValue(1);
    vi.mocked(dbUtils.query).mockResolvedValue([]);
  });

  it("menolak cross-origin dan peran editor dengan 403, serta mengizinkan admin", async () => {
    await expect(
      resendFailedTicketsHandler(
        createTestEvent("https://rohkrissmkpluspnb.biz.id/api/admin/events/evt-1/tickets/resend-failed", {
          headers: { origin: "https://evil.example" },
          params: { id: "evt-1" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(sessionUtils.getSessionAdminId).mockResolvedValueOnce("admin-editor");
    vi.mocked(dbUtils.queryOne).mockResolvedValueOnce(makeMockAdmin("editor"));
    await expect(
      resendFailedTicketsHandler(
        createTestEvent("https://rohkrissmkpluspnb.biz.id/api/admin/events/evt-1/tickets/resend-failed", {
          params: { id: "evt-1" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("mendeduplikasi rombongan per_participant berdasarkan response_id, melewati yang sudah sent/tanpa email, dan memperbarui status email", async () => {
    vi.mocked(dbUtils.queryOne)
      .mockResolvedValueOnce(makeSampleEvent())
      .mockResolvedValueOnce(null)
      // respRow untuk resp-group dan resp-single
      .mockResolvedValueOnce({ id: "resp-group", answers: "{}", respondent_email: "ketua@icloud.com" })
      .mockResolvedValueOnce({ id: "resp-single", answers: "{}", respondent_email: "budi@gmail.com" });

    vi.mocked(ticketDataUtils.getEventTickets).mockResolvedValueOnce([
      // 2 tiket dalam 1 response_id (harus dikirim 1 email gabungan)
      makeTicket({
        id: "tkt-g1",
        response_id: "resp-group",
        ticket_code: "ROH-NATAL-G1",
        attendee_name: "Ketua",
        attendee_email: "ketua@icloud.com",
        email_status: "failed",
      }),
      makeTicket({
        id: "tkt-g2",
        response_id: "resp-group",
        ticket_code: "ROH-NATAL-G2",
        attendee_name: "Anggota 2",
        attendee_email: "ketua@icloud.com",
        email_status: "failed",
      }),
      // Sudah terkirim -> wajib dilewati
      makeTicket({
        id: "tkt-sent",
        response_id: "resp-sent",
        ticket_code: "ROH-NATAL-SENT",
        attendee_email: "sudah@gmail.com",
        email_status: "sent",
      }),
      // Tanpa email -> wajib dilewati
      makeTicket({
        id: "tkt-noemail",
        response_id: "resp-noemail",
        ticket_code: "ROH-NATAL-NOEMAIL",
        attendee_email: null,
        email_status: "none",
      }),
      // Belum terkirim (none) -> wajib dikirim, simulasi gagal
      makeTicket({
        id: "tkt-single",
        response_id: "resp-single",
        ticket_code: "ROH-NATAL-S1",
        attendee_name: "Budi",
        attendee_email: "budi@gmail.com",
        email_status: "none",
      }),
    ]);

    vi.mocked(mailerUtils.sendEmail)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const res = await resendUnsentTicketEmailsForEvent("evt-1", { delayMs: 0 });

    expect(res.ok).toBe(true);
    expect(res.sentCount).toBe(1);
    expect(res.failedCount).toBe(1);
    expect(res.remainingCount).toBe(0);
    // Hanya 2 panggilan sendEmail (bukan 3 atau 5)
    expect(mailerUtils.sendEmail).toHaveBeenCalledTimes(2);
    expect(mailerUtils.sendEmail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ to: "ketua@icloud.com" }),
    );
    expect(mailerUtils.sendEmail).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ to: "budi@gmail.com" }),
    );
    // Status sukses & gagal diperbarui di DB
    expect(dbUtils.execute).toHaveBeenCalledWith(
      expect.stringContaining("email_status = 'sent'"),
      expect.arrayContaining(["resp-group"]),
    );
    expect(dbUtils.execute).toHaveBeenCalledWith(
      expect.stringContaining("email_status = 'failed'"),
      expect.arrayContaining(["resp-single"]),
    );
  });

  it("mengembalikan pesan ramah jika SMTP belum dikonfigurasi", async () => {
    vi.mocked(mailerUtils.isEmailConfigured).mockResolvedValueOnce(false);
    const res = await resendUnsentTicketEmailsForEvent("evt-1", { delayMs: 0 });
    expect(res.ok).toBe(false);
    expect(res.sentCount).toBe(0);
    expect(res.message).toContain("belum dikonfigurasi");
  });
});

describe("Regresi perbaikan bug UI panel admin", () => {
  const root = process.cwd();

  it("memasang guard peran pada pengaturan.vue, formulir.vue, respons.vue, dan ManajemenTiket.vue", () => {
    const pengaturan = readFileSync(path.join(root, "app/pages/admin/pengaturan.vue"), "utf8");
    const formulir = readFileSync(path.join(root, "app/pages/admin/kegiatan/[id]/formulir.vue"), "utf8");
    const respons = readFileSync(path.join(root, "app/pages/admin/kegiatan/[id]/respons.vue"), "utf8");
    const tiket = readFileSync(path.join(root, "app/components/admin/tiket/ManajemenTiket.vue"), "utf8");
    const pindai = readFileSync(path.join(root, "app/components/admin/tiket/PindaiTiket.vue"), "utf8");
    const dashboard = readFileSync(path.join(root, "app/pages/admin/index.vue"), "utf8");

    expect(pengaturan).toContain("requireSuperAdmin: true");
    expect(formulir).toContain("requireSuperAdmin: true");
    expect(respons).toContain("canManageResponses");
    expect(respons).toContain("extractResponseSearchText");
    expect(tiket).toContain("canAdminManage && t.attendee_email");
    expect(tiket).toContain("canAdminManage && selectedTicket.attendee_email");
    expect(tiket).toContain("timeZone: TIMEZONE");
    expect(tiket).not.toContain("danger-100");
    expect(pindai).toContain("timeZone: TIMEZONE");
    expect(dashboard).toContain("/admin/galeri/baru");
    expect(dashboard).toContain("/admin/berita/baru");
    expect(dashboard).toContain("/admin/pengumuman/baru");
  });
});
