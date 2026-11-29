// File: tests/unit/ticket-render.test.ts

import jpeg from "jpeg-js";
import jsQR from "jsqr";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { FormDefinition } from "#shared/types/forms";
import { decodeCode128FromRgba } from "#shared/utils/tickets/code128";
import { buildConfirmationEmail } from "~~/server/utils/forms/email-template";
import { buildTicketEmailAssets } from "~~/server/utils/tickets/email-assets";
import { decodePngToRgba, encodeRgbaToPng } from "~~/server/utils/tickets/png";
import { buildQrPayload } from "~~/server/utils/tickets/qr";
import { renderTicketPng } from "~~/server/utils/tickets/render-ticket-png";
import {
  buildPublicTicketPngUrl,
  parseScannedTicketCode,
  resolveAttendeeEmail,
  signTicketCode,
  verifyScannedQrSignature,
} from "~~/server/utils/tickets/ticket-code";

function cropRgba(
  src: Uint8Array,
  srcW: number,
  cropX: number,
  cropY: number,
  cropW: number,
  cropH: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(cropW * cropH * 4);
  for (let y = 0; y < cropH; y += 1) {
    const srcStart = ((cropY + y) * srcW + cropX) * 4;
    const dstStart = y * cropW * 4;
    out.set(src.subarray(srcStart, srcStart + cropW * 4), dstStart);
  }
  return out;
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

describe("PNG Decoder & Ticket URL / Email Helpers", () => {
  it("mendekode kembali berkas PNG RGBA secara presisi piksel demi piksel", () => {
    const w = 16;
    const h = 12;
    const original = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        original[i] = (x * 15) & 0xff;
        original[i + 1] = (y * 20) & 0xff;
        original[i + 2] = ((x + y) * 9) & 0xff;
        original[i + 3] = 255;
      }
    }

    const pngBuf = encodeRgbaToPng(original, w, h);
    const decoded = decodePngToRgba(pngBuf);
    expect(decoded.width).toBe(w);
    expect(decoded.height).toBe(h);
    expect(Array.from(decoded.rgba)).toEqual(Array.from(original));
  });

  it("membangun URL publik gambar PNG tiket bertanda tangan HMAC", () => {
    const code = "ROH-NATAL-KSV9KS";
    const sig = signTicketCode(code);

    const inlineUrl = buildPublicTicketPngUrl("https://rohkrissmkpluspnb.biz.id/", code);
    expect(inlineUrl).toBe(`https://rohkrissmkpluspnb.biz.id/tiket/${code}/png?sig=${sig}`);

    const dlUrl = buildPublicTicketPngUrl("https://rohkrissmkpluspnb.biz.id", code, {
      download: true,
    });
    expect(dlUrl).toBe(
      `https://rohkrissmkpluspnb.biz.id/tiket/${code}/png?sig=${sig}&download=1`,
    );
  });

  it("mengekstrak email peserta cadangan dari jawaban formulir bila tersedia", () => {
    const def: FormDefinition = {
      schemaVersion: 1,
      sections: [
        {
          id: "sec1",
          title: "Data Diri",
          items: [
            { kind: "short_text", id: "q_nama", title: "Nama Lengkap", required: true },
            {
              kind: "short_text",
              id: "q_surel",
              title: "Alamat Email Aktif",
              required: true,
              validation: { type: "email" },
            },
          ],
        },
      ],
    };

    expect(
      resolveAttendeeEmail({ q_nama: "Albertus", q_surel: "  albertus@sekolah.id  " }, def),
    ).toBe("albertus@sekolah.id");
    expect(resolveAttendeeEmail({ q_nama: "Albertus", q_surel: "bukan-email" }, def)).toBeNull();
    expect(resolveAttendeeEmail({ q_nama: "Albertus" }, def)).toBeNull();
  });
});

