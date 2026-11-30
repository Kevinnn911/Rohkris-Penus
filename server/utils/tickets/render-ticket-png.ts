// File: server/utils/tickets/render-ticket-png.ts

import QRCode from "qrcode";

import { normalizeTicketDesign, type TicketDesignId } from "#shared/utils/tickets/designs";
import { extractTicketDateParts, generateBarcodeBars } from "#shared/utils/tickets/visual";
import {
  SoftwareCanvas2D,
  loadPosterImage,
  loadTicketTemplateImage,
} from "~~/server/utils/tickets/canvas2d";
import { encodeRgbaToPng } from "~~/server/utils/tickets/png";
import { buildQrPayload } from "~~/server/utils/tickets/qr";

/**
 * Mesin perender tunggal (Single-Source-of-Truth) untuk kartu E-Tiket fisik Tear-Off Stub
 * beresolusi 1800px penuh dalam format PNG RGBA murni JavaScript/TypeScript.
 * Digunakan seragam untuk lampiran inline email (CID), unduhan berkas PNG, dan tampilan web
 * sehingga 100% identik tanpa perbedaan sedikit pun di Desktop maupun Handphone.
 */

export type RenderTicketParticipant = {
  name: string;
  note?: string | null;
  checkinStatus?: "unattended" | "attended";
};

export type RenderTicketBenefit = {
  key: string;
  name: string;
  totalQty?: number;
  claimedQty?: number;
  status?: "unclaimed" | "claimed";
};

export type RenderTicketPngInput = {
  ticketCode: string;
  attendeeName: string;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: RenderTicketParticipant[];
  eventTitle: string;
  eventDate?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation?: string | null;
  contactInfo?: string | null;
  bannerUrl?: string | null;
  posterBytes?: Uint8Array | null;
  benefits?: RenderTicketBenefit[];
  checkinStatus?: "unattended" | "attended";
  ticketDesign?: TicketDesignId | string | null;
};

function traceNatalTicketContour(
  canvas: SoftwareCanvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cornerR: number,
  stubX: number,
  notchR: number,
): void {
  canvas.beginPath();
  canvas.moveTo(x + cornerR, y);
  canvas.lineTo(stubX - notchR, y);
  canvas.arc(stubX, y, notchR, Math.PI, 0, true);
  canvas.lineTo(x + w - cornerR, y);
  canvas.arc(x + w, y, cornerR, Math.PI, Math.PI / 2, true);
  canvas.lineTo(x + w, y + h - cornerR);
  canvas.arc(x + w, y + h, cornerR, -Math.PI / 2, Math.PI, true);
  canvas.lineTo(stubX + notchR, y + h);
  canvas.arc(stubX, y + h, notchR, 0, Math.PI, true);
  canvas.lineTo(x + cornerR, y + h);
  canvas.arc(x, y + h, cornerR, 0, -Math.PI / 2, true);
  canvas.lineTo(x, y + cornerR);
  canvas.arc(x, y, cornerR, Math.PI / 2, 0, true);
  canvas.closePath();
}

function traceTicketContour(
  canvas: SoftwareCanvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stubX: number,
  notchR: number,
): void {
  canvas.beginPath();
  canvas.moveTo(x + r, y);
  canvas.lineTo(stubX - notchR, y);
  canvas.arc(stubX, y, notchR, Math.PI, 0, true);
  canvas.lineTo(x + w - r, y);
  canvas.arc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  canvas.lineTo(x + w, y + h - r);
  canvas.arc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  canvas.lineTo(stubX + notchR, y + h);
  canvas.arc(stubX, y + h, notchR, 0, Math.PI, true);
  canvas.lineTo(x + r, y + h);
  canvas.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  canvas.lineTo(x, y + r);
  canvas.arc(x + r, y + r, r, Math.PI, (Math.PI * 3) / 2, false);
  canvas.closePath();
}

function rotatePoint(
  cx: number,
  cy: number,
  cosA: number,
  sinA: number,
  lx: number,
  ly: number,
): { x: number; y: number } {
  return {
    x: cx + lx * cosA - ly * sinA,
    y: cy + lx * sinA + ly * cosA,
  };
}

function traceRotatedRect(
  canvas: SoftwareCanvas2D,
  cx: number,
  cy: number,
  angleRad: number,
  lx: number,
  ly: number,
  w: number,
  h: number,
): void {
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const p0 = rotatePoint(cx, cy, cosA, sinA, lx, ly);
  const p1 = rotatePoint(cx, cy, cosA, sinA, lx + w, ly);
  const p2 = rotatePoint(cx, cy, cosA, sinA, lx + w, ly + h);
  const p3 = rotatePoint(cx, cy, cosA, sinA, lx, ly + h);
  canvas.beginPath();
  canvas.moveTo(p0.x, p0.y);
  canvas.lineTo(p1.x, p1.y);
  canvas.lineTo(p2.x, p2.y);
  canvas.lineTo(p3.x, p3.y);
  canvas.closePath();
}

function drawPopEditorialStrip(
  canvas: SoftwareCanvas2D,
  stripX: number,
  stripY: number,
  stripW: number,
  stripH: number,
): void {
  canvas.save();
  canvas.beginPath();
  canvas.rect(stripX, stripY, stripW, stripH);
  canvas.clip();

  canvas.setFillStyle("#c4b5fd");
  canvas.fillRect(stripX, stripY, stripW, stripH);

  const ink = "#0d0d0f";
  canvas.setStrokeStyle(ink);
  canvas.setLineWidth(5.5);
  canvas.setLineCap("round");

  // 1. Lingkaran biru langit kanan atas
  canvas.setFillStyle("#7dd3fc");
  canvas.beginPath();
  canvas.arc(stripX + stripW * 0.76, stripY + stripH * 0.135, 92, 0, Math.PI * 2);
  canvas.fill();
  canvas.stroke();

  // 2. Bintang pop kuning khas Rohkris (#f6f06a)
  const starCx = stripX + stripW * 0.56;
  const starCy = stripY + stripH * 0.29;
  canvas.setFillStyle("#f6f06a");
  canvas.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const angle = (i * Math.PI) / 6 - Math.PI / 2;
    const rad = i % 2 === 0 ? 86 : 42;
    const px = starCx + Math.cos(angle) * rad;
    const py = starCy + Math.sin(angle) * rad;
    if (i === 0) canvas.moveTo(px, py);
    else canvas.lineTo(px, py);
  }
  canvas.closePath();
  canvas.fill();
  canvas.stroke();

  // 3. Lingkaran hijau mint tengah
  canvas.setFillStyle("#4ade80");
  canvas.beginPath();
  canvas.arc(stripX + stripW * 0.78, stripY + stripH * 0.49, 98, 0, Math.PI * 2);
  canvas.fill();
  canvas.stroke();

  // 4. Blok tuts ritme hitam-putih miring 22 derajat
  const pianoCx = stripX + stripW * 0.62;
  const pianoCy = stripY + stripH * 0.665;
  const pianoAngle = (22 * Math.PI) / 180;
  canvas.setFillStyle("#ffffff");
  traceRotatedRect(canvas, pianoCx, pianoCy, pianoAngle, -105, -54, 210, 108);
  canvas.fill();
  canvas.stroke();

  canvas.setFillStyle(ink);
  const keyOffsets = [-80, -44, 6, 42];
  for (const kx of keyOffsets) {
    traceRotatedRect(canvas, pianoCx, pianoCy, pianoAngle, kx, -54, 20, 64);
    canvas.fill();
  }

  // 5. Lingkaran oranye & merah muda bawah
  canvas.setFillStyle("#fb923c");
  canvas.beginPath();
  canvas.arc(stripX + stripW * 0.45, stripY + stripH * 0.845, 96, 0, Math.PI * 2);
  canvas.fill();
  canvas.stroke();

  canvas.setFillStyle("#f472b6");
  canvas.beginPath();
  canvas.arc(stripX + stripW * 0.84, stripY + stripH * 0.948, 82, 0, Math.PI * 2);
  canvas.fill();
  canvas.stroke();

  // 6. Lencana salib putih di tengah komposisi
  const badgeX = stripX + stripW * 0.66;
  const badgeY = stripY + stripH * 0.528;
  canvas.setFillStyle("#ffffff");
  canvas.beginPath();
  canvas.arc(badgeX, badgeY, 28, 0, Math.PI * 2);
  canvas.fill();
  canvas.stroke();

  canvas.beginPath();
  canvas.moveTo(badgeX, badgeY - 16);
  canvas.lineTo(badgeX, badgeY + 16);
  canvas.moveTo(badgeX - 16, badgeY);
  canvas.lineTo(badgeX + 16, badgeY);
  canvas.stroke();

  canvas.restore();
}

