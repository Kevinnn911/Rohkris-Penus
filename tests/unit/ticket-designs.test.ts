// File: tests/unit/ticket-designs.test.ts

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import jpeg from "jpeg-js";
import jsQR from "jsqr";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { formSettingsSchema } from "#shared/utils/forms/definition-schema";
import { decodeCode128FromRgba } from "#shared/utils/tickets/code128";
import {
  DEFAULT_TICKET_DESIGN,
  TICKET_DESIGNS,
  getTicketDesignMeta,
  isValidTicketDesignId,
  normalizeTicketDesign,
} from "#shared/utils/tickets/designs";
import { decodeTicketFromImageData } from "#shared/utils/tickets/scanner-client";
import { extractTicketDateParts, generateBarcodeBars } from "#shared/utils/tickets/visual";
import { eventFormSchema } from "#shared/utils/validation";
import { resolvePublicAssetPath } from "~~/server/utils/tickets/canvas2d";
import { decodePngToRgba, encodeRgbaToPng } from "~~/server/utils/tickets/png";
import { buildQrPayload } from "~~/server/utils/tickets/qr";
import { renderTicketPng } from "~~/server/utils/tickets/render-ticket-png";
import {
  buildPublicTicketPngUrl,
  generateTicketCode,
  parseScannedTicketCode,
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

/**
 * Downscale piksel RGBA dengan area-box averaging untuk mensimulasikan
 * tampilan layar ponsel (360px / 720px) dan tangkapan kamera panitia (960px).
 */
function downscaleRgbaArea(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
): { data: Uint8ClampedArray; width: number; height: number } {
  const dstH = Math.max(1, Math.round((srcH * dstW) / srcW));
  const out = new Uint8ClampedArray(dstW * dstH * 4);
  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;

  for (let dy = 0; dy < dstH; dy += 1) {
    const sy0 = Math.floor(dy * scaleY);
    const sy1 = Math.min(srcH, Math.max(sy0 + 1, Math.ceil((dy + 1) * scaleY)));
    for (let dx = 0; dx < dstW; dx += 1) {
      const sx0 = Math.floor(dx * scaleX);
      const sx1 = Math.min(srcW, Math.max(sx0 + 1, Math.ceil((dx + 1) * scaleX)));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      for (let sy = sy0; sy < sy1; sy += 1) {
        for (let sx = sx0; sx < sx1; sx += 1) {
          const idx = (sy * srcW + sx) * 4;
          r += src[idx]!;
          g += src[idx + 1]!;
          b += src[idx + 2]!;
          a += src[idx + 3]!;
          count += 1;
        }
      }
      const outIdx = (dy * dstW + dx) * 4;
      out[outIdx] = Math.round(r / count);
      out[outIdx + 1] = Math.round(g / count);
      out[outIdx + 2] = Math.round(b / count);
      out[outIdx + 3] = Math.round(a / count);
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

describe("Registri & Perender Multi-Desain E-Tiket", () => {
  it("memvalidasi dan menormalisasi ID desain tiket dengan benar", () => {
    expect(DEFAULT_TICKET_DESIGN).toBe("classic");
    expect(TICKET_DESIGNS.length).toBeGreaterThanOrEqual(2);
    expect(isValidTicketDesignId("classic")).toBe(true);
    expect(isValidTicketDesignId("natal")).toBe(true);
    expect(isValidTicketDesignId("unknown")).toBe(false);

    expect(normalizeTicketDesign("NATAL")).toBe("natal");
    expect(normalizeTicketDesign("classic")).toBe("classic");
    expect(normalizeTicketDesign(null)).toBe("classic");
    expect(normalizeTicketDesign("tidak_ada")).toBe("classic");

    const natalMeta = getTicketDesignMeta("natal");
    expect(natalMeta.id).toBe("natal");
    expect(natalMeta.shortName).toContain("Natal");
    expect(natalMeta.swatches.stub).toBe("#6f1415");
  });

  it("menyertakan parameter desain tiket pada URL PNG publik dan skema validasi", () => {
    const pngUrlNatal = buildPublicTicketPngUrl("https://rohkris.id", "ROH-NATAL-7X9B2C", {
      download: true,
      design: "natal",
    });
    expect(pngUrlNatal).toContain("/tiket/ROH-NATAL-7X9B2C/png?");
    expect(pngUrlNatal).toContain("d=natal");
    expect(pngUrlNatal).toContain("download=1");

    const parsedEvent = eventFormSchema.safeParse({
      title: "Ibadah Natal Bersama 2026",
      slug: "ibadah-natal-bersama-2026",
      category: "Natal",
      summary: "Perayaan Natal",
      description: "Deskripsi kegiatan",
      cover_image_url: "",
      start_at: "2026-12-19T17:00",
      end_at: "2026-12-19T20:00",
      location: "Aula Utama",
      event_mode: "offline",
      registration_url: "",
      registration_open_at: "",
      registration_close_at: "",
      registration_status: "open",
      registration_mode: "internal",
      ticket_design: "natal",
      cost_info: "",
      dress_code: "",
      participant_rules: "",
      contact_info: "",
      resource_url: "",
      is_featured: true,
      status: "published",
    });
    expect(parsedEvent.success).toBe(true);
    if (parsedEvent.success) {
      expect(parsedEvent.data.ticket_design).toBe("natal");
    }

    const parsedSettings = formSettingsSchema.safeParse({
      quota: 150,
      collectEmail: true,
      limitOnePerEmail: false,
      allowEdit: false,
      sendConfirmation: true,
      confirmationMessage: null,
      consentText: "Setuju",
      ticketEnabled: true,
      ticketDesign: "natal",
    });
    expect(parsedSettings.success).toBe(true);
    if (parsedSettings.success) {
      expect(parsedSettings.data.ticketDesign).toBe("natal");
    }
  });

  it("menjamin keunikan entropi penuh 6 karakter CSPRNG serta konsistensi format tanggal & jam", () => {
    const codes = new Set<string>();
    let nonRepeatingTailCount = 0;

    for (let i = 0; i < 200; i += 1) {
      const code = generateTicketCode("natal");
      expect(code).toMatch(/^ROH-NATAL-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
      codes.add(code);

      const suffix = code.slice("ROH-NATAL-".length);
      if (suffix.slice(0, 2) !== suffix.slice(4, 6)) {
        nonRepeatingTailCount += 1;
      }

      const qrPayload = buildQrPayload(code);
      expect(verifyScannedQrSignature(qrPayload)).toBe(true);
      expect(parseScannedTicketCode(qrPayload)).toBe(code);

      const bars = generateBarcodeBars(code);
      expect(bars.length).toBeGreaterThan(20);
    }

    // 200 kode dari ruang 32^6 (> 1 miliar kombinasi) wajib unik tanpa tabrakan
    expect(codes.size).toBe(200);
    // Memastikan 2 karakter terakhir tidak lagi mengulang 2 karakter pertama (bug randomBytes(4))
    expect(nonRepeatingTailCount).toBeGreaterThan(190);

    // Konsistensi format tanggal & jam antara panel utama dan panel kanan (tanpa singkatan "Des")
    const parts = extractTicketDateParts(
      "2026-12-19T10:00:00.000Z",
      "2026-12-19T14:00:00.000Z",
    );
    expect(parts.fullDateLabel).toBe("Sabtu, 19 Desember 2026");
    expect(parts.longDateOnlyLabel).toBe("19 Desember 2026");
    expect(parts.consistentTimeLabel).toBe("17.00 - 21.00 WIB");
  });

  it("merender PNG Natal v11 & Klasik 1800px serta lolos mesin scanner produksi penuh dan resolusi layar ponsel (960px & 720px)", async () => {
    const singleCode = "ROH-NATAL-4K8M3P";
    const natalSinglePng = await renderTicketPng({
      ticketCode: singleCode,
      attendeeName: "Yohanes Pratama Putra",
      attendeeEmail: "yohanes@siswa.sch.id",
      attendeePhone: "0812-3456-7890",
      attendeeOrg: "SMK Plus Pelita Nusantara - XII RPL 1",
      eventTitle: "Ibadah & Perayaan Natal Bersama Rohkris 2026",
      startAt: "2026-12-19T10:00:00.000Z",
      endAt: "2026-12-19T14:00:00.000Z",
      eventLocation: "Auditorium SMK Plus Pelita Nusantara",
      benefits: [
        { key: "konsumsi", name: "Kupon Konsumsi", totalQty: 1, claimedQty: 0, status: "unclaimed" },
        { key: "souvenir", name: "Souvenir Natal", totalQty: 1, claimedQty: 0, status: "unclaimed" },
      ],
      checkinStatus: "unattended",
      ticketDesign: "natal",
    });

    const decodedSingle = decodePngToRgba(natalSinglePng);
    expect(decodedSingle.width).toBe(1800);
    expect(decodedSingle.height).toBe(1037);

    // 1. Uji mesin pemindai produksi panitia (decodeTicketFromImageData) pada kartu utuh 1800px
    const fullScanSingle = decodeTicketFromImageData({
      data: new Uint8ClampedArray(decodedSingle.rgba),
      width: decodedSingle.width,
      height: decodedSingle.height,
    });
    expect(fullScanSingle).toBe(buildQrPayload(singleCode));
    expect(verifyScannedQrSignature(fullScanSingle ?? "")).toBe(true);
    expect(parseScannedTicketCode(fullScanSingle ?? "")).toBe(singleCode);

    // 2. Uji pindai pada resolusi downscale 960px (frame video kamera panitia) dan 720px (tangkapan layar HP)
    const down960 = downscaleRgbaArea(
      decodedSingle.rgba,
      decodedSingle.width,
      decodedSingle.height,
      960,
    );
    const scan960 = decodeTicketFromImageData(down960);
    expect(scan960).toBe(buildQrPayload(singleCode));

    const down720 = downscaleRgbaArea(
      decodedSingle.rgba,
      decodedSingle.width,
      decodedSingle.height,
      720,
    );
    const scan720 = decodeTicketFromImageData(down720);
    expect(scan720).toBe(buildQrPayload(singleCode));

    // 2b. Uji simulasi kompresi aplikasi pesan (JPEG kualitas 65% pada lebar 1152px seperti objek audit)
    const down1152 = downscaleRgbaArea(
      decodedSingle.rgba,
      decodedSingle.width,
      decodedSingle.height,
      1152,
    );
    const whatsappJpeg = jpeg.encode(
      {
        data: Buffer.from(down1152.data.buffer, down1152.data.byteOffset, down1152.data.byteLength),
        width: down1152.width,
        height: down1152.height,
      },
      65,
    );
    const redecodedJpeg = jpeg.decode(whatsappJpeg.data, { useTArray: true });
    const scanWhatsappJpeg = decodeTicketFromImageData({
      data: new Uint8ClampedArray(redecodedJpeg.data),
      width: redecodedJpeg.width,
      height: redecodedJpeg.height,
    });
    expect(scanWhatsappJpeg).toBe(buildQrPayload(singleCode));
    expect(verifyScannedQrSignature(scanWhatsappJpeg ?? "")).toBe(true);

    // 3. Pindai balik langsung area QR putih murni & plat Barcode 1D ISO Code-128B yang diperbesar
    const natalQrCrop = cropRgba(decodedSingle.rgba, decodedSingle.width, 1335, 97, 359, 359);
    const natalQrResult = jsQR(natalQrCrop, 359, 359);
    expect(natalQrResult).not.toBeNull();
    expect(natalQrResult?.data).toBe(buildQrPayload(singleCode));

    const natalBarcodeCrop = cropRgba(decodedSingle.rgba, decodedSingle.width, 1335, 671, 359, 124);
    expect(decodeCode128FromRgba(natalBarcodeCrop, 359, 124)).toBe(singleCode);

    // 4. Mode Rombongan 6 Peserta
    const groupCode = "ROH-NATAL-7X9B2C";
    const natalGroupPng = await renderTicketPng({
      ticketCode: groupCode,
      attendeeName: "Gracia Anastasya Putri",
      representativeName: "Gracia Anastasya Putri",
      representativePhone: "0813-9876-5432",
      attendeeOrg: "Perwakilan Rohkris SMA/SMK Se-Bogor",
      participantCount: 6,
      participants: [
        { name: "Gracia Anastasya Putri", note: "XI DKV 1", checkinStatus: "attended" },
        { name: "Daniel Kristianto", note: "XI DKV 1", checkinStatus: "attended" },
        { name: "Kezia Aurelia", note: "XI RPL 2", checkinStatus: "unattended" },
        { name: "Samuel Wijaya", note: "XI RPL 2", checkinStatus: "unattended" },
        { name: "Theresia Margaretha", note: "X AKL 1", checkinStatus: "unattended" },
        { name: "Jonathan Prasetyo", note: "XII TKJ 1", checkinStatus: "unattended" },
      ],
      eventTitle: "Ibadah & Perayaan Natal Bersama Rohkris 2026",
      startAt: "2026-12-19T10:00:00.000Z",
      endAt: "2026-12-19T14:00:00.000Z",
      eventLocation: "Auditorium SMK Plus Pelita Nusantara",
      benefits: [
        { key: "konsumsi", name: "Kupon Konsumsi", totalQty: 6, claimedQty: 2, status: "unclaimed" },
        { key: "souvenir", name: "Souvenir Natal", totalQty: 6, claimedQty: 0, status: "unclaimed" },
      ],
      checkinStatus: "unattended",
      ticketDesign: "natal",
    });

    const decodedGroup = decodePngToRgba(natalGroupPng);
    expect(decodedGroup.width).toBe(1800);
    expect(
      decodeTicketFromImageData({
        data: new Uint8ClampedArray(decodedGroup.rgba),
        width: decodedGroup.width,
        height: decodedGroup.height,
      }),
    ).toBe(buildQrPayload(groupCode));
    const groupBarcodeCrop = cropRgba(decodedGroup.rgba, decodedGroup.width, 1335, 671, 359, 124);
    expect(decodeCode128FromRgba(groupBarcodeCrop, 359, 124)).toBe(groupCode);

    // 5. Edge-case: multi-hari, status hadir, nama panjang, kupon terklaim
    const edgeCode = "ROH-NATAL-9M2P4Q";
    const natalEdgePng = await renderTicketPng({
      ticketCode: edgeCode,
      attendeeName: "Maria Clarissa Margaretha Simanjuntak",
      attendeeOrg: "SMK Plus Pelita Nusantara - XI TKJ 2",
      eventTitle: "Retreat & Ibadah Syukur Natal Pemuda Rohkris",
      startAt: "2026-12-19T02:00:00.000Z",
      endAt: "2026-12-20T09:00:00.000Z",
      eventLocation: "Villa Bukit Pelita Puncak, Kabupaten Bogor, Jawa Barat",
      benefits: [
        { key: "konsumsi", name: "Kupon Konsumsi", totalQty: 1, claimedQty: 1, status: "claimed" },
        { key: "photobooth", name: "Photobooth Natal", totalQty: 1, claimedQty: 0, status: "unclaimed" },
      ],
      checkinStatus: "attended",
      ticketDesign: "natal",
    });
    const decodedEdge = decodePngToRgba(natalEdgePng);
    expect(decodedEdge.width).toBe(1800);
    expect(
      decodeTicketFromImageData({
        data: new Uint8ClampedArray(decodedEdge.rgba),
        width: decodedEdge.width,
        height: decodedEdge.height,
      }),
    ).toBe(buildQrPayload(edgeCode));

    // 6. Mode tanpa kupon + Kontak Panitia resmi dari database (contact_info)
    const contactCode = "ROH-NATAL-6H3V8N";
    const natalNoContactPng = await renderTicketPng({
      ticketCode: contactCode,
      attendeeName: "Samuel Natanael",
      attendeeOrg: "SMK Plus Pelita Nusantara - X PPLG 1",
      eventTitle: "Ibadah & Perayaan Natal Bersama Rohkris 2026",
      startAt: "2026-12-19T10:00:00.000Z",
      endAt: "2026-12-19T14:00:00.000Z",
      eventLocation: "Auditorium SMK Plus Pelita Nusantara",
      contactInfo: null,
      benefits: [],
      checkinStatus: "unattended",
      ticketDesign: "natal",
    });
    const natalContactPng = await renderTicketPng({
      ticketCode: contactCode,
      attendeeName: "Samuel Natanael",
      attendeeOrg: "SMK Plus Pelita Nusantara - X PPLG 1",
      eventTitle: "Ibadah & Perayaan Natal Bersama Rohkris 2026",
      startAt: "2026-12-19T10:00:00.000Z",
      endAt: "2026-12-19T14:00:00.000Z",
      eventLocation: "Auditorium SMK Plus Pelita Nusantara",
      contactInfo: "WA Sekretariat Rohkris 0812-8899-7766",
      benefits: [],
      checkinStatus: "unattended",
      ticketDesign: "natal",
    });

    const decNoContact = decodePngToRgba(natalNoContactPng);
    const decWithContact = decodePngToRgba(natalContactPng);
    const footerCropA = cropRgba(decNoContact.rgba, 1800, 148, 748, 480, 30);
    const footerCropB = cropRgba(decWithContact.rgba, 1800, 148, 748, 480, 30);
    let diffPixels = 0;
    for (let i = 0; i < footerCropA.length; i += 4) {
      if (footerCropA[i] !== footerCropB[i] || footerCropA[i + 1] !== footerCropB[i + 1]) {
        diffPixels += 1;
      }
    }
    expect(diffPixels).toBeGreaterThan(80);
    expect(
      decodeTicketFromImageData({
        data: new Uint8ClampedArray(decWithContact.rgba),
        width: decWithContact.width,
        height: decWithContact.height,
      }),
    ).toBe(buildQrPayload(contactCode));

    // 7. Pastikan desain Classic tetap utuh
    const classicPng = await renderTicketPng({
      ticketCode: "ROH-REG26-1A2B3C",
      attendeeName: "Yohanes Immanuel Saputra",
      eventTitle: "Persekutuan Gabungan Rohkris",
      startAt: "2026-11-14T10:00:00.000Z",
      endAt: "2026-11-14T13:00:00.000Z",
      eventLocation: "Aula SMK Plus Pelita Nusantara",
      benefits: [{ key: "konsumsi", name: "Kupon Konsumsi" }],
      ticketDesign: "classic",
    });
    expect(decodePngToRgba(classicPng).width).toBe(1800);

    const outDir = process.env.TICKET_PREVIEW_OUT_DIR?.trim();
    if (outDir) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(path.join(outDir, "natal-v16-single.png"), natalSinglePng);
      writeFileSync(path.join(outDir, "natal-v16-group.png"), natalGroupPng);
      writeFileSync(path.join(outDir, "natal-v16-edge.png"), natalEdgePng);
      writeFileSync(path.join(outDir, "natal-v16-contact.png"), natalContactPng);

      const mobile360 = downscaleRgbaArea(
        decodedSingle.rgba,
        decodedSingle.width,
        decodedSingle.height,
        360,
      );
      writeFileSync(
        path.join(outDir, "natal-v16-mobile-360.png"),
        encodeRgbaToPng(new Uint8Array(mobile360.data.buffer), mobile360.width, mobile360.height),
      );
      writeFileSync(
        path.join(outDir, "natal-final-mobile-720.png"),
        encodeRgbaToPng(new Uint8Array(down720.data.buffer), down720.width, down720.height),
      );
      writeFileSync(path.join(outDir, "classic-single-preview.png"), classicPng);
    }
  }, 20_000);

  it("menyelesaikan path aset publik tiket & font ke berkas yang dapat dibaca di disk", () => {
    const bgPath = resolvePublicAssetPath(["tickets", "etiket-natal-bg.jpg"]);
    expect(existsSync(bgPath)).toBe(true);
    expect(readFileSync(bgPath).byteLength).toBeGreaterThan(1000);

    const fontPath = resolvePublicAssetPath(["fonts", "ticket", "Allison-Regular.ttf"]);
    expect(existsSync(fontPath)).toBe(true);
    expect(readFileSync(fontPath).byteLength).toBeGreaterThan(1000);
  });
});
