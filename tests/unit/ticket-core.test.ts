// File: tests/unit/ticket-core.test.ts

import { createHmac } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_FORM_SETTINGS, formSettingsSchema } from "#shared/utils/forms/definition-schema";
import type { FormDefinition } from "#shared/types/forms";
import {
  CODE128_QUIET_MODULES,
  type Code128Segment,
  decodeCode128FromRgba,
  encodeCode128B,
} from "#shared/utils/tickets/code128";
import { encodeRgbaToPng, renderBarcode1dPng, renderPopArtStripPng } from "~~/server/utils/tickets/png";
import { buildQrPayload, generateQrDataUrl, generateQrSvg } from "~~/server/utils/tickets/qr";
import { decodeTicketFromImageData } from "#shared/utils/tickets/scanner-client";
import {
  syncCollectiveTicketsForEventInTx,
  syncEventTicketBenefitsInTx,
} from "~~/server/utils/tickets/sync";
import {
  MAX_ATTENDEE_NAME_LENGTH,
  MAX_BENEFIT_KEY_LENGTH,
  MAX_BENEFIT_NAME_LENGTH,
  buildPublicTicketUrl,
  generateTicketCode,
  parseBenefitsConfig,
  parseScannedTicketCode,
  resolveAttendeeName,
  resolveAttendeeOrg,
  resolveAttendeePhone,
  signResponseGroupToken,
  signTicketCode,
  verifyResponseGroupSignature,
  verifyScannedQrSignature,
  verifyTicketSignature,
} from "~~/server/utils/tickets/ticket-code";
import {
  extractTicketDateParts,
  generateBarcodeBars,
  slugifyBenefitKey,
} from "#shared/utils/tickets/visual";

/**
 * Helper uji untuk menggambar deretan segmen Code-128B ke buffer RGBA.
 */
function rasterizeBarcodeHorizontal(
  segments: readonly Code128Segment[],
  modulePx = 3,
  height = 80,
  reversed = false,
): { data: Uint8ClampedArray; width: number; height: number } {
  const ordered = reversed ? [...segments].reverse() : segments;
  const totalModules = ordered.reduce((sum, s) => sum + s.weight, 0);
  const width = totalModules * modulePx;
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255);

  let cursorX = 0;
  for (const seg of ordered) {
    const wPx = seg.weight * modulePx;
    if (seg.dark) {
      for (let y = 6; y < height - 6; y += 1) {
        let idx = (y * width + cursorX) * 4;
        for (let x = 0; x < wPx; x += 1) {
          data[idx] = 13;
          data[idx + 1] = 13;
          data[idx + 2] = 15;
          data[idx + 3] = 255;
          idx += 4;
        }
      }
    }
    cursorX += wPx;
  }

  return { data, width, height };
}

function rotateRgba90Clockwise(src: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}): { data: Uint8ClampedArray; width: number; height: number } {
  const dstW = src.height;
  const dstH = src.width;
  const out = new Uint8ClampedArray(dstW * dstH * 4);

  for (let y = 0; y < src.height; y += 1) {
    for (let x = 0; x < src.width; x += 1) {
      const dstX = src.height - 1 - y;
      const dstY = x;
      const srcIdx = (y * src.width + x) * 4;
      const dstIdx = (dstY * dstW + dstX) * 4;
      out[dstIdx] = src.data[srcIdx]!;
      out[dstIdx + 1] = src.data[srcIdx + 1]!;
      out[dstIdx + 2] = src.data[srcIdx + 2]!;
      out[dstIdx + 3] = src.data[srcIdx + 3]!;
    }
  }

  return { data: out, width: dstW, height: dstH };
}

const TEST_ADMIN_SECRET = "test-ticket-hmac-secret-0000-000000000001";
let previousAdminSecret: string | undefined;

beforeAll(() => {
  previousAdminSecret = process.env.ADMIN_SECRET_KEY;
  process.env.ADMIN_SECRET_KEY = TEST_ADMIN_SECRET;
});