function formatCouponLabel(benefit: RenderTicketBenefit): string {
  const total = Math.max(1, benefit.totalQty ?? 1);
  const claimed = Math.max(0, benefit.claimedQty ?? 0);
  if (total <= 1) return benefit.name;
  if (benefit.status === "claimed" || claimed >= total) {
    return `${total}x ${benefit.name}`;
  }
  if (claimed > 0) {
    return `${total - claimed}/${total} ${benefit.name}`;
  }
  return `${total}x ${benefit.name}`;
}

export async function renderTicketPng(input: RenderTicketPngInput): Promise<Buffer> {
  const designId = normalizeTicketDesign(input.ticketDesign);
  if (designId === "natal") {
    return renderNatalTicketPng(input);
  }
  return renderClassicTicketPng(input);
}

/**
 * Emblem resmi Rohkris (selaras LogoMark pada Navbar): lencana persegi membulat zamrud tua
 * dengan ikon salib emas kontras tinggi.
 */
function drawRohkrisEmblem(
  canvas: SoftwareCanvas2D,
  x: number,
  y: number,
  size: number,
): void {
  canvas.save();
  canvas.setFillStyle("#113e32");
  canvas.beginPath();
  canvas.roundRect(x, y, size, size, 8);
  canvas.fill();

  const cx = x + size * 0.5;
  const vTop = y + size * 0.2;
  const vBot = y + size * 0.8;
  const hY = y + size * 0.42;
  const hHalf = size * 0.23;

  canvas.setStrokeStyle("#f2d488");
  canvas.setLineWidth(3.4);
  canvas.setLineCap("round");
  canvas.beginPath();
  canvas.moveTo(cx, vTop);
  canvas.lineTo(cx, vBot);
  canvas.moveTo(cx - hHalf, hY);
  canvas.lineTo(cx + hHalf, hY);
  canvas.stroke();
  canvas.restore();
}