describe("Server 1:1 Tear-Off Stub E-Ticket PNG Renderer", () => {
  it("merender PNG E-Tiket 1800px identik 1:1 dan lolos pindai balik QR Code + Barcode 1D", async () => {
    const ticketCode = "ROH-NATAL-KSV9KS";
    const pngBuffer = await renderTicketPng({
      ticketCode,
      attendeeName: "Albertus",
      attendeeOrg: "X RPL 1",
      eventTitle: "Natal 2027",
      startAt: "2026-11-20T15:17:00.000Z",
      endAt: "2026-11-30T15:17:00.000Z",
      eventLocation: "TBD",
      benefits: [
        { key: "konsumsi", name: "Kupon Konsumsi" },
        { key: "photobooth", name: "Kupon Photobooth" },
      ],
      checkinStatus: "unattended",
    });

    const pngMagic = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(pngBuffer.subarray(0, 8).equals(pngMagic)).toBe(true);

    const decoded = decodePngToRgba(pngBuffer);
    expect(decoded.width).toBe(1800);
    expect(decoded.height).toBe(760);

    // Sudut bingkai luar & dalam lekukan punch notch berwarna gading #f3f3f1 (anti Dark Mode)
    const cornerIdx = (4 * decoded.width + 4) * 4;
    expect([
      decoded.rgba[cornerIdx],
      decoded.rgba[cornerIdx + 1],
      decoded.rgba[cornerIdx + 2],
      decoded.rgba[cornerIdx + 3],
    ]).toEqual([243, 243, 241, 255]);

    const notchIdx = (32 * decoded.width + 1280) * 4;
    expect([
      decoded.rgba[notchIdx],
      decoded.rgba[notchIdx + 1],
      decoded.rgba[notchIdx + 2],
      decoded.rgba[notchIdx + 3],
    ]).toEqual([243, 243, 241, 255]);

    // Pindai balik QR Code dari area stub kanan atas menggunakan jsQR
    const qrCrop = cropRgba(decoded.rgba, decoded.width, 1320, 50, 440, 350);
    const qrResult = jsQR(qrCrop, 440, 350);
    expect(qrResult).not.toBeNull();
    expect(qrResult?.data).toBe(buildQrPayload(ticketCode));
    expect(verifyScannedQrSignature(qrResult?.data ?? "")).toBe(true);
    expect(parseScannedTicketCode(qrResult?.data ?? "")).toBe(ticketCode);

    // Pindai balik Barcode 1D ISO Code-128B dari area stub kanan bawah
    const barcodeCrop = cropRgba(decoded.rgba, decoded.width, 1285, 570, 505, 130);
    const barcodeDecoded = decodeCode128FromRgba(barcodeCrop, 505, 130);
    expect(barcodeDecoded).toBe(ticketCode);
  });

  it("merender poster kegiatan berformat JPEG di strip tengah dengan potongan awan putih", async () => {
    // Buat poster JPEG uji berwarna merah terang (#dc2626) berukuran 120x240
    const pw = 120;
    const ph = 240;
    const rawPoster = Buffer.alloc(pw * ph * 4);
    for (let i = 0; i < pw * ph * 4; i += 4) {
      rawPoster[i] = 220;
      rawPoster[i + 1] = 38;
      rawPoster[i + 2] = 38;
      rawPoster[i + 3] = 255;
    }
    const posterJpeg = jpeg.encode({ data: rawPoster, width: pw, height: ph }, 95).data;

    const ticketCode = "ROH-PASKA-8M4N2P";
    const pngBuffer = await renderTicketPng({
      ticketCode,
      attendeeName: "Grace Natania",
      attendeeOrg: "XI TKJ 2",
      eventTitle: "Ibadah Paskah Raya",
      startAt: "2027-04-02T10:00:00.000Z",
      eventLocation: "Aula Utama SMK Plus Pelita Nusantara",
      posterBytes: posterJpeg,
      benefits: [{ key: "konsumsi", name: "Kupon Konsumsi" }],
    });

    const decoded = decodePngToRgba(pngBuffer);
    expect(decoded.width).toBe(1800);

    // Titik di sisi kanan strip tengah (x=1180, y=380) memuat warna poster merah dominan
    const stripPixelIdx = (380 * decoded.width + 1180) * 4;
    expect(decoded.rgba[stripPixelIdx]!).toBeGreaterThan(180);
    expect(decoded.rgba[stripPixelIdx + 1]!).toBeLessThan(80);

    // Titik di badan kiri sebelum lekukan awan (x=920, y=380) tetap putih bersih (#ffffff)
    const bodyPixelIdx = (380 * decoded.width + 920) * 4;
    expect([
      decoded.rgba[bodyPixelIdx],
      decoded.rgba[bodyPixelIdx + 1],
      decoded.rgba[bodyPixelIdx + 2],
    ]).toEqual([255, 255, 255]);
  });

  it("memperluas tinggi kanvas otomatis untuk tiket rombongan banyak peserta tanpa merusak QR/Barcode", async () => {
    const ticketCode = "ROH-RETRE-5K7W9Q";
    const participants = Array.from({ length: 12 }, (_, idx) => ({
      name: `Peserta Rombongan ${idx + 1}`,
      note: "XII RPL",
    }));

    const pngBuffer = await renderTicketPng({
      ticketCode,
      attendeeName: "Samuel Perwakilan",
      representativeName: "Samuel Perwakilan",
      representativePhone: "081234567890",
      participantCount: participants.length,
      participants,
      eventTitle: "Retreat Kepemimpinan Siswa",
      startAt: "2027-06-15T01:00:00.000Z",
      endAt: "2027-06-17T09:00:00.000Z",
      eventLocation: "Wisma Kinasih Puncak",
      benefits: [{ key: "konsumsi", name: "Kupon Konsumsi", totalQty: 12 }],
    });

    const decoded = decodePngToRgba(pngBuffer);
    expect(decoded.width).toBe(1800);
    expect(decoded.height).toBeGreaterThan(820);

    const barcodeCrop = cropRgba(
      decoded.rgba,
      decoded.width,
      1285,
      decoded.height - 190,
      505,
      130,
    );
    expect(decodeCode128FromRgba(barcodeCrop, 505, 130)).toBe(ticketCode);
  });

  it("membangun lampiran email multi-tiket CID 1800px utuh untuk mode kolektif per_participant", async () => {
    const built = await buildTicketEmailAssets({
      siteUrl: "https://rohkrissmkpluspnb.biz.id",
      responseId: "resp-collective-001",
      event: {
        title: "Natal 2027",
        start_at: "2026-11-20T15:17:00.000Z",
        end_at: "2026-11-30T15:17:00.000Z",
        location: "TBD",
        cover_image_url: null,
      },
      tickets: [
        {
          ticketCode: "ROH-NATAL-222222",
          attendeeName: "Albertus",
          attendeeOrg: "X RPL 1",
          representativeName: "Albertus",
          representativePhone: "081234567890",
          benefits: [{ key: "konsumsi", name: "Kupon Konsumsi" }],
        },
        {
          ticketCode: "ROH-NATAL-333333",
          attendeeName: "Budi Santoso",
          attendeeOrg: "X RPL 1",
          representativeName: "Albertus",
          representativePhone: "081234567890",
          benefits: [{ key: "konsumsi", name: "Kupon Konsumsi" }],
        },
      ],
    });

    expect(built.attachments).toHaveLength(2);
    expect(built.attachments[0]?.cid).toBe("e-tiket-card-1");
    expect(built.attachments[1]?.cid).toBe("e-tiket-card-2");
    expect(built.attachments[0]?.filename).toBe("E-Tiket-ROH-NATAL-222222.png");
    expect(built.attachments[1]?.filename).toBe("E-Tiket-ROH-NATAL-333333.png");

    const decoded2 = decodePngToRgba(built.attachments[1]!.content);
    expect(decoded2.width).toBe(1800);
    const barcodeCrop2 = cropRgba(decoded2.rgba, decoded2.width, 1285, 570, 505, 130);
    expect(decodeCode128FromRgba(barcodeCrop2, 505, 130)).toBe("ROH-NATAL-333333");

    const def: FormDefinition = { schemaVersion: 1, sections: [] };
    const mail = buildConfirmationEmail({
      siteName: "Rohkris SMK Plus Pelita Nusantara",
      eventTitle: "Natal 2027",
      definition: def,
      answers: {},
      editUrl: null,
      ticket: built.ticketEmailData,
    });

    expect(mail.html).toContain('src="cid:e-tiket-card-1"');
    expect(mail.html).toContain('src="cid:e-tiket-card-2"');
    expect(mail.html).not.toContain("Rincian Jawaban Formulir");
    expect(mail.html).not.toContain("Ubah jawaban");
  });
});