beforeEach(() => {
  process.env.ADMIN_SECRET_KEY = TEST_ADMIN_SECRET;
});

afterAll(() => {
  if (previousAdminSecret === undefined) {
    delete process.env.ADMIN_SECRET_KEY;
  } else {
    process.env.ADMIN_SECRET_KEY = previousAdminSecret;
  }
});

describe("Ticket Code & Security", () => {
  it("menghasilkan kode tiket dengan format ROH-<SLUG>-<6_CHARS>", () => {
    const code = generateTicketCode("ibadah-natal");
    expect(code).toMatch(/^ROH-IBADA-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);

    const fallbackCode = generateTicketCode("!@#$%");
    expect(fallbackCode).toMatch(/^ROH-EVT-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
  });

  it("menghasilkan dan memverifikasi HMAC signature tiket serta token grup rombongan", () => {
    const code = "ROH-NATAL-7X9B2C";
    const sig1 = signTicketCode(code);
    const sig2 = signTicketCode(code);
    expect(sig1).toHaveLength(16);
    expect(sig1).toBe(sig2);
    expect(verifyTicketSignature(code, sig1)).toBe(true);
    expect(verifyTicketSignature(code.toLowerCase(), sig1.toUpperCase())).toBe(true);
    expect(verifyTicketSignature(code, "0000000000000000")).toBe(false);
    expect(verifyTicketSignature(code, "")).toBe(false);

    const sigOther = signTicketCode("ROH-NATAL-999999");
    expect(sigOther).not.toBe(sig1);

    const groupSig = signResponseGroupToken("resp-123");
    expect(verifyResponseGroupSignature("resp-123", groupSig)).toBe(true);
    expect(verifyResponseGroupSignature("resp-lain", groupSig)).toBe(false);

    const singleUrl = buildPublicTicketUrl("https://rohkrissmkpluspnb.biz.id/", code);
    expect(singleUrl).toBe(`https://rohkrissmkpluspnb.biz.id/tiket/${code}?sig=${sig1}`);

    const groupUrl = buildPublicTicketUrl("https://rohkrissmkpluspnb.biz.id", code, {
      responseId: "resp-123",
      includeGroupAll: true,
    });
    expect(groupUrl).toContain(`/tiket/${code}?`);
    expect(groupUrl).toContain(`sig=${sig1}`);
    expect(groupUrl).toContain("all=1");
    expect(groupUrl).toContain(`rsig=${groupSig}`);
  });

  it("memverifikasi HMAC signature pada payload QR dan menolak payload palsu", () => {
    const code = "ROH-NATAL-7X9B2C";
    const validPayload = buildQrPayload(code);
    expect(verifyScannedQrSignature(validPayload)).toBe(true);

    // Signature dipalsukan
    expect(verifyScannedQrSignature(`ROHKRIS:TICKET:${code}:0000000000000000`)).toBe(false);

    // Kode tiket diubah tetapi memakai signature tiket lain
    const validSig = signTicketCode(code);
    expect(verifyScannedQrSignature(`ROHKRIS:TICKET:ROH-NATAL-HACKED:${validSig}`)).toBe(false);

    // Format QR tidak lengkap (tanpa signature)
    expect(verifyScannedQrSignature(`ROHKRIS:TICKET:${code}`)).toBe(false);
    expect(verifyScannedQrSignature(`ROHKRIS:TICKET:${code}:`)).toBe(false);

    // Kode manual atau URL tetap diizinkan untuk diverifikasi di database
    expect(verifyScannedQrSignature(code)).toBe(true);
    expect(verifyScannedQrSignature(`https://rohkrissmkpluspnb.biz.id/tiket/${code}?sig=${validSig}`)).toBe(true);
    expect(verifyScannedQrSignature("")).toBe(false);
  });

  it("menolak verifikasi HMAC tiket, token grup, dan QR secara fail-closed saat ADMIN_SECRET_KEY kosong atau tidak disetel", () => {
    const code = "ROH-NATAL-7X9B2C";
    const emptyKeyTicketSig = createHmac("sha256", "")
      .update(code)
      .digest("hex")
      .slice(0, 16);
    const emptyKeyGroupSig = createHmac("sha256", "")
      .update("GROUP:resp-123")
      .digest("hex")
      .slice(0, 16);
    const emptyKeyQrPayload = `ROHKRIS:TICKET:${code}:${emptyKeyTicketSig}`;

    try {
      delete process.env.ADMIN_SECRET_KEY;
      expect(verifyTicketSignature(code, emptyKeyTicketSig)).toBe(false);
      expect(verifyResponseGroupSignature("resp-123", emptyKeyGroupSig)).toBe(false);
      expect(verifyScannedQrSignature(emptyKeyQrPayload)).toBe(false);
      expect(verifyScannedQrSignature(code)).toBe(false);

      process.env.ADMIN_SECRET_KEY = "   ";
      expect(verifyTicketSignature(code, emptyKeyTicketSig)).toBe(false);
      expect(verifyResponseGroupSignature("resp-123", emptyKeyGroupSig)).toBe(false);
      expect(verifyScannedQrSignature(emptyKeyQrPayload)).toBe(false);
      expect(verifyScannedQrSignature(code)).toBe(false);
    } finally {
      process.env.ADMIN_SECRET_KEY = TEST_ADMIN_SECRET;
    }
  });

  it("mengurai kode dari berbagai format scanner (QR, Barcode 1D, URL publik)", () => {
    // Format 1: Format standar QR payload
    const payload = "ROHKRIS:TICKET:ROH-NATAL-7X9B2C:a1b2c3d4e5f67890";
    expect(parseScannedTicketCode(payload)).toBe("ROH-NATAL-7X9B2C");

    // Format 2: URL dengan query param code
    const urlWithCode = "https://rohkrissmkpluspnb.biz.id/admin/kegiatan/123/scan?code=ROH-NATAL-7X9B2C";
    expect(parseScannedTicketCode(urlWithCode)).toBe("ROH-NATAL-7X9B2C");

    // Format 2b: URL publik dengan query sig
    const urlWithPath = "https://rohkrissmkpluspnb.biz.id/tiket/ROH-NATAL-7X9B2C?sig=1234567890abcdef";
    expect(parseScannedTicketCode(urlWithPath)).toBe("ROH-NATAL-7X9B2C");

    // Format 3: Raw code dari kamera Code-128B atau barcode gun scanner
    const raw = "ROH-NATAL-7X9B2C";
    expect(parseScannedTicketCode(raw)).toBe("ROH-NATAL-7X9B2C");

    // Format lowercase
    expect(parseScannedTicketCode("roh-natal-7x9b2c")).toBe("ROH-NATAL-7X9B2C");

    // Invalid string
    expect(parseScannedTicketCode("")).toBeNull();
    expect(parseScannedTicketCode("halo-dunia-bukan-tiket")).toBeNull();
  });
});

describe("Benefits Configuration & Attendee Name Resolution", () => {
  it("mengurai konfigurasi kupon dari JSON, menghapus duplikat, dan membatasi panjang", () => {
    const customJson = JSON.stringify([
      { key: "konsumsi", name: "Kupon Konsumsi" },
      { key: "KONSUMSI", name: "Duplikat Konsumsi" },
      { key: "souvenir", name: "Souvenir Kaos" },
      { key: "k".repeat(100), name: "n".repeat(150) },
    ]);
    const parsed = parseBenefitsConfig(customJson);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]?.name).toBe("Kupon Konsumsi");
    expect(parsed[1]?.name).toBe("Souvenir Kaos");
    expect(parsed[2]?.key).toHaveLength(MAX_BENEFIT_KEY_LENGTH);
    expect(parsed[2]?.name).toHaveLength(MAX_BENEFIT_NAME_LENGTH);

    // Fallback default jika null / kosong / invalid JSON
    expect(parseBenefitsConfig(null)).toEqual([{ key: "konsumsi", name: "Kupon Konsumsi" }]);
    expect(parseBenefitsConfig("invalid-json")).toEqual([{ key: "konsumsi", name: "Kupon Konsumsi" }]);

    // Mengizinkan array kosong eksplisit (0 kupon = murni presensi kehadiran)
    expect(parseBenefitsConfig("[]")).toEqual([]);
    expect(parseBenefitsConfig(JSON.stringify([{ key: " ", name: " " }]))).toEqual([]);
  });

  it("memvalidasi 0 kupon, duplikasi, dan batas panjang kunci kupon di formSettingsSchema", () => {
    const emptyBenefits = formSettingsSchema.safeParse({
      ...DEFAULT_FORM_SETTINGS,
      ticketBenefitsConfig: [],
    });
    expect(emptyBenefits.success).toBe(true);

    const dupResult = formSettingsSchema.safeParse({
      ...DEFAULT_FORM_SETTINGS,
      ticketBenefitsConfig: [
        { key: "konsumsi", name: "Kupon Konsumsi" },
        { key: "Konsumsi", name: "Kupon Makan Siang" },
      ],
    });
    expect(dupResult.success).toBe(false);

    const tooLongKeyResult = formSettingsSchema.safeParse({
      ...DEFAULT_FORM_SETTINGS,
      ticketBenefitsConfig: [{ key: "x".repeat(65), name: "Kupon" }],
    });
    expect(tooLongKeyResult.success).toBe(false);
  });

  it("mendeteksi nama peserta dari jawaban formulir, memprioritaskan _collective, dan memotong > 120 karakter", () => {
    const def: FormDefinition = {
      schemaVersion: 1,
      sections: [
        {
          id: "sec1",
          title: "Bagian 1",
          items: [
            { kind: "short_text", id: "q_email", title: "Email", required: true },
            { kind: "short_text", id: "q_nama_lengkap", title: "Nama Lengkap Peserta", required: true },
            { kind: "short_text", id: "q_kelas", title: "Kelas", required: true },
          ],
        },
      ],
    };

    const answers = {
      q_email: "budi@example.com",
      q_nama_lengkap: "Budi Santoso",
      q_kelas: "XII RPL 1",
    };

    expect(resolveAttendeeName(answers, def)).toBe("Budi Santoso");
    expect(resolveAttendeeName(answers, def, "q_kelas")).toBe("XII RPL 1");

    // Prioritas _collective bila tersedia
    const collectiveAnswers = {
      ...answers,
      _collective: {
        repName: "Grace Perwakilan",
        repPhone: "081298765432",
        repOrg: "SMK Plus Pelita Nusantara",
        repIncluded: true,
        participants: [{ name: "Grace Perwakilan" }, { name: "Kevin" }],
      },
    };
    expect(resolveAttendeeName(collectiveAnswers, def)).toBe("Grace Perwakilan");
    expect(resolveAttendeePhone(collectiveAnswers, def)).toBe("081298765432");
    expect(resolveAttendeeOrg(collectiveAnswers, def)).toBe("SMK Plus Pelita Nusantara");

    const namaPanjang = "A".repeat(250);
    const resolvedPanjang = resolveAttendeeName({ q_nama_lengkap: namaPanjang }, def);
    expect(resolvedPanjang).toHaveLength(MAX_ATTENDEE_NAME_LENGTH);

    const defTanpaNama: FormDefinition = {
      schemaVersion: 1,
      sections: [
        {
          id: "sec1",
          title: "Bagian 1",
          items: [{ kind: "short_text", id: "q_id", title: "NIS", required: true }],
        },
      ],
    };
    expect(resolveAttendeeName({ q_id: "12345" }, defTanpaNama)).toBe("12345");
  });

  it("mendeteksi nomor telepon/WhatsApp dan asal instansi/sekolah", () => {
    const def: FormDefinition = {
      schemaVersion: 1,
      sections: [
        {
          id: "sec1",
          title: "Data Diri",
          items: [
            { kind: "short_text", id: "q_wa", title: "Nomor WhatsApp", required: true },
            { kind: "short_text", id: "q_asal", title: "Asal Sekolah", required: true },
          ],
        },
      ],
    };

    const answers = {
      q_wa: "081234567890",
      q_asal: "SMK Plus Pelita Nusantara",
    };

    expect(resolveAttendeePhone(answers, def)).toBe("081234567890");
    expect(resolveAttendeeOrg(answers, def)).toBe("SMK Plus Pelita Nusantara");

    const defKosong: FormDefinition = { schemaVersion: 1, sections: [] };
    expect(resolveAttendeePhone({}, defKosong)).toBeNull();
    expect(resolveAttendeeOrg({}, defKosong)).toBe("SMK PLUS PELITA NUSANTARA");

    // Formulir khusus PJ (0 pertanyaan kustom): mendeteksi keterangan kelas per peserta bila ada
    const jawabanKhususPj = {
      _collective: {
        repName: "Albert",
        repPhone: "081234567890",
        repIncluded: true,
        participants: [
          { name: "Albert", note: "X RPL 1" },
          { name: "Kevin", note: "XI TKJ 2" },
        ],
      },
    };
    expect(resolveAttendeeOrg(jawabanKhususPj, defKosong, "Albert")).toBe("X RPL 1");
    expect(resolveAttendeeOrg(jawabanKhususPj, defKosong, "Kevin")).toBe("XI TKJ 2");
    expect(resolveAttendeeOrg(jawabanKhususPj, defKosong)).toBe("X RPL 1");
  });
});