async function renderNatalTicketPng(input: RenderTicketPngInput): Promise<Buffer> {
  const width = 1800;
  const cardX = 28;
  const cardY = 28;
  const cardW = width - cardX * 2;
  const baseCardH = Math.round(cardW * (1081 / 1921)); // 981px sesuai rasio 16:9 cover Natal

  const participants = input.participants ?? [];
  const benefits = input.benefits ?? [];
  const dateParts = extractTicketDateParts(input.startAt, input.endAt, input.eventDate);
  const cleanRepName = input.representativeName?.trim() || null;
  const cleanRepPhone = input.representativePhone?.trim() || input.attendeePhone?.trim() || null;
  const cleanContactInfo = input.contactInfo?.trim() || null;
  const hasParticipantList = participants.length > 0;
  const effectiveCount = Math.max(
    1,
    input.participantCount ?? (hasParticipantList ? participants.length : 1),
  );
  const isGroupTicket = hasParticipantList || effectiveCount > 1;
  const isSeparateMemberTicket =
    cleanRepName !== null &&
    !isGroupTicket &&
    cleanRepName.toLowerCase() !== input.attendeeName.trim().toLowerCase();

  const orgOrContact =
    input.attendeeOrg?.trim() ||
    cleanRepPhone ||
    input.attendeeEmail?.trim() ||
    "SMK Plus Pelita Nusantara";
  const lokasiTampil = input.eventLocation?.trim() || "SMK Plus Pelita Nusantara";
  const cleanTitle = input.eventTitle.trim() || "Perayaan Natal Bersama";
  const attended = input.checkinStatus === "attended";

  const cardH = baseCardH;
  const height = cardH + cardY * 2;
  const cornerR = Math.round(cardW * (41 / 1921));
  const stubX = cardX + Math.round(cardW * (1343 / 1921));
  const notchR = Math.round(cardW * (41 / 1921));

  // Palet kontras tinggi (WCAG AAA >= 8.0:1 di atas krem #f4efe4 untuk keterbacaan layar ponsel)
  const inkPrimary = "#0b221b";
  const inkSecondary = "#1e3f33";
  const inkAccent = "#6f1415";
  const dividerColor = "#8f7236";
  const neutralRule = "rgba(30, 63, 51, 0.22)";

  // Sumbu linier tunggal kiri-kanan (X: 148..1148, lebar 1000px)
  const leftX = 148;
  const rightX = 1148;
  const contentW = rightX - leftX;

  const canvas = new SoftwareCanvas2D(width, height, "#f3f3f1");

  // 1. Masking kontur tiket Natal (sudut cekung + punch notch setengah lingkaran)
  canvas.save();
  traceNatalTicketContour(canvas, cardX, cardY, cardW, cardH, cornerR, stubX, notchR);
  canvas.setFillStyle("#113e32");
  canvas.fill();

  traceNatalTicketContour(canvas, cardX, cardY, cardW, cardH, cornerR, stubX, notchR);
  canvas.clip();

  // 2. Gambar cover utama Natal (etiket-natal-bg.jpg) secara utuh 100%
  const natalBg = await loadTicketTemplateImage("etiket-natal-bg.jpg");
  if (natalBg) {
    canvas.drawImageStretch(natalBg, cardX, cardY, cardW, cardH);
  } else {
    canvas.setFillStyle("#113e32");
    canvas.fillRect(cardX, cardY, stubX - cardX, cardH);
    canvas.setFillStyle("#6f1415");
    canvas.fillRect(stubX, cardY, cardX + cardW - stubX, cardH);
    canvas.setFillStyle("#f4efe4");
    canvas.fillRect(cardX + 42, cardY + 38, stubX - cardX - 84, cardH - 76);
  }

  // 3. Jalur lubang perforasi sobekan (#f3f3f1) presisi menyambung notch atas & bawah
  canvas.save();
  canvas.setFillStyle("#f3f3f1");
  const perfStartY = cardY + notchR + 14;
  const perfEndY = cardY + cardH - notchR - 14;
  for (let py = perfStartY; py <= perfEndY; py += 18) {
    canvas.beginPath();
    canvas.arc(stubX, py, 3.1, 0, Math.PI * 2);
    canvas.fill();
  }
  canvas.restore();

  // =========================================================================
  // PANEL KIRI - HIERARKI TENANG BERBASIS WHITESPACE & IDENTITAS INSTITUSI
  // =========================================================================

  // --- BLOK 1: Logo Sekolah (SMK Plus PNB) + Logo Rohkris + Nama Penyelenggara ---
  const brandTopY = 96;
  const emblemSize = 56;
  const brandCy = brandTopY + emblemSize * 0.5;
  const [schoolLogo, officialLogo] = await Promise.all([
    loadTicketTemplateImage("logo-smk-pnb-clean.png"),
    loadTicketTemplateImage("logo-rohkris-clean.png"),
  ]);

  let brandCursorX = leftX;
  if (schoolLogo) {
    canvas.drawImageAreaFit(schoolLogo, brandCursorX, brandTopY, emblemSize, emblemSize);
    brandCursorX += emblemSize + 10;
  }
  if (officialLogo) {
    canvas.drawImageAreaFit(officialLogo, brandCursorX, brandTopY, emblemSize, emblemSize);
    brandCursorX += emblemSize + 16;
  } else if (!schoolLogo) {
    drawRohkrisEmblem(canvas, brandCursorX, brandTopY, emblemSize);
    brandCursorX += emblemSize + 14;
  } else {
    brandCursorX += 6;
  }

  canvas.fillText("ROHKRIS SMK PLUS PELITA NUSANTARA", brandCursorX, brandCy, {
    weight: "bold",
    fontSize: 19,
    color: inkPrimary,
    align: "left",
    baseline: "middle",
    letterSpacingEm: 0.04,
  });

  const ticketTypeLabel = isGroupTicket
    ? `E-TIKET ROMBONGAN (${effectiveCount} PESERTA)`
    : "E-TIKET RESMI";
  canvas.fillText(ticketTypeLabel, rightX, brandCy, {
    weight: "bold",
    fontSize: 16,
    color: inkAccent,
    align: "right",
    baseline: "middle",
    letterSpacingEm: 0.06,
  });

  let bottomDivY = 668;
  if (hasParticipantList) {
    // --- BLOK 2 (ROMBONGAN): Judul Acara Seimbang Maksimal 2 Baris ---
    let gTitleSize = 48;
    let gTitleLines = canvas.wrapBalancedLines(cleanTitle, contentW, 2, "serif", gTitleSize, 0.002);
    if (gTitleLines.length === 1 && cleanTitle.length > 28) {
      gTitleSize = 50;
      gTitleLines = canvas.wrapBalancedLines(cleanTitle, contentW, 2, "serif", gTitleSize, 0.002);
    }
    const gTitleStep = Math.round(gTitleSize * 1.12);
    let gTitleY = 166;
    for (const line of gTitleLines) {
      canvas.fillText(line, leftX, gTitleY, {
        weight: "serif",
        fontSize: gTitleSize,
        color: inkPrimary,
        align: "left",
        baseline: "top",
        letterSpacingEm: 0.002,
      });
      gTitleY += gTitleStep;
    }

    // Satu-satunya garis pembatas emas utama di bawah judul acara
    const div1Y = Math.max(274, gTitleY + 12);
    canvas.setStrokeStyle(dividerColor);
    canvas.setLineWidth(1.6);
    canvas.beginPath();
    canvas.moveTo(leftX, div1Y);
    canvas.lineTo(rightX, div1Y);
    canvas.stroke();

    // --- BLOK 3 (ROMBONGAN): Perwakilan & Daftar Peserta Kontras Tinggi ---
    const repY = div1Y + 16;
    const repNameDisplay = isSeparateMemberTicket
      ? input.attendeeName
      : cleanRepName || input.attendeeName;

    canvas.fillText("PERWAKILAN PENDAFTAR", leftX, repY, {
      weight: "bold",
      fontSize: 15,
      color: inkSecondary,
      align: "left",
      baseline: "top",
      letterSpacingEm: 0.06,
    });

    if (cleanRepPhone) {
      canvas.fillText(`WA: ${cleanRepPhone}`, rightX, repY + 1, {
        weight: "mono",
        fontSize: 16,
        color: inkSecondary,
        align: "right",
        baseline: "top",
      });
    }

    const repCombined = `${repNameDisplay}  -  ${orgOrContact}`;
    canvas.fillText(
      canvas.fitText(repCombined, contentW, "bold", 24),
      leftX,
      repY + 23,
      {
        weight: "bold",
        fontSize: 24,
        color: inkPrimary,
        align: "left",
        baseline: "top",
      },
    );

    const listHeaderY = repY + 60;
    canvas.fillText(
      `DAFTAR PESERTA (${participants.length} ORANG)`,
      leftX,
      listHeaderY,
      {
        weight: "bold",
        fontSize: 15,
        color: inkSecondary,
        align: "left",
        baseline: "top",
        letterSpacingEm: 0.06,
      },
    );

    const attendedCount = participants.filter((p) => p.checkinStatus === "attended").length;
    if (attendedCount > 0) {
      canvas.fillText(
        `Status Kehadiran: ${attendedCount}/${participants.length} Hadir`,
        rightX,
        listHeaderY,
        {
          weight: "bold",
          fontSize: 14,
          color: "#14533a",
          align: "right",
          baseline: "top",
        },
      );
    }

    const listTopY = listHeaderY + 24;
    const listBotY = 514;
    const availH = Math.max(102, listBotY - listTopY);
    const cols = participants.length > 6 ? 3 : 2;
    const maxDisplay = Math.min(participants.length, cols * 4);
    const rows = Math.max(1, Math.ceil(maxDisplay / cols));
    const rowH = availH / rows;
    const colGap = 24;
    const colW = (contentW - colGap * (cols - 1)) / cols;
    const itemFont = cols === 3 ? 16 : 18;

    for (let i = 0; i < maxDisplay; i += 1) {
      const member = participants[i]!;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const itemX = leftX + col * (colW + colGap);
      const itemCy = listTopY + row * rowH + rowH * 0.5;
      const isOverflow = i === maxDisplay - 1 && participants.length > maxDisplay;

      if (isOverflow) {
        canvas.fillText(
          `+${participants.length - maxDisplay + 1} peserta lainnya`,
          itemX,
          itemCy,
          {
            weight: "semibold",
            fontSize: itemFont,
            color: inkSecondary,
            align: "left",
            baseline: "middle",
          },
        );
        continue;
      }

      const numStr = `${i + 1}.`;
      canvas.fillText(numStr, itemX, itemCy, {
        weight: "bold",
        fontSize: itemFont,
        color: inkSecondary,
        align: "left",
        baseline: "middle",
      });

      const numOffset = 28;
      const notePart = member.note?.trim() ? ` (${member.note.trim()})` : "";
      const fullMemberText = canvas.fitText(
        `${member.name}${notePart}`,
        colW - numOffset - 6,
        "semibold",
        itemFont,
      );
      canvas.fillText(fullMemberText, itemX + numOffset, itemCy, {
        weight: "semibold",
        fontSize: itemFont,
        color: inkPrimary,
        align: "left",
        baseline: "middle",
      });
    }

    // --- BLOK 4 & 5 (ROMBONGAN): Dipisahkan Whitespace Bersih Tanpa Garis Emas Berulang ---
    const schedGroupY = 530;
    canvas.fillText("TANGGAL & WAKTU", leftX, schedGroupY, {
      weight: "bold",
      fontSize: 15,
      color: inkSecondary,
      align: "left",
      baseline: "top",
      letterSpacingEm: 0.06,
    });

    const groupScheduleLine = `${dateParts.fullDateLabel}   |   ${dateParts.consistentTimeLabel}`;
    canvas.fillText(
      canvas.fitText(groupScheduleLine, contentW, "bold", 23),
      leftX,
      schedGroupY + 23,
      {
        weight: "bold",
        fontSize: 23,
        color: inkPrimary,
        align: "left",
        baseline: "top",
      },
    );

    const locGroupY = 598;
    canvas.fillText("LOKASI KEGIATAN", leftX, locGroupY, {
      weight: "bold",
      fontSize: 15,
      color: inkSecondary,
      align: "left",
      baseline: "top",
      letterSpacingEm: 0.06,
    });
    canvas.fillText(
      canvas.fitText(lokasiTampil, contentW, "bold", 23),
      leftX,
      locGroupY + 23,
      {
        weight: "bold",
        fontSize: 23,
        color: inkPrimary,
        align: "left",
        baseline: "top",
      },
    );
  } else {
    // --- BLOK 2 (INDIVIDU): Judul Acara Seimbang, Maksimal 2 Baris ---
    let sTitleSize = 56;
    let sTitleLines = canvas.wrapBalancedLines(cleanTitle, contentW, 2, "serif", sTitleSize, 0.002);
    if (sTitleLines.length === 1) {
      sTitleSize = 60;
      sTitleLines = canvas.wrapBalancedLines(cleanTitle, contentW, 2, "serif", sTitleSize, 0.002);
    }
    const sTitleStep = Math.round(sTitleSize * 1.12);
    let sTitleY = sTitleLines.length === 1 ? 188 : 168;
    for (const line of sTitleLines) {
      canvas.fillText(line, leftX, sTitleY, {
        weight: "serif",
        fontSize: sTitleSize,
        color: inkPrimary,
        align: "left",
        baseline: "top",
        letterSpacingEm: 0.002,
      });
      sTitleY += sTitleStep;
    }

    // Satu-satunya garis pembatas emas utama di bawah judul acara
    const div1Y = Math.max(308, sTitleY + 18);
    canvas.setStrokeStyle(dividerColor);
    canvas.setLineWidth(1.6);
    canvas.beginPath();
    canvas.moveTo(leftX, div1Y);
    canvas.lineTo(rightX, div1Y);
    canvas.stroke();

    // --- BLOK 3 (INDIVIDU): Nama Peserta sebagai Fokus Personal Utama ---
    const pBlockY = div1Y + 22;
    canvas.fillText(
      isGroupTicket && cleanRepName ? "PERWAKILAN PENDAFTAR" : "NAMA PESERTA",
      leftX,
      pBlockY,
      {
        weight: "bold",
        fontSize: 16,
        color: inkSecondary,
        align: "left",
        baseline: "top",
        letterSpacingEm: 0.06,
      },
    );

    const primaryName = isSeparateMemberTicket
      ? input.attendeeName
      : cleanRepName || input.attendeeName;
    const pNameSize =
      canvas.measureTextWidth(primaryName, "bold", 46) <= contentW
        ? 46
        : canvas.measureTextWidth(primaryName, "bold", 38) <= contentW
          ? 38
          : 32;
    canvas.fillText(
      canvas.fitText(primaryName, contentW, "bold", pNameSize),
      leftX,
      pBlockY + 26,
      {
        weight: "bold",
        fontSize: pNameSize,
        color: inkPrimary,
        align: "left",
        baseline: "top",
      },
    );

    const subAttendeeLine =
      isSeparateMemberTicket && cleanRepName
        ? `${orgOrContact}  |  Perwakilan: ${cleanRepName}`
        : orgOrContact;
    canvas.fillText(
      canvas.fitText(subAttendeeLine, contentW, "semibold", 22),
      leftX,
      pBlockY + 86,
      {
        weight: "semibold",
        fontSize: 22,
        color: inkSecondary,
        align: "left",
        baseline: "top",
      },
    );

    // --- BLOK 4 (INDIVIDU): Tanggal & Waktu (Dipisahkan Whitespace Bersih Tanpa Garis Form) ---
    const dtBlockY = pBlockY + 144;
    canvas.fillText("TANGGAL & WAKTU", leftX, dtBlockY, {
      weight: "bold",
      fontSize: 16,
      color: inkSecondary,
      align: "left",
      baseline: "top",
      letterSpacingEm: 0.06,
    });

    const fullScheduleText = `${dateParts.fullDateLabel}   |   ${dateParts.consistentTimeLabel}`;
    const schedFontSize =
      canvas.measureTextWidth(fullScheduleText, "bold", 28) <= contentW ? 28 : 25;
    canvas.fillText(
      canvas.fitText(fullScheduleText, contentW, "bold", schedFontSize),
      leftX,
      dtBlockY + 26,
      {
        weight: "bold",
        fontSize: schedFontSize,
        color: inkPrimary,
        align: "left",
        baseline: "top",
      },
    );

    // --- BLOK 5 (INDIVIDU): Lokasi Kegiatan (Dipisahkan Whitespace Terukur) ---
    const locBlockY = dtBlockY + 84;
    canvas.fillText("LOKASI KEGIATAN", leftX, locBlockY, {
      weight: "bold",
      fontSize: 16,
      color: inkSecondary,
      align: "left",
      baseline: "top",
      letterSpacingEm: 0.06,
    });

    const locLines = canvas.wrapLines(lokasiTampil, contentW, 2, "bold", 26);
    let ly = locBlockY + 26;
    for (const lLine of locLines) {
      canvas.fillText(lLine, leftX, ly, {
        weight: "bold",
        fontSize: 26,
        color: inkPrimary,
        align: "left",
        baseline: "top",
      });
      ly += 33;
    }
    bottomDivY = Math.max(658, ly + 18);
  }

  // --- BLOK 6 (BERSAMA): Pembatas Netral Halus + Fasilitas & ID TIKET + Pengesahan & Situs Resmi ---
  canvas.setStrokeStyle(neutralRule);
  canvas.setLineWidth(1.3);
  canvas.beginPath();
  canvas.moveTo(leftX, bottomDivY);
  canvas.lineTo(rightX, bottomDivY);
  canvas.stroke();

  const facEyebrowY = bottomDivY + 16;
  const tagY = facEyebrowY + 26;
  const tagH = 42;
  const tagCy = tagY + tagH * 0.5;
  let leftBandEndX = leftX;

  if (benefits.length > 0) {
    canvas.fillText("FASILITAS TERMASUK", leftX, facEyebrowY, {
      weight: "bold",
      fontSize: 15,
      color: inkSecondary,
      align: "left",
      baseline: "top",
      letterSpacingEm: 0.06,
    });

    let tagX = leftX;
    const maxTagRightX = 568;
    let renderedCount = 0;
    for (let i = 0; i < benefits.length; i += 1) {
      const b = benefits[i]!;
      const total = Math.max(1, b.totalQty ?? 1);
      const claimed = Math.max(0, b.claimedQty ?? 0);
      const fullyClaimed = b.status === "claimed" || claimed >= total;
      const remainingAfter = benefits.length - i - 1;
      const reserveOverflowW = remainingAfter > 0 ? 74 : 0;
      const label = canvas.fitText(formatCouponLabel(b), 220, "semibold", 17);
      const tw = canvas.measureTextWidth(label, "semibold", 17);
      const boxW = tw + 32;
      if (tagX + boxW + reserveOverflowW > maxTagRightX && tagX !== leftX) break;

      canvas.setFillStyle(fullyClaimed ? "#e7e2d5" : "#ffffff");
      canvas.beginPath();
      canvas.roundRect(tagX, tagY, boxW, tagH, 11);
      canvas.fill();
      canvas.setStrokeStyle(fullyClaimed ? "#6b665c" : inkSecondary);
      canvas.setLineWidth(1.6);
      canvas.stroke();

      canvas.fillText(label, tagX + 16, tagCy, {
        weight: "semibold",
        fontSize: 17,
        color: fullyClaimed ? "#5c574f" : inkPrimary,
        align: "left",
        baseline: "middle",
      });

      if (fullyClaimed) {
        canvas.setStrokeStyle("#5c574f");
        canvas.setLineWidth(2);
        canvas.beginPath();
        canvas.moveTo(tagX + 12, tagCy);
        canvas.lineTo(tagX + boxW - 12, tagCy);
        canvas.stroke();
      }

      tagX += boxW + 10;
      leftBandEndX = tagX;
      renderedCount += 1;
    }

    const overflowBenefits = benefits.length - renderedCount;
    if (overflowBenefits > 0) {
      const moreLabel = `+${overflowBenefits}`;
      const moreW = canvas.measureTextWidth(moreLabel, "bold", 16) + 26;
      if (tagX + moreW <= maxTagRightX + 12) {
        canvas.setFillStyle("#ede7d9");
        canvas.beginPath();
        canvas.roundRect(tagX, tagY, moreW, tagH, 11);
        canvas.fill();
        canvas.setStrokeStyle(inkSecondary);
        canvas.setLineWidth(1.4);
        canvas.stroke();
        canvas.fillText(moreLabel, tagX + 13, tagCy, {
          weight: "bold",
          fontSize: 16,
          color: inkPrimary,
          align: "left",
          baseline: "middle",
        });
        leftBandEndX = tagX + moreW + 10;
      }
    }
  } else {
    canvas.fillText("STATUS REGISTRASI", leftX, facEyebrowY, {
      weight: "bold",
      fontSize: 15,
      color: inkSecondary,
      align: "left",
      baseline: "top",
      letterSpacingEm: 0.06,
    });
    const statusBadgeText = attended ? "Sudah Hadir" : "Terdaftar Resmi";
    const sbW = canvas.measureTextWidth(statusBadgeText, "semibold", 17) + 32;
    canvas.setFillStyle("#ffffff");
    canvas.beginPath();
    canvas.roundRect(leftX, tagY, sbW, tagH, 11);
    canvas.fill();
    canvas.setStrokeStyle(inkSecondary);
    canvas.setLineWidth(1.6);
    canvas.stroke();
    canvas.fillText(statusBadgeText, leftX + 16, tagCy, {
      weight: "semibold",
      fontSize: 17,
      color: inkPrimary,
      align: "left",
      baseline: "middle",
    });
    leftBandEndX = leftX + sbW + 14;
  }

  // ID TIKET eksplisit pada Panel Utama (sejajar rapi di kanan Fasilitas, ruang aman >= 210px)
  const idDividerX = Math.max(336, Math.min(578, leftBandEndX + 6));
  const idColX = idDividerX + 16;
  canvas.setStrokeStyle(neutralRule);
  canvas.setLineWidth(1.2);
  canvas.beginPath();
  canvas.moveTo(idDividerX, facEyebrowY + 2);
  canvas.lineTo(idDividerX, tagY + tagH - 2);
  canvas.stroke();

  canvas.fillText("ID TIKET", idColX, facEyebrowY, {
    weight: "bold",
    fontSize: 15,
    color: inkSecondary,
    align: "left",
    baseline: "top",
    letterSpacingEm: 0.06,
  });
  canvas.fillText(
    canvas.fitText(input.ticketCode, 804 - idColX, "mono", 19),
    idColX,
    tagCy,
    {
      weight: "mono",
      fontSize: 19,
      color: inkPrimary,
      align: "left",
      baseline: "middle",
      letterSpacingEm: 0.02,
    },
  );

  // Blok Pengesahan Kanan Bawah (Kompak & Terjangkar Rapi, Garis Netral Bukan Emas)
  const ketuaName = "Benedicta Aurellia Ferdian";
  const ketuaNameW = canvas.measureTextWidth(ketuaName, "bold", 19);
  const sigCurveW = canvas.measureTextWidth("Benedicta Aurellia", "signature", 64);
  const sigSpanW = Math.max(ketuaNameW, sigCurveW);
  const sigCx = rightX - sigSpanW * 0.5;
  const footerBaselineY = 902;
  const nameBaselineY = footerBaselineY - 40;
  const nameRuleY = footerBaselineY - 28;
  const sigBaselineY = nameBaselineY - 48;
  const salutationY = Math.max(bottomDivY + 18, sigBaselineY - 82);

  canvas.fillText("Hormat kami,", sigCx, salutationY, {
    weight: "semibold",
    fontSize: 15,
    color: inkSecondary,
    align: "center",
    baseline: "top",
  });

  canvas.fillText("Benedicta Aurellia", sigCx, sigBaselineY, {
    weight: "signature",
    fontSize: 64,
    color: inkPrimary,
    align: "center",
    baseline: "alphabetic",
    angleDeg: -4,
  });

  canvas.save();
  canvas.setStrokeStyle("rgba(11, 34, 27, 0.78)");
  canvas.setLineWidth(1.5);
  canvas.setLineCap("round");
  canvas.beginPath();
  canvas.moveTo(sigCx - 88, sigBaselineY + 14);
  canvas.bezierCurveTo(
    sigCx - 16,
    sigBaselineY + 2,
    sigCx + 40,
    sigBaselineY + 11,
    sigCx + 96,
    sigBaselineY - 1,
  );
  canvas.stroke();
  canvas.restore();

  canvas.fillText(ketuaName, sigCx, nameBaselineY, {
    weight: "bold",
    fontSize: 19,
    color: inkPrimary,
    align: "center",
    baseline: "alphabetic",
  });

  canvas.setStrokeStyle("rgba(11, 34, 27, 0.42)");
  canvas.setLineWidth(1.3);
  canvas.beginPath();
  canvas.moveTo(sigCx - ketuaNameW * 0.5, nameRuleY);
  canvas.lineTo(sigCx + ketuaNameW * 0.5, nameRuleY);
  canvas.stroke();

  canvas.fillText("Ketua Pelaksana", sigCx, footerBaselineY, {
    weight: "semibold",
    fontSize: 15,
    color: inkSecondary,
    align: "center",
    baseline: "alphabetic",
    letterSpacingEm: 0.03,
  });

  // Kontak panitia opsional sejajar garis kiri di bawah baris fasilitas (tanpa teks URL di area ornamen bawah)
  if (cleanContactInfo) {
    canvas.fillText(
      canvas.fitText(`KONTAK PANITIA: ${cleanContactInfo}`, 620, "bold", 13),
      leftX,
      tagY + tagH + 16,
      {
        weight: "bold",
        fontSize: 13,
        color: inkSecondary,
        align: "left",
        baseline: "top",
        letterSpacingEm: 0.04,
      },
    );
  }

  // =========================================================================
  // PANEL KANAN - PANEL CHECK-IN MANDIRI (QR + Instruksi Jelas + ID TIKET)
  // =========================================================================
  const qrBoxX = cardX + Math.round(cardW * 0.7496);
  const qrBoxY = cardY + Math.round(cardH * 0.0703);
  const qrBoxW = Math.round(cardW * (0.9552 - 0.7496));
  const qrBoxH = Math.round(cardH * (0.4366 - 0.0703));
  const qrCenterX = qrBoxX + qrBoxW * 0.5;
  const qrCornerRadius = 28;

  // Tutup sudut siku bawaan cover pada 4 pojok kotak QR menggunakan tekstur marun asli di sebelahnya
  const patchSampleStartX = Math.max(cardX + 4, qrBoxX - 32);
  const patchSampleW = 28;
  const healTop = Math.max(cardY, qrBoxY - 3);
  const healBot = Math.min(cardY + cardH - 1, qrBoxY + qrBoxH + 3);
  const healLeft = Math.max(cardX, qrBoxX - 3);
  const healRight = Math.min(cardX + cardW - 1, qrBoxX + qrBoxW + 3);

  for (let py = healTop; py <= healBot; py += 1) {
    for (let px = healLeft; px <= healRight; px += 1) {
      const inTopOrBotBand =
        py < qrBoxY + qrCornerRadius + 2 || py > qrBoxY + qrBoxH - qrCornerRadius - 2;
      const inLeftOrRightBand =
        px < qrBoxX + qrCornerRadius + 2 || px > qrBoxX + qrBoxW - qrCornerRadius - 2;
      if (!inTopOrBotBand && !inLeftOrRightBand) continue;

      const sampleX = patchSampleStartX + ((px - healLeft) % patchSampleW);
      const srcIdx = (py * width + sampleX) * 4;
      const dstIdx = (py * width + px) * 4;
      canvas.rgba[dstIdx] = canvas.rgba[srcIdx]!;
      canvas.rgba[dstIdx + 1] = canvas.rgba[srcIdx + 1]!;
      canvas.rgba[dstIdx + 2] = canvas.rgba[srcIdx + 2]!;
      canvas.rgba[dstIdx + 3] = 255;
    }
  }

  // Kotak putih murni (#ffffff) dengan sudut melengkung halus (radius 28px)
  canvas.setFillStyle("#ffffff");
  canvas.beginPath();
  canvas.roundRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH, qrCornerRadius);
  canvas.fill();

  // QR Code berukuran besar memenuhi kotak putih tanpa teks di dalamnya
  const qrData = QRCode.create(buildQrPayload(input.ticketCode), {
    errorCorrectionLevel: "Q",
  });
  const moduleCount = qrData.modules.size;
  const quietModules = 2;
  const totalQrModules = moduleCount + quietModules * 2;
  const availQrSpan = Math.min(qrBoxW - 16, qrBoxH - 16);
  const qrModPx = Math.max(2, Math.floor(availQrSpan / totalQrModules));
  const qrGridPx = totalQrModules * qrModPx;
  const qrOriginX = Math.round(qrCenterX - qrGridPx * 0.5);
  const qrOriginY = Math.round(qrBoxY + (qrBoxH - qrGridPx) * 0.5);

  canvas.setFillStyle("#0d0d0f");
  for (let r = 0; r < moduleCount; r += 1) {
    const py = qrOriginY + (r + quietModules) * qrModPx;
    for (let c = 0; c < moduleCount; c += 1) {
      if (qrData.modules.get(r, c)) {
        const px = qrOriginX + (c + quietModules) * qrModPx;
        canvas.fillRect(px, py, qrModPx, qrModPx);
      }
    }
  }

  // Instruksi eksplisit di pita marun tepat di bawah kotak QR (tanpa mengecilkan QR)
  const stubPadLeft = qrBoxX;
  const stubPadRight = qrBoxX + qrBoxW;
  const stubInnerW = qrBoxW;
  const redLine1Y = cardY + Math.round(cardH * 0.4981);
  const redLine2Y = cardY + Math.round(cardH * 0.6355);
  const qrInstructionY = Math.round((qrBoxY + qrBoxH + redLine1Y) * 0.5) + 1;

  canvas.fillText("TUNJUKKAN QR SAAT REGISTRASI", qrCenterX, qrInstructionY, {
    weight: "bold",
    fontSize: 14,
    color: "#f5deb3",
    align: "center",
    baseline: "middle",
    letterSpacingEm: 0.06,
  });

  // Ringkasan Tanggal, Waktu (100% konsisten), & Status Tiket dengan ukuran lebih terbaca
  const stubRows: Array<{ label: string; value: string; color?: string }> = [
    { label: "TANGGAL", value: dateParts.longDateOnlyLabel },
    { label: "WAKTU", value: dateParts.consistentTimeLabel },
  ];
  if (isGroupTicket) {
    stubRows.push({ label: "PESERTA", value: `${effectiveCount} Orang` });
  }
  stubRows.push({
    label: "STATUS",
    value: attended ? "SUDAH HADIR" : "TERDAFTAR",
    color: attended ? "#bbf7d0" : "#ffffff",
  });

  const betweenBandH = redLine2Y - redLine1Y;
  const rowStep = stubRows.length >= 4 ? 28 : 36;
  const totalRowsSpan = (stubRows.length - 1) * rowStep;
  let metaRowY = Math.round(redLine1Y + (betweenBandH - totalRowsSpan) * 0.5) + 2;

  for (const row of stubRows) {
    const labelSize = stubRows.length >= 4 ? 14 : 15;
    const valSize = stubRows.length >= 4 ? 15 : 17;

    canvas.fillText(row.label, stubPadLeft, metaRowY, {
      weight: "bold",
      fontSize: labelSize,
      color: "#f5deb3",
      align: "left",
      baseline: "middle",
      letterSpacingEm: 0.05,
    });

    const fittedVal = canvas.fitText(row.value, stubInnerW - 108, "bold", valSize);
    canvas.fillText(fittedVal, stubPadRight, metaRowY, {
      weight: "bold",
      fontSize: valSize,
      color: row.color ?? "#ffffff",
      align: "right",
      baseline: "middle",
    });
    metaRowY += rowStep;
  }

  // Barcode 1D Standar ISO Code-128B diperbesar dengan sudut melengkung halus (radius 18px)
  const barcodeBoxX = stubPadLeft;
  const barcodeBoxW = stubInnerW;
  const barcodeBoxY = redLine2Y + 20;
  const barcodeBoxH = 124;

  canvas.setFillStyle("#ffffff");
  canvas.beginPath();
  canvas.roundRect(barcodeBoxX, barcodeBoxY, barcodeBoxW, barcodeBoxH, 18);
  canvas.fill();

  const rawBarcodeSegments = generateBarcodeBars(input.ticketCode);
  const firstDarkIdx = rawBarcodeSegments.findIndex((s) => s.dark);
  let lastDarkIdx = rawBarcodeSegments.length - 1;
  while (lastDarkIdx > firstDarkIdx && !rawBarcodeSegments[lastDarkIdx]?.dark) {
    lastDarkIdx -= 1;
  }
  const barcodeSegments =
    firstDarkIdx >= 0
      ? rawBarcodeSegments.slice(firstDarkIdx, lastDarkIdx + 1)
      : rawBarcodeSegments;
  const totalUnits = barcodeSegments.reduce((acc, s) => acc + s.weight, 0);
  const barcodeH = 94;
  const barcodeY = barcodeBoxY + Math.round((barcodeBoxH - barcodeH) * 0.5);
  const startBarX = barcodeBoxX + 20;
  const availW = barcodeBoxW - 40;
  let unitCursor = 0;
  canvas.setFillStyle("#0d0d0f");
  for (const seg of barcodeSegments) {
    const x0 = Math.round(startBarX + (unitCursor / totalUnits) * availW);
    const x1 = Math.round(startBarX + ((unitCursor + seg.weight) / totalUnits) * availW);
    if (seg.dark) {
      canvas.fillRect(x0, barcodeY, Math.max(1, x1 - x0), barcodeH);
    }
    unitCursor += seg.weight;
  }

  // Identitas Tiket Eksplisit (ID TIKET) dalam Teks Kontras Tinggi
  canvas.fillText(input.ticketCode, qrCenterX, barcodeBoxY + barcodeBoxH + 32, {
    weight: "mono",
    fontSize: 23,
    color: "#ffffff",
    align: "center",
    baseline: "middle",
    letterSpacingEm: 0.05,
  });

  canvas.fillText("ID TIKET", qrCenterX, barcodeBoxY + barcodeBoxH + 60, {
    weight: "bold",
    fontSize: 13,
    color: "#f5deb3",
    align: "center",
    baseline: "middle",
    letterSpacingEm: 0.11,
  });

  canvas.restore();

  return encodeRgbaToPng(canvas.rgba, width, height);
}

