// File: components/tiket/AksiUnduhTiket.tsx

"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { IconCheck, IconDownload, IconPrinter } from "@/components/ui/Icons";
import type { TicketDesignId } from "@/lib/tickets/designs";
import { extractTicketDateParts, generateBarcodeBars } from "@/lib/tickets/visual";

export type AksiUnduhTiketParticipant = {
  name: string;
  note?: string | null;
  checkinStatus?: "unattended" | "attended";
};

export type AksiUnduhTiketBenefit = {
  key: string;
  name: string;
  totalQty?: number;
  claimedQty?: number;
  status?: "unclaimed" | "claimed";
};

export type AksiUnduhTiketProps = {
  ticketCode: string;
  attendeeName: string;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: AksiUnduhTiketParticipant[];
  eventTitle: string;
  eventSummary?: string | null;
  eventDate?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation?: string | null;
  bannerUrl?: string | null;
  ticketDownloadUrl?: string | null;
  qrDataUrl: string;
  benefits?: AksiUnduhTiketBenefit[];
  checkinStatus?: "unattended" | "attended";
  ticketDesign?: TicketDesignId | string | null;
};

function traceTicketContour(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stubX: number,
  notchR: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(stubX - notchR, y);
  ctx.arc(stubX, y, notchR, Math.PI, 0, true);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(stubX + notchR, y + h);
  ctx.arc(stubX, y + h, notchR, 0, Math.PI, true);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPopEditorialStrip(
  ctx: CanvasRenderingContext2D,
  stripX: number,
  stripY: number,
  stripW: number,
  stripH: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(stripX, stripY, stripW, stripH);
  ctx.clip();

  ctx.fillStyle = "#c4b5fd";
  ctx.fillRect(stripX, stripY, stripW, stripH);

  const ink = "#0d0d0f";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5.5;
  ctx.lineJoin = "round";

  // Lingkaran biru langit kanan atas
  ctx.fillStyle = "#7dd3fc";
  ctx.beginPath();
  ctx.arc(stripX + stripW * 0.76, stripY + stripH * 0.135, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bintang pop kuning Rohkris (#f6f06a)
  const starCx = stripX + stripW * 0.56;
  const starCy = stripY + stripH * 0.29;
  ctx.fillStyle = "#f6f06a";
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const angle = (i * Math.PI) / 6 - Math.PI / 2;
    const rad = i % 2 === 0 ? 86 : 42;
    const px = starCx + Math.cos(angle) * rad;
    const py = starCy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lingkaran hijau mint tengah
  ctx.fillStyle = "#4ade80";
  ctx.beginPath();
  ctx.arc(stripX + stripW * 0.78, stripY + stripH * 0.49, 98, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blok tuts ritme hitam-putih miring
  ctx.save();
  ctx.translate(stripX + stripW * 0.62, stripY + stripH * 0.665);
  ctx.rotate((22 * Math.PI) / 180);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(-105, -54, 210, 108, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ink;
  const keyOffsets = [-80, -44, 6, 42];
  for (const kx of keyOffsets) {
    ctx.fillRect(kx, -54, 20, 64);
  }
  ctx.restore();

  // Lingkaran oranye & merah muda bawah
  ctx.fillStyle = "#fb923c";
  ctx.beginPath();
  ctx.arc(stripX + stripW * 0.45, stripY + stripH * 0.845, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f472b6";
  ctx.beginPath();
  ctx.arc(stripX + stripW * 0.84, stripY + stripH * 0.948, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lencana salib kecil putih di tengah komposisi
  const badgeX = stripX + stripW * 0.66;
  const badgeY = stripY + stripH * 0.528;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(badgeX, badgeY - 16);
  ctx.lineTo(badgeX, badgeY + 16);
  ctx.moveTo(badgeX - 16, badgeY);
  ctx.lineTo(badgeX + 16, badgeY);
  ctx.stroke();

  ctx.restore();
}

function formatCanvasCouponLabel(benefit: AksiUnduhTiketBenefit): string {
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

export function AksiUnduhTiket({
  ticketCode,
  attendeeName,
  attendeeEmail,
  attendeePhone,
  attendeeOrg,
  representativeName,
  representativePhone,
  participantCount,
  participants = [],
  eventTitle,
  eventDate,
  startAt,
  endAt,
  eventLocation,
  bannerUrl,
  ticketDownloadUrl,
  qrDataUrl,
  benefits = [],
  checkinStatus,
}: AksiUnduhTiketProps) {
  const [mengunduh, setMengunduh] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);

  async function unduhGambarTiket() {
    try {
      setMengunduh(true);

      const serverUrl = ticketDownloadUrl?.trim();
      if (serverUrl) {
        try {
          const resp = await fetch(serverUrl, { cache: "no-store" });
          if (resp.ok) {
            const serverBlob = await resp.blob();
            if (serverBlob.size > 0) {
              const url = URL.createObjectURL(serverBlob);
              const link = document.createElement("a");
              link.href = url;
              link.download = `E-Tiket-${ticketCode}.png`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);

              setTersimpan(true);
              setTimeout(() => setTersimpan(false), 3000);
              return;
            }
          }
        } catch {
          // Jatuh ke perender canvas lokal bila pengambilan berkas server gagal.
        }
      }

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context tidak tersedia");

      const width = 1800;
      const cardX = 28;
      const cardY = 28;
      const cardW = width - cardX * 2;
      const radius = 44;
      const stubX = 1280;
      const stripX = 996;
      const notchR = 22;

      const dateParts = extractTicketDateParts(startAt, endAt, eventDate);
      const cleanRepName = representativeName?.trim() || null;
      const cleanRepPhone = representativePhone?.trim() || attendeePhone?.trim() || null;
      const hasParticipantList = participants.length > 0;
      const effectiveCount = Math.max(
        1,
        participantCount ?? (hasParticipantList ? participants.length : 1),
      );
      const isGroupTicket = hasParticipantList || effectiveCount > 1;
      const isSeparateMemberTicket =
        cleanRepName !== null &&
        !isGroupTicket &&
        cleanRepName.toLowerCase() !== attendeeName.trim().toLowerCase();

      const orgOrContact =
        attendeeOrg?.trim() || cleanRepPhone || attendeeEmail?.trim() || "Peserta Terdaftar";
      const lokasiTampil = eventLocation?.trim() || "SMK Plus Pelita Nusantara";
      const fontStack = "Poppins, system-ui, -apple-system, Segoe UI, sans-serif";

      const renderCtx: CanvasRenderingContext2D = ctx;

      function fitText(text: string, maxWidth: number): string {
        if (renderCtx.measureText(text).width <= maxWidth) return text;
        let clipped = text;
        while (clipped.length > 0 && renderCtx.measureText(`${clipped}...`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        return `${clipped}...`;
      }

      function wrapLines(text: string, maxWidth: number, maxLines: number): string[] {
        const words = text.split(/\s+/).filter(Boolean);
        const lines: string[] = [];
        let current = "";
        for (const w of words) {
          const candidate = current ? `${current} ${w}` : w;
          if (renderCtx.measureText(candidate).width > maxWidth && current) {
            lines.push(current);
            current = w;
          } else {
            current = candidate;
          }
        }
        if (current) lines.push(current);
        if (lines.length <= maxLines) return lines;
        return [
          ...lines.slice(0, maxLines - 1),
          fitText(lines.slice(maxLines - 1).join(" "), maxWidth),
        ];
      }

      // Pra-ukur tinggi judul & daftar peserta agar kanvas memanjang otomatis tanpa tumpang tindih
      ctx.font = `900 58px ${fontStack}`;
      const preTitleLines = wrapLines(eventTitle.toUpperCase(), 530, 3);
      const titleEndRelY = 56 + 38 + 20 + preTitleLines.length * 60;

      ctx.font = `700 19px ${fontStack}`;
      const preLocLines = wrapLines(lokasiTampil, 310, 2);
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

      canvas.width = width;
      canvas.height = height;

      // 1. Bingkai luar kertas gading (#f3f3f1) & dasar kertas tiket putih (#ffffff)
      ctx.fillStyle = "#f3f3f1";
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.shadowColor = "rgba(13, 13, 15, 0.14)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      traceTicketContour(ctx, cardX, cardY, cardW, cardH, radius, stubX, notchR);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.restore();

      // 2. Clip ke kontur fisik tiket
      ctx.save();
      traceTicketContour(ctx, cardX, cardY, cardW, cardH, radius, stubX, notchR);
      ctx.clip();

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cardX, cardY, cardW, cardH);

      // 3. Strip Visual Tengah (Poster Kegiatan bila ada, atau Ilustrasi Vektor Pop-Editorial)
      const stripW = stubX - stripX;
      let posterLoaded = false;

      if (bannerUrl?.trim()) {
        try {
          const posterImg = new window.Image();
          posterImg.crossOrigin = "anonymous";
          await new Promise<void>((resolve, reject) => {
            posterImg.onload = () => resolve();
            posterImg.onerror = reject;
            posterImg.src = bannerUrl.trim();
          });
          const imgW = posterImg.naturalWidth || posterImg.width;
          const imgH = posterImg.naturalHeight || posterImg.height;
          const scale = Math.max(stripW / imgW, cardH / imgH);
          const sW = stripW / scale;
          const sH = cardH / scale;
          const sX = (imgW - sW) / 2;
          const sY = (imgH - sH) / 2;
          ctx.drawImage(posterImg, sX, sY, sW, sH, stripX, cardY, stripW, cardH);
          posterLoaded = true;
        } catch {
          posterLoaded = false;
        }
      }

      if (!posterLoaded) {
        drawPopEditorialStrip(ctx, stripX, cardY, stripW, cardH);
      }

      // 4. Potongan Tepi Awan Organik Putih Bergaris Hitam Tegas (Proporsional terhadap cardH)
      const cloudBaseX = stripX;
      const sy = cardH / 704;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cardX, cardY);
      ctx.lineTo(cloudBaseX + 44, cardY);
      ctx.bezierCurveTo(cloudBaseX + 86, cardY + 32 * sy, cloudBaseX + 84, cardY + 98 * sy, cloudBaseX + 36, cardY + 124 * sy);
      ctx.bezierCurveTo(cloudBaseX + 94, cardY + 152 * sy, cloudBaseX + 98, cardY + 232 * sy, cloudBaseX + 44, cardY + 266 * sy);
      ctx.bezierCurveTo(cloudBaseX + 102, cardY + 298 * sy, cloudBaseX + 102, cardY + 388 * sy, cloudBaseX + 40, cardY + 422 * sy);
      ctx.bezierCurveTo(cloudBaseX + 94, cardY + 456 * sy, cloudBaseX + 96, cardY + 542 * sy, cloudBaseX + 40, cardY + 576 * sy);
      ctx.bezierCurveTo(cloudBaseX + 90, cardY + 608 * sy, cloudBaseX + 84, cardY + 676 * sy, cloudBaseX + 36, cardY + cardH);
      ctx.lineTo(cardX, cardY + cardH);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cloudBaseX + 44, cardY);
      ctx.bezierCurveTo(cloudBaseX + 86, cardY + 32 * sy, cloudBaseX + 84, cardY + 98 * sy, cloudBaseX + 36, cardY + 124 * sy);
      ctx.bezierCurveTo(cloudBaseX + 94, cardY + 152 * sy, cloudBaseX + 98, cardY + 232 * sy, cloudBaseX + 44, cardY + 266 * sy);
      ctx.bezierCurveTo(cloudBaseX + 102, cardY + 298 * sy, cloudBaseX + 102, cardY + 388 * sy, cloudBaseX + 40, cardY + 422 * sy);
      ctx.bezierCurveTo(cloudBaseX + 94, cardY + 456 * sy, cloudBaseX + 96, cardY + 542 * sy, cloudBaseX + 40, cardY + 576 * sy);
      ctx.bezierCurveTo(cloudBaseX + 90, cardY + 608 * sy, cloudBaseX + 84, cardY + 676 * sy, cloudBaseX + 36, cardY + cardH);
      ctx.strokeStyle = "#0d0d0f";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();

      // 5. Konten Tipografi Bagian Utama (Kiri)
      const leftPadX = cardX + 64;

      // Lencana Kuning E-TIKET RESMI / ROMBONGAN
      ctx.font = `800 17px ${fontStack}`;
      const badgeLabel = isGroupTicket
        ? `E-TIKET ROMBONGAN (${effectiveCount} PESERTA)`
        : "E-TIKET RESMI";
      const badgeW = ctx.measureText(badgeLabel).width + 36;
      const badgeH = 38;
      const badgeY = cardY + 52;
      ctx.fillStyle = "#f6f06a";
      ctx.beginPath();
      ctx.roundRect(leftPadX, badgeY, badgeW, badgeH, 999);
      ctx.fill();
      ctx.strokeStyle = "#0d0d0f";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#0d0d0f";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeLabel, leftPadX + 18, badgeY + badgeH / 2 + 1);

      // Judul Acara Bold Uppercase
      ctx.font = `900 58px ${fontStack}`;
      ctx.fillStyle = "#0d0d0f";
      ctx.textBaseline = "top";
      const titleLines = wrapLines(eventTitle.toUpperCase(), 530, 3);
      let titleY = badgeY + badgeH + 20;
      for (const line of titleLines) {
        ctx.fillText(line, leftPadX, titleY);
        titleY += 60;
      }

      // Blok Perwakilan / Peserta & Lokasi di Kanan Atas Bagian Utama
      const metaRightX = stripX - 18;
      const metaMaxW = 316;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      let metaCursorY = cardY + 54;

      if (isGroupTicket || cleanRepName) {
        ctx.fillStyle = "#6f6f78";
        ctx.font = `800 15px ${fontStack}`;
        ctx.fillText(
          isSeparateMemberTicket ? "PESERTA TERDAFTAR" : "PERWAKILAN PENDAFTAR",
          metaRightX,
          metaCursorY,
        );
        metaCursorY += 22;

        ctx.fillStyle = "#0d0d0f";
        ctx.font = `800 24px ${fontStack}`;
        ctx.fillText(
          fitText(isSeparateMemberTicket ? attendeeName : cleanRepName || attendeeName, metaMaxW),
          metaRightX,
          metaCursorY,
        );
        metaCursorY += 31;

        if (isSeparateMemberTicket && cleanRepName) {
          ctx.fillStyle = "#3f3f46";
          ctx.font = `700 18px ${fontStack}`;
          ctx.fillText(fitText(`Perwakilan: ${cleanRepName}`, metaMaxW), metaRightX, metaCursorY);
          metaCursorY += 25;
        }

        if (cleanRepPhone) {
          ctx.fillStyle = "#3f3f46";
          ctx.font = "700 18px Consolas, Monaco, monospace";
          ctx.fillText(fitText(`WA: ${cleanRepPhone}`, metaMaxW), metaRightX, metaCursorY);
          metaCursorY += 25;
        } else {
          ctx.fillStyle = "#55555d";
          ctx.font = `600 18px ${fontStack}`;
          ctx.fillText(fitText(orgOrContact, metaMaxW), metaRightX, metaCursorY);
          metaCursorY += 25;
        }
      } else {
        ctx.fillStyle = "#0d0d0f";
        ctx.font = `800 24px ${fontStack}`;
        ctx.fillText(fitText(attendeeName, metaMaxW), metaRightX, metaCursorY);
        metaCursorY += 32;

        ctx.fillStyle = "#55555d";
        ctx.font = `600 19px ${fontStack}`;
        ctx.fillText(fitText(orgOrContact, metaMaxW), metaRightX, metaCursorY);
        metaCursorY += 28;
      }

      ctx.fillStyle = "#27272c";
      ctx.font = `700 19px ${fontStack}`;
      const locLines = wrapLines(lokasiTampil, metaMaxW, 2);
      for (const l of locLines) {
        ctx.fillText(l, metaRightX, metaCursorY);
        metaCursorY += 25;
      }

      // Kotak Daftar Peserta Rombongan (bila Mode Perwakilan group_single aktif)
      if (hasParticipantList) {
        const boxX = leftPadX;
        const boxY = Math.max(titleY, metaCursorY) + 18;
        const boxW = metaRightX - leftPadX;
        const boxH = listBoxH;

        ctx.fillStyle = "#faf8f2";
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 22);
        ctx.fill();
        ctx.strokeStyle = "#0d0d0f";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Header kotak daftar peserta
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#3f3f46";
        ctx.font = `800 16px ${fontStack}`;
        ctx.fillText(`DAFTAR PESERTA (${participants.length} ORANG)`, boxX + 22, boxY + 26);

        ctx.strokeStyle = "#dedee2";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(boxX + 20, boxY + 46);
        ctx.lineTo(boxX + boxW - 20, boxY + 46);
        ctx.stroke();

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

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#0d0d0f";
          ctx.font = `700 18px ${fontStack}`;
          ctx.fillText(fitText(fullLine, colW), itemX, itemY);
        }
      }

      // Tahun + Tanggal Angka Besar (DD.MM) + Jam WIB di Pojok Kiri Bawah
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const bigDates = dateParts.bigDates;
      const bottomBaselineY = cardY + cardH - 54;
      const timeY = bottomBaselineY;
      const lastDateBaselineY = timeY - 36;
      const dateLineStep = 92;
      const firstDateBaselineY = lastDateBaselineY - (bigDates.length - 1) * dateLineStep;
      const yearBaselineY = firstDateBaselineY - 94;

      ctx.fillStyle = "#0d0d0f";
      ctx.font = `800 24px ${fontStack}`;
      ctx.fillText(dateParts.year, leftPadX, yearBaselineY);

      ctx.font = `900 100px ${fontStack}`;
      bigDates.forEach((d, idx) => {
        ctx.fillText(d, leftPadX, firstDateBaselineY + idx * dateLineStep);
      });

      ctx.fillStyle = "#55555d";
      ctx.font = `800 21px ${fontStack}`;
      ctx.fillText(dateParts.timeLabel.toUpperCase(), leftPadX, timeY);

      // Deretan Chip Kupon (bila ada) & Domain Resmi di Kanan Bawah Bagian Utama
      ctx.textAlign = "right";
      ctx.fillStyle = "#0d0d0f";
      ctx.font = `800 23px ${fontStack}`;
      ctx.fillText("rohkrissmkpluspnb.biz.id", metaRightX, bottomBaselineY);

      if (benefits.length > 0) {
        ctx.font = `800 19px ${fontStack}`;
        let chipRightX = metaRightX;
        let chipRowY = bottomBaselineY - 68;
        for (let i = benefits.length - 1; i >= 0; i -= 1) {
          const bLabel = fitText(formatCanvasCouponLabel(benefits[i]!), 280);
          const chipW = ctx.measureText(bLabel).width + 34;
          const chipH = 38;
          if (chipRightX - chipW < leftPadX + 290 && chipRightX !== metaRightX) {
            chipRightX = metaRightX;
            chipRowY -= 46;
          }
          const chipX = chipRightX - chipW;
          ctx.fillStyle = "#f6f06a";
          ctx.beginPath();
          ctx.roundRect(chipX, chipRowY, chipW, chipH, 999);
          ctx.fill();
          ctx.strokeStyle = "#0d0d0f";
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.fillStyle = "#0d0d0f";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(bLabel, chipX + 17, chipRowY + chipH / 2 + 1);
          chipRightX = chipX - 10;
        }
      }

      // 6. Garis Perforasi Sobekan Vertikal
      ctx.save();
      ctx.strokeStyle = "#0d0d0f";
      ctx.lineWidth = 4.5;
      ctx.setLineDash([14, 11]);
      ctx.beginPath();
      ctx.moveTo(stubX, cardY + notchR + 4);
      ctx.lineTo(stubX, cardY + cardH - notchR - 4);
      ctx.stroke();
      ctx.restore();

      // 7. Stub Sobekan Kanan (QR Code + Metadata Kompak + Barcode 1D Code-128B)
      const stubW = cardX + cardW - stubX;
      const stubCenterX = stubX + stubW / 2;

      // Kotak QR Code
      const qrBoxSize = 276;
      const qrBoxX = stubCenterX - qrBoxSize / 2;
      const qrBoxY = cardY + 52;

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 26);
      ctx.fill();
      ctx.strokeStyle = "#0d0d0f";
      ctx.lineWidth = 3.5;
      ctx.stroke();

      const qrImg = new window.Image();
      qrImg.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = reject;
        qrImg.src = qrDataUrl;
      });
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrImg, qrBoxX + 18, qrBoxY + 18, qrBoxSize - 36, qrBoxSize - 36);
      ctx.imageSmoothingEnabled = true;

      // Metadata Stub Kompak
      const stubPadLeft = stubX + 38;
      const stubPadRight = cardX + cardW - 38;
      let metaY = qrBoxY + qrBoxSize + 34;

      ctx.strokeStyle = "#dedee2";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(stubPadLeft, metaY);
      ctx.lineTo(stubPadRight, metaY);
      ctx.stroke();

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
        value: checkinStatus === "attended" ? "SUDAH HADIR" : "TERDAFTAR",
        color: checkinStatus === "attended" ? "#175c41" : "#0d0d0f",
      });

      for (const r of stubRows) {
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
        ctx.fillStyle = "#6f6f78";
        ctx.font = `700 17px ${fontStack}`;
        ctx.fillText(r.label, stubPadLeft, metaY);

        ctx.textAlign = "right";
        ctx.fillStyle = r.color ?? "#0d0d0f";
        ctx.font = `800 18px ${fontStack}`;
        ctx.fillText(fitText(r.value, stubW - 180), stubPadRight, metaY);
        metaY += 32;
      }

      ctx.strokeStyle = "#dedee2";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(stubPadLeft, metaY - 12);
      ctx.lineTo(stubPadRight, metaY - 12);
      ctx.stroke();

      // Barcode 1D Standar ISO Code-128B (Modul piksel bulat presisi tinggi agar terbaca scanner 100%)
      const barcodeSegments = generateBarcodeBars(ticketCode);
      const totalUnits = barcodeSegments.reduce((acc, s) => acc + s.weight, 0);
      const maxBarcodeAreaW = stubW - 20;
      const barcodeH = 82;
      const barcodeY = cardY + cardH - 144;

      const intModulePx = Math.floor(maxBarcodeAreaW / totalUnits);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (intModulePx >= 2) {
        const exactW = totalUnits * intModulePx;
        const startBarX = Math.round(stubCenterX - exactW / 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(startBarX, barcodeY - 4, exactW, barcodeH + 8);
        let unitCursor = 0;
        ctx.fillStyle = "#0d0d0f";
        for (const seg of barcodeSegments) {
          if (seg.dark) {
            ctx.fillRect(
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
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(startBarX, barcodeY - 4, availW, barcodeH + 8);
        let unitCursor = 0;
        ctx.fillStyle = "#0d0d0f";
        for (const seg of barcodeSegments) {
          const x0 = Math.round(startBarX + (unitCursor / totalUnits) * availW);
          const x1 = Math.round(startBarX + ((unitCursor + seg.weight) / totalUnits) * availW);
          if (seg.dark) {
            ctx.fillRect(x0, barcodeY, Math.max(1, x1 - x0), barcodeH);
          }
          unitCursor += seg.weight;
        }
      }
      ctx.restore();

      // Kode Tiket Monospasi & Control Label
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      ctx.fillStyle = "#0d0d0f";
      ctx.font = "800 20px Consolas, Monaco, monospace";
      ctx.fillText(ticketCode, stubPadLeft, cardY + cardH - 34);

      ctx.textAlign = "right";
      ctx.fillStyle = "#6f6f78";
      ctx.font = `800 16px ${fontStack}`;
      ctx.fillText("CONTROL", stubPadRight, cardY + cardH - 35);

      ctx.restore();

      // 8. Garis Tepi Tinta Hitam Tegas Mengelilingi Kontur Tiket & Lekukan Notch
      ctx.save();
      traceTicketContour(ctx, cardX, cardY, cardW, cardH, radius, stubX, notchR);
      ctx.strokeStyle = "#0d0d0f";
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();

      // Konversi ke PNG
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!blob) throw new Error("Gagal mengonversi gambar tiket");

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `E-Tiket-${ticketCode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setTersimpan(true);
      setTimeout(() => setTersimpan(false), 3000);
    } catch (err) {
      console.error("Gagal mengunduh gambar tiket:", err);
      alert("Gagal mengunduh tiket sebagai gambar. Silakan gunakan tombol Cetak / Simpan PDF.");
    } finally {
      setMengunduh(false);
    }
  }

  function cetakTiket() {
    window.print();
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 print:hidden">
      <Button
        type="button"
        variant="primary"
        size="md"
        onClick={unduhGambarTiket}
        disabled={mengunduh}
        className="font-semibold shadow-button"
      >
        {tersimpan ? (
          <>
            <IconCheck className="size-4" />
            Tiket Tersimpan
          </>
        ) : (
          <>
            <IconDownload className="size-4" />
            {mengunduh ? "Menyiapkan Gambar..." : "Download Tiket (PNG)"}
          </>
        )}
      </Button>

      <Button
        type="button"
        variant="secondary"
        size="md"
        onClick={cetakTiket}
        className="font-medium"
      >
        <IconPrinter className="size-4" />
        Cetak / Simpan PDF
      </Button>
    </div>
  );
}