describe("QR Code & Pure Node PNG Generation", () => {
  it("menghasilkan Data URL gambar QR code valid", async () => {
    const dataUrl = await generateQrDataUrl("ROH-NATAL-7X9B2C");
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it("menghasilkan SVG QR code valid", async () => {
    const svg = await generateQrSvg("ROH-NATAL-7X9B2C");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });

  it("menghasilkan berkas PNG valid untuk Barcode 1D dan Strip Pop-Art Email", () => {
    const pngMagic = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

    const barcodePng = renderBarcode1dPng("ROH-PASKA-B4J7B4");
    expect(barcodePng.subarray(0, 8).equals(pngMagic)).toBe(true);
    expect(barcodePng.includes(Buffer.from("IHDR", "ascii"))).toBe(true);
    expect(barcodePng.includes(Buffer.from("IDAT", "ascii"))).toBe(true);
    expect(barcodePng.includes(Buffer.from("IEND", "ascii"))).toBe(true);

    const artStripPng = renderPopArtStripPng(96, 296);
    expect(artStripPng.subarray(0, 8).equals(pngMagic)).toBe(true);
    expect(artStripPng.includes(Buffer.from("IDAT", "ascii"))).toBe(true);

    expect(() => encodeRgbaToPng(new Uint8Array(4), 10, 10)).toThrow();
  });
});

describe("ISO Code-128B Barcode & Universal Scanner", () => {
  it("menghasilkan pola batang Code-128B deterministik lengkap dengan quiet zone 10 modul", () => {
    const barsA1 = generateBarcodeBars("ROH-PASKA-B4J7B4");
    const barsA2 = generateBarcodeBars("ROH-PASKA-B4J7B4");
    const barsB = generateBarcodeBars("ROH-NATAL-7X9B2C");

    expect(barsA1.length).toBeGreaterThan(20);
    expect(barsA1).toEqual(barsA2);
    expect(barsA1).not.toEqual(barsB);

    // Indeks pertama & terakhir adalah quiet zone putih 10 modul
    expect(barsA1[0]).toEqual({ dark: false, weight: CODE128_QUIET_MODULES });
    expect(barsA1[barsA1.length - 1]).toEqual({ dark: false, weight: CODE128_QUIET_MODULES });

    // Setelah quiet zone kiri adalah bar gelap pertama Start Code B, sebelum quiet zone kanan adalah bar gelap terakhir Stop
    expect(barsA1[1]?.dark).toBe(true);
    expect(barsA1[barsA1.length - 2]?.dark).toBe(true);
  });

  it("mendekode barcode Code-128B pada orientasi horizontal (0 derajat), terbalik (180 derajat), dan vertikal (90 derajat)", () => {
    const code = "ROH-PASKA-B4J7B4";
    const segments = encodeCode128B(code, { includeQuietZone: true });

    // 0 derajat (horizontal normal)
    const img0 = rasterizeBarcodeHorizontal(segments, 3, 84, false);
    expect(decodeCode128FromRgba(img0.data, img0.width, img0.height)).toBe(code);

    // 180 derajat (horizontal terbalik)
    const img180 = rasterizeBarcodeHorizontal(segments, 3, 84, true);
    expect(decodeCode128FromRgba(img180.data, img180.width, img180.height)).toBe(code);

    // 90 derajat (vertikal seperti saat HP/tiket dimiringkan)
    const img90 = rotateRgba90Clockwise(img0);
    expect(decodeCode128FromRgba(img90.data, img90.width, img90.height)).toBe(code);

    // Gambar putih polos mengembalikan null
    const blank = new Uint8ClampedArray(200 * 80 * 4).fill(255);
    expect(decodeCode128FromRgba(blank, 200, 80)).toBeNull();
  });

  it("mendekode barcode Code-128B yang berada di area stub kanan kartu tiket lebar (1800x760)", () => {
    const code = "ROH-NATAL-7X9B2C";
    const segments = encodeCode128B(code, { includeQuietZone: true });
    const barcodePatch = rasterizeBarcodeHorizontal(segments, 2, 76, false);

    const cardW = 1800;
    const cardH = 760;
    const cardData = new Uint8ClampedArray(cardW * cardH * 4).fill(245);

    // Tempelkan barcode di stub kanan bawah (x = 1320, y = 620) menyerupai PNG E-Tiket asli
    const offsetX = 1320;
    const offsetY = 620;
    for (let y = 0; y < barcodePatch.height; y += 1) {
      const srcStart = y * barcodePatch.width * 4;
      const dstStart = ((offsetY + y) * cardW + offsetX) * 4;
      cardData.set(
        barcodePatch.data.subarray(srcStart, srcStart + barcodePatch.width * 4),
        dstStart,
      );
    }

    const decoded = decodeTicketFromImageData({
      data: cardData,
      width: cardW,
      height: cardH,
    });
    expect(decoded).toBe(code);
  });
});

describe("Ticket Visual Helpers & Benefit/Collective Sync", () => {
  it("membuat kunci kupon otomatis yang unik dan bersih dari nama kupon", () => {
    const used = new Set<string>();
    const k1 = slugifyBenefitKey("Kupon Konsumsi Siang!", 1, used);
    used.add(k1);
    const k2 = slugifyBenefitKey("Kupon Konsumsi Siang!", 2, used);
    used.add(k2);
    const k3 = slugifyBenefitKey("!!!", 3, used);

    expect(k1).toBe("kupon_konsumsi_siang");
    expect(k2).toBe("kupon_konsumsi_siang_2");
    expect(k3).toBe("kupon_3");
  });

  it("mengekstrak tanggal besar bergaya editorial (DD.MM), tahun, dan jam WIB", () => {
    const single = extractTicketDateParts("2026-11-10T11:00:00.000Z", null);
    expect(single.bigDates).toEqual(["10.11"]);
    expect(single.year).toBe("2026");
    expect(single.timeLabel).toBe("18.00 WIB");

    const range = extractTicketDateParts("2026-11-10T01:00:00.000Z", "2026-11-12T09:00:00.000Z");
    expect(range.bigDates).toEqual(["10.11", "12.11"]);
    expect(range.year).toBe("2026");

    const empty = extractTicketDateParts(null, null, "Segera diumumkan");
    expect(empty.bigDates).toEqual(["TBA"]);
    expect(empty.shortDateLabel).toBe("Segera diumumkan");
  });

  it("menyinkronkan perubahan kupon ke tiket yang sudah terbit (termasuk kuota rombongan) tanpa menghapus yang sudah diklaim", async () => {
    type MemBenefit = {
      id: string;
      ticket_id: string;
      benefit_key: string;
      benefit_name: string;
      total_qty: number;
      claimed_qty: number;
      status: "unclaimed" | "claimed";
    };
    const tickets = [
      { id: "t-1", participant_count: 1 },
      { id: "t-2", participant_count: 4 },
    ];
    let rows: MemBenefit[] = [
      {
        id: "b-1",
        ticket_id: "t-1",
        benefit_key: "konsumsi",
        benefit_name: "1Kupon Konsumsi",
        total_qty: 1,
        claimed_qty: 1,
        status: "claimed",
      },
      {
        id: "b-2",
        ticket_id: "t-1",
        benefit_key: "kupon_2",
        benefit_name: "Kupon 2",
        total_qty: 1,
        claimed_qty: 0,
        status: "unclaimed",
      },
      {
        id: "b-3",
        ticket_id: "t-2",
        benefit_key: "konsumsi",
        benefit_name: "1Kupon Konsumsi",
        total_qty: 4,
        claimed_qty: 0,
        status: "unclaimed",
      },
      {
        id: "b-4",
        ticket_id: "t-2",
        benefit_key: "kupon_2",
        benefit_name: "Kupon 2",
        total_qty: 4,
        claimed_qty: 2,
        status: "unclaimed",
      },
    ];

    const tx = {
      async query<T>(sql: string): Promise<T[]> {
        if (sql.includes("FROM event_tickets")) return tickets as unknown as T[];
        if (sql.includes("FROM ticket_benefits")) return rows as unknown as T[];
        return [];
      },
      async execute(sql: string, params: unknown[] = []): Promise<unknown> {
        if (sql.startsWith("UPDATE ticket_benefits SET benefit_name")) {
          const name = String(params[0]);
          const key = String(params[1]);
          rows = rows.map((r) => (r.benefit_key === key ? { ...r, benefit_name: name } : r));
        } else if (sql.includes("INSERT INTO ticket_benefits")) {
          const hasTotalQty = sql.includes("total_qty");
          rows.push({
            id: String(params[0]),
            ticket_id: String(params[1]),
            benefit_key: String(params[2]),
            benefit_name: String(params[3]),
            total_qty: hasTotalQty ? Number(params[4]) : 1,
            claimed_qty: 0,
            status: "unclaimed",
          });
        } else if (sql.startsWith("DELETE FROM ticket_benefits")) {
          const idToDelete = String(params[0]);
          rows = rows.filter((r) => !(r.id === idToDelete && r.status === "unclaimed"));
        }
        return 1;
      },
    };

    await syncEventTicketBenefitsInTx(tx, "evt-1", [
      { key: "konsumsi", name: "Kupon Konsumsi" },
      { key: "photobooth", name: "Photobooth" },
    ]);

    expect(rows.filter((r) => r.benefit_key === "konsumsi").map((r) => r.benefit_name)).toEqual([
      "Kupon Konsumsi",
      "Kupon Konsumsi",
    ]);

    // Kupon baru pada tiket rombongan t-2 langsung mendapat total_qty = 4
    const pbT2 = rows.find((r) => r.ticket_id === "t-2" && r.benefit_key === "photobooth");
    expect(pbT2?.total_qty).toBe(4);

    // "kupon_2" dengan claimed_qty = 0 pada t-1 dihapus, namun pada t-2 (claimed_qty = 2) tetap dipertahankan
    expect(rows.find((r) => r.ticket_id === "t-1" && r.benefit_key === "kupon_2")).toBeUndefined();
    expect(rows.find((r) => r.ticket_id === "t-2" && r.benefit_key === "kupon_2")?.claimed_qty).toBe(2);
  });

  it("mem-backfill respons lama menjadi tiket rombongan lengkap dengan daftar peserta saat Mode Kolektif diaktifkan", async () => {
    const def: FormDefinition = {
      schemaVersion: 1,
      sections: [
        {
          id: "sec1",
          title: "Pendaftaran",
          items: [
            { kind: "short_text", id: "q_pj", title: "Nama Perwakilan", required: true },
            { kind: "short_text", id: "q_wa", title: "Nomor WhatsApp", required: true },
            { kind: "paragraph", id: "q_daftar", title: "Daftar Peserta Rombongan", required: true },
          ],
        },
      ],
    };

    const responses = [
      {
        id: "resp-1",
        respondent_email: "ketua@sekolah.id",
        answers: JSON.stringify({
          q_pj: "Samuel Ketua",
          q_wa: "08123456789",
          q_daftar: "1. Samuel Ketua - XII RPL\n2. Ester - XI TKJ\n3. Daniel - X DKV",
        }),
        participant_count: 1,
      },
    ];

    const tickets = [
      {
        id: "t-old-1",
        response_id: "resp-1",
        ticket_code: "ROH-NATAL-AAAAAA",
        attendee_name: "Samuel Ketua",
        checkin_status: "unattended" as const,
      },
    ];

    const insertedMembers: Array<{ name: string; note: string | null }> = [];
    let updatedHeadcount = 0;
    let updatedTicketCount = 0;
    let updatedBenefitQty = 0;

    const tx = {
      async query<T>(sql: string): Promise<T[]> {
        if (sql.includes("FROM form_responses")) return responses as unknown as T[];
        if (sql.includes("FROM event_tickets")) return tickets as unknown as T[];
        if (sql.includes("FROM ticket_participants")) return [];
        return [];
      },
      async execute(sql: string, params: unknown[] = []): Promise<unknown> {
        if (sql.includes("INSERT INTO ticket_participants")) {
          insertedMembers.push({
            name: String(params[3]),
            note: params[4] ? String(params[4]) : null,
          });
        } else if (sql.includes("UPDATE event_tickets")) {
          updatedTicketCount = Number(params[3]);
        } else if (sql.includes("UPDATE ticket_benefits")) {
          updatedBenefitQty = Number(params[0]);
        } else if (sql.includes("UPDATE event_forms SET response_count")) {
          updatedHeadcount = Number(params[0]);
        }
        return 1;
      },
    };

    let seq = 0;
    await syncCollectiveTicketsForEventInTx(tx, {
      eventId: "evt-1",
      eventSlug: "natal",
      formId: "form-1",
      definition: def,
      ticketEnabled: true,
      ticketNameQuestionId: "q_pj",
      collectiveEnabled: true,
      collectiveTicketMode: "group_single",
      collectiveRepPhoneQuestionId: "q_wa",
      collectiveParticipantsQuestionId: "q_daftar",
      benefits: [{ key: "konsumsi", name: "Kupon Konsumsi" }],
      makeId: () => `id-${++seq}`,
    });

    expect(insertedMembers).toEqual([
      { name: "Samuel Ketua", note: "XII RPL" },
      { name: "Ester", note: "XI TKJ" },
      { name: "Daniel", note: "X DKV" },
    ]);
    expect(updatedTicketCount).toBe(3);
    expect(updatedBenefitQty).toBe(3);
    expect(updatedHeadcount).toBe(3);
  });
});