async function renderClassicTicketPng(input: RenderTicketPngInput): Promise<Buffer> {
  const width = 1800;
  const cardX = 28;
  const cardY = 28;
  const cardW = width - cardX * 2;
  const radius = 44;
  const stubX = 1280;
  const stripX = 996;
  const notchR = 22;

  const participants = input.participants ?? [];
  const benefits = input.benefits ?? [];
  const dateParts = extractTicketDateParts(input.startAt, input.endAt, input.eventDate);
  const cleanRepName = input.representativeName?.trim() || null;
  const cleanRepPhone = input.representativePhone?.trim() || input.attendeePhone?.trim() || null;
  const hasParticipantList = participants.length > 0;
  const effectiveCount = Math.max(
    1,
    input.participantCount ?? (hasParticipantList ? participants.length : 1),
  );
  const isGroupTicket = hasParticipantList || effectiveCount > 1;
  const isSeparateMemberTicket =
    cleanRepName !== null &&
    !isGroupTicket &&
    cleanRepName.toLowerCase() !== input.attendeeName.trim().toLowerCase();

  const orgOrContact =
    input.attendeeOrg?.trim() ||
    cleanRepPhone ||
    input.attendeeEmail?.trim() ||
    "Peserta Terdaftar";
  const lokasiTampil = input.eventLocation?.trim() || "SMK Plus Pelita Nusantara";

  // Kanvas sementara 1x1 hanya untuk pra-pengukuran teks sebelum menentukan tinggi kartu
  const measureProbe = new SoftwareCanvas2D(1, 1);
  const preTitleLines = measureProbe.wrapLines(
    input.eventTitle.toUpperCase(),
    530,
    3,
    "black",
    58,
    -0.01,
  );
  const titleEndRelY = 56 + 38 + 20 + preTitleLines.length * 60;

  const preLocLines = measureProbe.wrapLines(lokasiTampil, 316, 2, "bold", 19);
  const metaHeaderLines = isGroupTicket || cleanRepName ? (isSeparateMemberTicket ? 4 : 3) : 2;
  const metaEndRelY = 56 + metaHeaderLines * 30 + preLocLines.length * 25;

  const listTopRelY = Math.max(titleEndRelY, metaEndRelY) + 22;
  const participantRows = hasParticipantList ? Math.ceil(participants.length / 2) : 0;
  const listBoxH = hasParticipantList ? 64 + participantRows * 34 : 0;
  const bottomBlockNeeded = 210 + (dateParts.bigDates.length - 1) * 92;

  const minCardH = hasParticipantList
    ? Math.max(760, listTopRelY + listBoxH + bottomBlockNeeded + 36)
    : 704;
  const height = minCardH + cardY * 2;
  const cardH = height - cardY * 2;

  // Latar kanvas penuh #f3f3f1 (gading terang anti inversi Dark Mode Gmail/iOS/Android)
  const canvas = new SoftwareCanvas2D(width, height, "#f3f3f1");

  // 1. Dasar kertas tiket putih & mask kontur fisik (sudut bulat + punch notch setengah lingkaran)
  canvas.save();
  traceTicketContour(canvas, cardX, cardY, cardW, cardH, radius, stubX, notchR);
  canvas.setFillStyle("#ffffff");
  canvas.fill();

  traceTicketContour(canvas, cardX, cardY, cardW, cardH, radius, stubX, notchR);
  canvas.clip();

  canvas.setFillStyle("#ffffff");
  canvas.fillRect(cardX, cardY, cardW, cardH);

  // 2. Strip Visual Tengah (Poster Kegiatan bila tersedia, atau Seni Pop-Editorial)
  const stripW = stubX - stripX;
  const posterImage = await loadPosterImage(input.bannerUrl, input.posterBytes);
  if (posterImage) {
    canvas.save();
    canvas.beginPath();
    canvas.rect(stripX, cardY, stripW, cardH);
    canvas.clip();
    canvas.drawImageCover(posterImage, stripX, cardY, stripW, cardH);
    canvas.restore();
  } else {
    drawPopEditorialStrip(canvas, stripX, cardY, stripW, cardH);
  }

  // 3. Potongan Tepi Awan Organik Putih 5 Gelombang Bergaris Tinta Hitam Tegas
  const cloudBaseX = stripX;
  const sy = cardH / 704;
  canvas.save();
  canvas.beginPath();
  canvas.moveTo(cardX, cardY);
  canvas.lineTo(cloudBaseX + 44, cardY);
  canvas.bezierCurveTo(
    cloudBaseX + 86,
    cardY + 32 * sy,
    cloudBaseX + 84,
    cardY + 98 * sy,
    cloudBaseX + 36,
    cardY + 124 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 94,
    cardY + 152 * sy,
    cloudBaseX + 98,
    cardY + 232 * sy,
    cloudBaseX + 44,
    cardY + 266 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 102,
    cardY + 298 * sy,
    cloudBaseX + 102,
    cardY + 388 * sy,
    cloudBaseX + 40,
    cardY + 422 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 94,
    cardY + 456 * sy,
    cloudBaseX + 96,
    cardY + 542 * sy,
    cloudBaseX + 40,
    cardY + 576 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 90,
    cardY + 608 * sy,
    cloudBaseX + 84,
    cardY + 676 * sy,
    cloudBaseX + 36,
    cardY + cardH,
  );
  canvas.lineTo(cardX, cardY + cardH);
  canvas.closePath();
  canvas.setFillStyle("#ffffff");
  canvas.fill();

  canvas.beginPath();
  canvas.moveTo(cloudBaseX + 44, cardY);
  canvas.bezierCurveTo(
    cloudBaseX + 86,
    cardY + 32 * sy,
    cloudBaseX + 84,
    cardY + 98 * sy,
    cloudBaseX + 36,
    cardY + 124 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 94,
    cardY + 152 * sy,
    cloudBaseX + 98,
    cardY + 232 * sy,
    cloudBaseX + 44,
    cardY + 266 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 102,
    cardY + 298 * sy,
    cloudBaseX + 102,
    cardY + 388 * sy,
    cloudBaseX + 40,
    cardY + 422 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 94,
    cardY + 456 * sy,
    cloudBaseX + 96,
    cardY + 542 * sy,
    cloudBaseX + 40,
    cardY + 576 * sy,
  );
  canvas.bezierCurveTo(
    cloudBaseX + 90,
    cardY + 608 * sy,
    cloudBaseX + 84,
    cardY + 676 * sy,
    cloudBaseX + 36,
    cardY + cardH,
  );
  canvas.setStrokeStyle("#0d0d0f");
  canvas.setLineWidth(5);
  canvas.setLineCap("round");
  canvas.stroke();
  canvas.restore();

  // 4. Konten Tipografi Bagian Utama (Kiri)
  const leftPadX = cardX + 64;

  // Lencana Kuning E-TIKET RESMI / ROMBONGAN
  const badgeLabel = isGroupTicket
    ? `E-TIKET ROMBONGAN (${effectiveCount} PESERTA)`
    : "E-TIKET RESMI";
  const badgeLetterSpacing = 0.08;
  const badgeTextW = canvas.measureTextWidth(badgeLabel, "extrabold", 17, badgeLetterSpacing);
  const badgeW = badgeTextW + 36;
  const badgeH = 38;
  const badgeY = cardY + 52;

  canvas.setFillStyle("#f6f06a");
  canvas.beginPath();
  canvas.roundRect(leftPadX, badgeY, badgeW, badgeH, 19);
  canvas.fill();
  canvas.setStrokeStyle("#0d0d0f");
  canvas.setLineWidth(3);
  canvas.stroke();

  canvas.fillText(badgeLabel, leftPadX + 18, badgeY + badgeH / 2, {
    weight: "extrabold",
    fontSize: 17,
    color: "#0d0d0f",
    align: "left",
    baseline: "middle",
    letterSpacingEm: badgeLetterSpacing,
  });

  // Judul Acara Kapital Bold
  let titleY = badgeY + badgeH + 20;
  for (const line of preTitleLines) {
    canvas.fillText(line, leftPadX, titleY, {
      weight: "black",
      fontSize: 58,
      color: "#0d0d0f",
      align: "left",
      baseline: "top",
      letterSpacingEm: -0.01,
    });
    titleY += 60;
  }

  // Blok Identitas Peserta / Perwakilan & Lokasi di Kanan Atas Bagian Utama
  const metaRightX = stripX - 18;
  const metaMaxW = 316;
  let metaCursorY = cardY + 54;

  if (isGroupTicket || cleanRepName) {
    canvas.fillText(
      isSeparateMemberTicket ? "PESERTA TERDAFTAR" : "PERWAKILAN PENDAFTAR",
      metaRightX,
      metaCursorY,
      {
        weight: "extrabold",
        fontSize: 15,
        color: "#6f6f78",
        align: "right",
        baseline: "top",
        letterSpacingEm: 0.05,
      },
    );
    metaCursorY += 23;

    const primaryDisplayName = isSeparateMemberTicket
      ? input.attendeeName
      : cleanRepName || input.attendeeName;
    canvas.fillText(
      canvas.fitText(primaryDisplayName, metaMaxW, "extrabold", 24),
      metaRightX,
      metaCursorY,
      {
        weight: "extrabold",
        fontSize: 24,
        color: "#0d0d0f",
        align: "right",
        baseline: "top",
      },
    );
    metaCursorY += 32;

    if (isSeparateMemberTicket && cleanRepName) {
      canvas.fillText(
        canvas.fitText(`Perwakilan: ${cleanRepName}`, metaMaxW, "bold", 18),
        metaRightX,
        metaCursorY,
        {
          weight: "bold",
          fontSize: 18,
          color: "#3f3f46",
          align: "right",
          baseline: "top",
        },
      );
      metaCursorY += 25;
    }

    if (cleanRepPhone) {
      canvas.fillText(
        canvas.fitText(`WA: ${cleanRepPhone}`, metaMaxW, "mono", 18),
        metaRightX,
        metaCursorY,
        {
          weight: "mono",
          fontSize: 18,
          color: "#3f3f46",
          align: "right",
          baseline: "top",
        },
      );
      metaCursorY += 25;
    } else {
      canvas.fillText(
        canvas.fitText(orgOrContact, metaMaxW, "semibold", 18),
        metaRightX,
        metaCursorY,
        {
          weight: "semibold",
          fontSize: 18,
          color: "#55555d",
          align: "right",
          baseline: "top",
        },
      );
      metaCursorY += 25;
    }

    if (input.attendeeOrg?.trim() && cleanRepPhone) {
      canvas.fillText(
        canvas.fitText(input.attendeeOrg.trim(), metaMaxW, "medium", 18),
        metaRightX,
        metaCursorY,
        {
          weight: "medium",
          fontSize: 18,
          color: "#55555d",
          align: "right",
          baseline: "top",
        },
      );
      metaCursorY += 25;
    }
  } else {
    canvas.fillText(
      canvas.fitText(input.attendeeName, metaMaxW, "extrabold", 24),
      metaRightX,
      metaCursorY,
      {
        weight: "extrabold",
        fontSize: 24,
        color: "#0d0d0f",
        align: "right",
        baseline: "top",
      },
    );
    metaCursorY += 32;

    canvas.fillText(
      canvas.fitText(orgOrContact, metaMaxW, "medium", 19),
      metaRightX,
      metaCursorY,
      {
        weight: "medium",
        fontSize: 19,
        color: "#55555d",
        align: "right",
        baseline: "top",
      },
    );
    metaCursorY += 28;
  }

  for (const locLine of preLocLines) {
    canvas.fillText(locLine, metaRightX, metaCursorY, {
      weight: "bold",
      fontSize: 19,
      color: "#27272c",
      align: "right",
      baseline: "top",
    });
    metaCursorY += 25;
  }

  // Kotak Daftar Peserta Rombongan (bila Mode Perwakilan group_single aktif)
  if (hasParticipantList) {
    const boxX = leftPadX;
    const boxY = Math.max(titleY, metaCursorY) + 18;
    const boxW = metaRightX - leftPadX;
    const boxH = listBoxH;

    canvas.setFillStyle("#faf8f2");
    canvas.beginPath();
    canvas.roundRect(boxX, boxY, boxW, boxH, 22);
    canvas.fill();
    canvas.setStrokeStyle("#0d0d0f");
    canvas.setLineWidth(3);
    canvas.stroke();

    canvas.fillText(
      `DAFTAR PESERTA (${participants.length} ORANG)`,
      boxX + 22,
      boxY + 26,
      {
        weight: "extrabold",
        fontSize: 16,
        color: "#3f3f46",
        align: "left",
        baseline: "middle",
        letterSpacingEm: 0.06,
      },
    );

    const attendedMemberCount = participants.filter((p) => p.checkinStatus === "attended").length;
    if (attendedMemberCount > 0) {
      canvas.fillText(
        `HADIR ${attendedMemberCount}/${participants.length}`,
        boxX + boxW - 22,
        boxY + 26,
        {
          weight: "bold",
          fontSize: 15,
          color: "#175c41",
          align: "right",
          baseline: "middle",
        },
      );
    }

    canvas.setStrokeStyle("#dedee2");
    canvas.setLineWidth(2);
    canvas.beginPath();
    canvas.moveTo(boxX + 20, boxY + 46);
    canvas.lineTo(boxX + boxW - 20, boxY + 46);
    canvas.stroke();

    const colGap = 24;
    const colW = (boxW - 44 - colGap) / 2;
    for (let i = 0; i < participants.length; i += 1) {
      const member = participants[i]!;
      const col = i % 2;
      const row = Math.floor(i / 2);
      const itemX = boxX + 22 + col * (colW + colGap);
      const itemY = boxY + 68 + row * 34;
      const noteSuffix = member.note?.trim() ? ` (${member.note.trim()})` : "";
      const fullLine = `${i + 1}. ${member.name}${noteSuffix}`;

      canvas.fillText(canvas.fitText(fullLine, colW, "bold", 18), itemX, itemY, {
        weight: "bold",
        fontSize: 18,
        color: "#0d0d0f",
        align: "left",
        baseline: "middle",
      });
    }
  }

  // Tahun + Tanggal Angka Besar (DD.MM) + Jam WIB di Pojok Kiri Bawah
  const bigDates = dateParts.bigDates;
  const bottomBaselineY = cardY + cardH - 54;
  const timeY = bottomBaselineY;
  const lastDateBaselineY = timeY - 36;
  const dateLineStep = 92;
  const firstDateBaselineY = lastDateBaselineY - (bigDates.length - 1) * dateLineStep;
  const yearBaselineY = firstDateBaselineY - 94;

  canvas.fillText(dateParts.year, leftPadX, yearBaselineY, {
    weight: "extrabold",
    fontSize: 24,
    color: "#0d0d0f",
    align: "left",
    baseline: "alphabetic",
    letterSpacingEm: -0.02,
  });

  bigDates.forEach((d, idx) => {
    canvas.fillText(d, leftPadX, firstDateBaselineY + idx * dateLineStep, {
      weight: "black",
      fontSize: 100,
      color: "#0d0d0f",
      align: "left",
      baseline: "alphabetic",
      letterSpacingEm: -0.04,
    });
  });

  canvas.fillText(dateParts.timeLabel.toUpperCase(), leftPadX, timeY, {
    weight: "extrabold",
    fontSize: 21,
    color: "#55555d",
    align: "left",
    baseline: "alphabetic",
    letterSpacingEm: 0.04,
  });

  // Deretan Chip Kupon Kuning (#f6f06a) & Domain Resmi di Kanan Bawah Bagian Utama
  canvas.fillText("rohkrissmkpluspnb.biz.id", metaRightX, bottomBaselineY, {
    weight: "extrabold",
    fontSize: 23,
    color: "#0d0d0f",
    align: "right",
    baseline: "alphabetic",
    letterSpacingEm: -0.015,
  });

  if (benefits.length > 0) {
    let chipRightX = metaRightX;
    let chipRowY = bottomBaselineY - 68;
    for (let i = benefits.length - 1; i >= 0; i -= 1) {
      const benefit = benefits[i]!;
      const total = Math.max(1, benefit.totalQty ?? 1);
      const claimed = Math.max(0, benefit.claimedQty ?? 0);
      const fullyClaimed = benefit.status === "claimed" || claimed >= total;

      const bLabel = canvas.fitText(formatCouponLabel(benefit), 280, "extrabold", 19);
      const textW = canvas.measureTextWidth(bLabel, "extrabold", 19);
      const chipW = textW + 34;
      const chipH = 38;
      if (chipRightX - chipW < leftPadX + 260 && chipRightX !== metaRightX) {
        chipRightX = metaRightX;
        chipRowY -= 46;
      }
      const chipX = chipRightX - chipW;

      canvas.setFillStyle(fullyClaimed ? "#f4f4f6" : "#f6f06a");
      canvas.beginPath();
      canvas.roundRect(chipX, chipRowY, chipW, chipH, 19);
      canvas.fill();
      canvas.setStrokeStyle(fullyClaimed ? "#a1a1aa" : "#0d0d0f");
      canvas.setLineWidth(3);
      canvas.stroke();

      canvas.fillText(bLabel, chipX + 17, chipRowY + chipH / 2, {
        weight: fullyClaimed ? "semibold" : "extrabold",
        fontSize: 19,
        color: fullyClaimed ? "#71717a" : "#0d0d0f",
        align: "left",
        baseline: "middle",
      });

      if (fullyClaimed) {
        canvas.setStrokeStyle("#71717a");
        canvas.setLineWidth(2);
        canvas.beginPath();
        canvas.moveTo(chipX + 15, chipRowY + chipH / 2);
        canvas.lineTo(chipX + chipW - 15, chipRowY + chipH / 2);
        canvas.stroke();
      }

      chipRightX = chipX - 10;
    }
  }

  // 5. Garis Perforasi Sobekan Vertikal Putus-Putus
  canvas.save();
  canvas.setStrokeStyle("#0d0d0f");
  canvas.setLineWidth(4.5);
  canvas.setLineCap("butt");
  canvas.setLineDash([14, 11]);
  canvas.beginPath();
  canvas.moveTo(stubX, cardY + notchR + 4);
  canvas.lineTo(stubX, cardY + cardH - notchR - 4);
  canvas.stroke();
  canvas.restore();

  // 6. Stub Sobekan Kanan (QR Code + Metadata Kompak + Barcode 1D ISO Code-128B)
  const stubW = cardX + cardW - stubX;
  const stubCenterX = stubX + stubW / 2;

  const qrBoxSize = 276;
  const qrBoxX = stubCenterX - qrBoxSize / 2;
  const qrBoxY = cardY + 52;

  canvas.setFillStyle("#ffffff");
  canvas.beginPath();
  canvas.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 26);
  canvas.fill();
  canvas.setStrokeStyle("#0d0d0f");
  canvas.setLineWidth(3.5);
  canvas.stroke();

  // Render matriks QR Code secara langsung ke grid piksel bulat tajam
  const qrData = QRCode.create(buildQrPayload(input.ticketCode), {
    errorCorrectionLevel: "H",
  });
  const moduleCount = qrData.modules.size;
  const quietModules = 2;
  const totalQrModules = moduleCount + quietModules * 2;
  const innerQrMax = qrBoxSize - 32;
  const qrModPx = Math.max(2, Math.floor(innerQrMax / totalQrModules));
  const qrGridPx = totalQrModules * qrModPx;
  const qrOriginX = Math.round(qrBoxX + (qrBoxSize - qrGridPx) / 2);
  const qrOriginY = Math.round(qrBoxY + (qrBoxSize - qrGridPx) / 2);

  canvas.setFillStyle("#ffffff");
  canvas.fillRect(qrOriginX, qrOriginY, qrGridPx, qrGridPx);
  canvas.setFillStyle("#0d0d0f");
  for (let r = 0; r < moduleCount; r += 1) {
    const py = qrOriginY + (r + quietModules) * qrModPx;
    for (let c = 0; c < moduleCount; c += 1) {
      if (qrData.modules.get(r, c)) {
        const px = qrOriginX + (c + quietModules) * qrModPx;
        canvas.fillRect(px, py, qrModPx, qrModPx);
      }
    }
  }

  // Metadata Stub Kompak
  const stubPadLeft = stubX + 38;
  const stubPadRight = cardX + cardW - 38;
  let metaY = qrBoxY + qrBoxSize + 34;

  canvas.setStrokeStyle("#dedee2");
  canvas.setLineWidth(2);
  canvas.beginPath();
  canvas.moveTo(stubPadLeft, metaY);
  canvas.lineTo(stubPadRight, metaY);
  canvas.stroke();

  metaY += 30;
  const stubRows: Array<{ label: string; value: string; color?: string }> = [
    { label: "TANGGAL", value: dateParts.shortDateLabel },
    { label: "WAKTU", value: dateParts.timeLabel },
  ];
  if (isGroupTicket) {
    stubRows.push({ label: "PESERTA", value: `${effectiveCount} ORANG` });
  }
  stubRows.push({
    label: "STATUS",
    value: input.checkinStatus === "attended" ? "SUDAH HADIR" : "TERDAFTAR",
    color: input.checkinStatus === "attended" ? "#175c41" : "#0d0d0f",
  });

  for (const row of stubRows) {
    canvas.fillText(row.label, stubPadLeft, metaY, {
      weight: "bold",
      fontSize: 17,
      color: "#6f6f78",
      align: "left",
      baseline: "alphabetic",
      letterSpacingEm: 0.05,
    });

    canvas.fillText(
      canvas.fitText(row.value, stubW - 180, "extrabold", 18),
      stubPadRight,
      metaY,
      {
        weight: "extrabold",
        fontSize: 18,
        color: row.color ?? "#0d0d0f",
        align: "right",
        baseline: "alphabetic",
      },
    );
    metaY += 32;
  }

  canvas.setStrokeStyle("#dedee2");
  canvas.setLineWidth(2);
  canvas.beginPath();
  canvas.moveTo(stubPadLeft, metaY - 12);
  canvas.lineTo(stubPadRight, metaY - 12);
  canvas.stroke();

  // Barcode 1D Standar ISO Code-128B (Modul piksel bulat presisi tinggi agar terbaca scanner 100%)
  const barcodeSegments = generateBarcodeBars(input.ticketCode);
  const totalUnits = barcodeSegments.reduce((acc, s) => acc + s.weight, 0);
  const maxBarcodeAreaW = stubW - 20;
  const barcodeH = 82;
  const barcodeY = cardY + cardH - 144;

  const intModulePx = Math.floor(maxBarcodeAreaW / totalUnits);
  if (intModulePx >= 2) {
    const exactW = totalUnits * intModulePx;
    const startBarX = Math.round(stubCenterX - exactW / 2);
    canvas.setFillStyle("#ffffff");
    canvas.fillRect(startBarX, barcodeY - 4, exactW, barcodeH + 8);
    let unitCursor = 0;
    canvas.setFillStyle("#0d0d0f");
    for (const seg of barcodeSegments) {
      if (seg.dark) {
        canvas.fillRect(
          startBarX + unitCursor * intModulePx,
          barcodeY,
          seg.weight * intModulePx,
          barcodeH,
        );
      }
      unitCursor += seg.weight;
    }
  } else {
    const startBarX = stubX + 12;
    const availW = stubW - 24;
    canvas.setFillStyle("#ffffff");
    canvas.fillRect(startBarX, barcodeY - 4, availW, barcodeH + 8);
    let unitCursor = 0;
    canvas.setFillStyle("#0d0d0f");
    for (const seg of barcodeSegments) {
      const x0 = Math.round(startBarX + (unitCursor / totalUnits) * availW);
      const x1 = Math.round(startBarX + ((unitCursor + seg.weight) / totalUnits) * availW);
      if (seg.dark) {
        canvas.fillRect(x0, barcodeY, Math.max(1, x1 - x0), barcodeH);
      }
      unitCursor += seg.weight;
    }
  }

  // Kode Tiket Monospasi & Control Label
  canvas.fillText(input.ticketCode, stubPadLeft, cardY + cardH - 34, {
    weight: "mono",
    fontSize: 20,
    color: "#0d0d0f",
    align: "left",
    baseline: "alphabetic",
    letterSpacingEm: 0.02,
  });

  canvas.fillText("CONTROL", stubPadRight, cardY + cardH - 35, {
    weight: "extrabold",
    fontSize: 15,
    color: "#6f6f78",
    align: "right",
    baseline: "alphabetic",
    letterSpacingEm: 0.14,
  });

  // Lepaskan clip kontur sebelum menggambar garis tepi luar
  canvas.restore();

  // 7. Garis Tepi Tinta Hitam Tegas Mengelilingi Kontur Tiket & Lekukan Notch
  canvas.save();
  traceTicketContour(canvas, cardX, cardY, cardW, cardH, radius, stubX, notchR);
  canvas.setStrokeStyle("#0d0d0f");
  canvas.setLineWidth(4.5);
  canvas.setLineCap("round");
  canvas.stroke();
  canvas.restore();

  return encodeRgbaToPng(canvas.rgba, width, height);
}
