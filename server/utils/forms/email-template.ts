// File: server/utils/forms/email-template.ts

/**
 * Penyusun pesan email konfirmasi pendaftaran & E-Tiket resmi bergaya modern minimalis (Luma).
 *
 * - Tata letak kolom tunggal seragam untuk Desktop dan Handphone.
 * - Mendukung mode terang & mode gelap otomatis mengikuti tema aplikasi email pengguna
 *   (`color-scheme: light dark`, `@media (prefers-color-scheme: dark)`, serta Outlook `[data-ogsc]`).
 * - Menyematkan blok kalender mini WIB, tombol Tambah ke Google Calendar, serta kartu PNG E-Tiket
 *   asli (`cid:`) hasil `renderTicketPng`.
 * - Seluruh isian peserta selalu melewati `escapeHtml`.
 */

import { allQuestions, type FormDefinition, type StoredAnswers } from "#shared/types/forms";
import { buildGoogleCalendarUrl } from "#shared/utils/calendar";
import { TIMEZONE } from "#shared/utils/date";
import { readCollectiveFromAnswers } from "#shared/utils/forms/collective";
import { answerToText, type FileInfo } from "#shared/utils/forms/display";
import type { WhatsappInvite } from "#shared/utils/forms/whatsapp";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type TicketEmailParticipant = {
  name: string;
  note?: string | null;
};

export type TicketEmailBenefit = {
  key: string;
  name: string;
  totalQty?: number;
};

export type TicketEmailGroupLink = {
  ticketCode: string;
  attendeeName: string;
  downloadUrl: string;
};

export type TicketEmailCard = {
  cid: string;
  ticketCode: string;
  attendeeName: string;
  imageDownloadUrl?: string | null;
  pageUrl?: string | null;
};

export type TicketEmailData = {
  ticketCode: string;
  attendeeName: string;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: TicketEmailParticipant[];
  benefits: TicketEmailBenefit[];
  downloadUrl?: string | null;
  cards: TicketEmailCard[];
  groupTickets?: TicketEmailGroupLink[];
};

export type ConfirmationEmailInput = {
  siteName: string;
  eventTitle: string;
  eventDate?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation?: string | null;
  definition: FormDefinition;
  answers: StoredAnswers;
  files?: ReadonlyMap<string, FileInfo>;
  /** URL absolut tautan ubah jawaban, hanya diisi bila allow_edit diaktifkan. */
  editUrl?: string | null;
  confirmationMessage?: string | null;
  edited?: boolean;
  ticket?: TicketEmailData | null;
  whatsappInvite?: WhatsappInvite | null;
};

const EMAIL_FONT_STACK =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const EMAIL_ADAPTIVE_THEME_STYLE = `
  :root {
    color-scheme: light dark;
    supported-color-schemes: light dark;
  }
  @media (prefers-color-scheme: dark) {
    .em-bg { background-color: #0b0b0d !important; color: #f4f4f5 !important; }
    .em-card { background-color: #151518 !important; border-color: #27272c !important; }
    .em-header { border-bottom-color: #27272c !important; }
    .em-surface { background-color: #1d1d22 !important; border-color: #2d2d35 !important; }
    .em-divider { border-color: #2c2c34 !important; }
    .em-ink { color: #f4f4f5 !important; }
    .em-body { color: #d4d4d8 !important; }
    .em-muted { color: #a1a1aa !important; }
    .em-logo { background-color: #f6f06a !important; border-color: #f6f06a !important; }
    .em-logo-bar { background-color: #0d0d0f !important; }
    .em-pill { background-color: #f6f06a !important; color: #0d0d0f !important; }
    .em-cal-box { background-color: #151518 !important; border-color: #34343d !important; }
    .em-cal-head { background-color: #f6f06a !important; color: #0d0d0f !important; }
    .em-cal-day { color: #ffffff !important; }
    .em-ticket-wrap { background-color: #1d1d22 !important; border-color: #2d2d35 !important; }
    .em-btn-primary { background-color: #f6f06a !important; color: #0d0d0f !important; border-color: #f6f06a !important; }
    .em-btn-secondary { background-color: #202026 !important; color: #f4f4f5 !important; border-color: #3f3f46 !important; }
    .em-wa-card { background-color: #0f2419 !important; border-color: #1f5138 !important; }
    .em-wa-title { color: #86efac !important; }
    .em-wa-body { color: #dcfce7 !important; }
    .em-wa-btn { background-color: #22c55e !important; color: #052e16 !important; }
    .em-footer { background-color: #111114 !important; border-top-color: #27272c !important; color: #a1a1aa !important; }
  }
  [data-ogsb] .em-bg { background-color: #0b0b0d !important; }
  [data-ogsb] .em-card { background-color: #151518 !important; border-color: #27272c !important; }
  [data-ogsb] .em-header { border-bottom-color: #27272c !important; }
  [data-ogsb] .em-surface { background-color: #1d1d22 !important; border-color: #2d2d35 !important; }
  [data-ogsb] .em-divider { border-color: #2c2c34 !important; }
  [data-ogsb] .em-logo { background-color: #f6f06a !important; border-color: #f6f06a !important; }
  [data-ogsb] .em-logo-bar { background-color: #0d0d0f !important; }
  [data-ogsb] .em-pill { background-color: #f6f06a !important; color: #0d0d0f !important; }
  [data-ogsb] .em-cal-box { background-color: #151518 !important; border-color: #34343d !important; }
  [data-ogsb] .em-cal-head { background-color: #f6f06a !important; color: #0d0d0f !important; }
  [data-ogsb] .em-ticket-wrap { background-color: #1d1d22 !important; border-color: #2d2d35 !important; }
  [data-ogsb] .em-btn-primary { background-color: #f6f06a !important; color: #0d0d0f !important; border-color: #f6f06a !important; }
  [data-ogsb] .em-btn-secondary { background-color: #202026 !important; color: #f4f4f5 !important; border-color: #3f3f46 !important; }
  [data-ogsb] .em-wa-card { background-color: #0f2419 !important; border-color: #1f5138 !important; }
  [data-ogsb] .em-wa-btn { background-color: #22c55e !important; color: #052e16 !important; }
  [data-ogsb] .em-footer { background-color: #111114 !important; border-top-color: #27272c !important; }
  [data-ogsc] .em-ink { color: #f4f4f5 !important; }
  [data-ogsc] .em-body { color: #d4d4d8 !important; }
  [data-ogsc] .em-muted { color: #a1a1aa !important; }
  [data-ogsc] .em-pill { color: #0d0d0f !important; }
  [data-ogsc] .em-cal-head { color: #0d0d0f !important; }
  [data-ogsc] .em-cal-day { color: #ffffff !important; }
  [data-ogsc] .em-btn-primary { color: #0d0d0f !important; }
  [data-ogsc] .em-btn-secondary { color: #f4f4f5 !important; }
  [data-ogsc] .em-wa-title { color: #86efac !important; }
  [data-ogsc] .em-wa-body { color: #dcfce7 !important; }
  [data-ogsc] .em-wa-btn { color: #052e16 !important; }
`.trim();

export const EMAIL_BRAND_MARK_HTML =
  `<table role="presentation" width="32" height="32" cellpadding="0" cellspacing="0" border="0" class="em-logo" style="width:32px;height:32px;background-color:#0d0d0f;border:1px solid #27272c;border-radius:9px;border-collapse:separate">` +
  `<tr><td align="center" valign="middle" style="padding:0;width:32px;height:32px;vertical-align:middle">` +
  `<table role="presentation" width="12" height="18" cellpadding="0" cellspacing="0" border="0" style="width:12px;height:18px;table-layout:fixed;border-collapse:collapse;margin:0 auto">` +
  `<tr>` +
  `<td width="5" height="5" style="padding:0;width:5px;height:5px;font-size:0;line-height:0"><div style="width:5px;height:5px;overflow:hidden"></div></td>` +
  `<td width="2" height="5" class="em-logo-bar" style="padding:0;width:2px;height:5px;background-color:#f6f06a;font-size:0;line-height:0"><div style="width:2px;height:5px;overflow:hidden"></div></td>` +
  `<td width="5" height="5" style="padding:0;width:5px;height:5px;font-size:0;line-height:0"><div style="width:5px;height:5px;overflow:hidden"></div></td>` +
  `</tr>` +
  `<tr>` +
  `<td colspan="3" width="12" height="2" class="em-logo-bar" style="padding:0;width:12px;height:2px;background-color:#f6f06a;font-size:0;line-height:0"><div style="width:12px;height:2px;overflow:hidden"></div></td>` +
  `</tr>` +
  `<tr>` +
  `<td width="5" height="11" style="padding:0;width:5px;height:11px;font-size:0;line-height:0"><div style="width:5px;height:11px;overflow:hidden"></div></td>` +
  `<td width="2" height="11" class="em-logo-bar" style="padding:0;width:2px;height:11px;background-color:#f6f06a;font-size:0;line-height:0"><div style="width:2px;height:11px;overflow:hidden"></div></td>` +
  `<td width="5" height="11" style="padding:0;width:5px;height:11px;font-size:0;line-height:0"><div style="width:5px;height:11px;overflow:hidden"></div></td>` +
  `</tr>` +
  `</table>` +
  `</td></tr></table>`;

export function buildEmailBrandHeaderHtml(statusPillLabel: string): string {
  return (
    `<tr><td class="em-header" style="padding:18px 24px;border-bottom:1px solid #f0f0f2">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>` +
    `<td style="vertical-align:middle">` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>` +
    `<td style="vertical-align:middle;padding-right:10px">${EMAIL_BRAND_MARK_HTML}</td>` +
    `<td class="em-ink" style="vertical-align:middle;font-size:15px;line-height:1;color:#0d0d0f;letter-spacing:-0.2px"><strong style="font-weight:700">Rohkris</strong><span style="font-weight:300">Pelita</span></td>` +
    `</tr></table>` +
    `</td>` +
    `<td align="right" style="vertical-align:middle">` +
    `<span class="em-pill" style="display:inline-block;background-color:#f6f06a;color:#0d0d0f;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:700;letter-spacing:0.2px">${escapeHtml(statusPillLabel)}</span>` +
    `</td>` +
    `</tr></table>` +
    `</td></tr>`
  );
}

function formatBenefitChipLabel(b: TicketEmailBenefit): string {
  const qty = Math.max(1, Number(b.totalQty ?? 1));
  return qty > 1 ? `${qty}x ${b.name}` : b.name;
}

function extractCalendarBadgeParts(startAt: string | null | undefined): {
  monthShort: string;
  day: string;
} | null {
  if (!startAt) return null;
  const date = new Date(startAt);
  if (Number.isNaN(date.getTime())) return null;
  const monthShort = new Intl.DateTimeFormat("id-ID", {
    timeZone: TIMEZONE,
    month: "short",
  })
    .format(date)
    .replace(/\.$/, "")
    .toUpperCase();
  const day = new Intl.DateTimeFormat("id-ID", {
    timeZone: TIMEZONE,
    day: "numeric",
  }).format(date);
  return { monthShort, day };
}

export function buildConfirmationEmail(input: ConfirmationEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const judul = input.edited
    ? "Jawaban Anda telah diperbarui"
    : input.ticket
      ? "E-Tiket & Bukti Pendaftaran"
      : "Pendaftaran Anda telah diterima";
  const statusPillLabel = input.edited
    ? "Diperbarui"
    : input.ticket
      ? "Terdaftar"
      : "Diterima";
  const subject = `${judul}: ${input.eventTitle}`.slice(0, 200);

  const butir = allQuestions(input.definition)
    .filter((q) => input.answers[q.id] !== undefined)
    .map((q) => ({ title: q.title, value: answerToText(q, input.answers[q.id], { files: input.files }) }))
    .filter((b) => b.value !== "");

  const collectiveAnswers = readCollectiveFromAnswers(input.answers);
  const googleCalendarUrl = buildGoogleCalendarUrl({
    title: input.eventTitle,
    startAt: input.startAt,
    endAt: input.endAt,
    location: input.eventLocation,
    description: input.confirmationMessage ?? `${judul} - ${input.siteName}`,
  });

  const teks: string[] = [
    `${judul}.`,
    "",
    `Kegiatan: ${input.eventTitle}`,
  ];
  if (input.eventDate) teks.push(`Waktu: ${input.eventDate}`);
  if (input.eventLocation) teks.push(`Lokasi: ${input.eventLocation}`);
  if (input.confirmationMessage) teks.push("", input.confirmationMessage);

  if (input.ticket) {
    const t = input.ticket;
    const kuponTeks = t.benefits.map(formatBenefitChipLabel).join(", ");
    const isGroupPass = (t.participants?.length ?? 0) > 1 || (t.participantCount ?? 1) > 1;
    teks.push(
      "",
      "----------------------------------------",
      "E-TIKET RESMI (TERDAFTAR)",
      "----------------------------------------",
    );
    if (t.representativeName) {
      teks.push(
        `Perwakilan   : ${t.representativeName}${t.representativePhone ? ` (${t.representativePhone})` : ""}`,
      );
    }
    if (isGroupPass && t.participants && t.participants.length > 0) {
      teks.push(`Peserta (${t.participants.length} orang):`);
      t.participants.forEach((p, idx) => {
        teks.push(`  ${idx + 1}. ${p.name}${p.note ? ` (${p.note})` : ""}`);
      });
    } else {
      teks.push(`Nama Peserta : ${t.attendeeName}`);
    }
    teks.push(`Kode Tiket   : ${t.ticketCode}`);
    if (kuponTeks) {
      teks.push(`Kupon        : ${kuponTeks}`);
    }
    if (t.downloadUrl) {
      teks.push(`Unduh PNG    : ${t.downloadUrl}`);
    }
    if (googleCalendarUrl) {
      teks.push(`Kalender     : ${googleCalendarUrl}`);
    }
    if (t.groupTickets && t.groupTickets.length > 1) {
      teks.push("", "Daftar Tiket Individu Rombongan:");
      t.groupTickets.forEach((gt, idx) => {
        teks.push(`  ${idx + 1}. ${gt.attendeeName} - ${gt.ticketCode} -> ${gt.downloadUrl}`);
      });
    } else if (t.cards.length > 1) {
      teks.push("", "Daftar Tiket Individu Rombongan:");
      t.cards.forEach((card, idx) => {
        const url = card.imageDownloadUrl || card.pageUrl || "";
        teks.push(
          `  ${idx + 1}. ${card.attendeeName} - ${card.ticketCode}${url ? ` -> ${url}` : ""}`,
        );
      });
    }
    teks.push(
      "Tunjukkan kode QR atau Barcode pada kartu E-Tiket ini saat registrasi ulang di lokasi kegiatan.",
      "----------------------------------------",
    );
  } else {
    if (googleCalendarUrl) {
      teks.push(`Kalender: ${googleCalendarUrl}`);
    }
    if (collectiveAnswers) {
      teks.push(
        "",
        `Perwakilan Pendaftar: ${collectiveAnswers.repName} (${collectiveAnswers.repPhone})`,
        `Daftar Peserta (${collectiveAnswers.participants.length} orang):`,
      );
      collectiveAnswers.participants.forEach((p, idx) => {
        teks.push(`  ${idx + 1}. ${p.name}${p.note ? ` (${p.note})` : ""}`);
      });
    }

    if (butir.length > 0) {
      teks.push("", "Salinan jawaban Anda:", "");
      for (const b of butir) teks.push(`${b.title}`, `  ${b.value.replace(/\n/g, "\n  ")}`, "");
    }
  }

  if (input.whatsappInvite) {
    teks.push(
      "",
      `${input.whatsappInvite.title}:`,
      input.whatsappInvite.message,
      `${input.whatsappInvite.buttonLabel}: ${input.whatsappInvite.url}`,
    );
  }

  if (input.editUrl) {
    teks.push(
      "",
      "Ubah jawaban:",
      input.editUrl,
      "",
      "Simpan tautan ini secara pribadi - siapa pun yang memilikinya dapat mengubah jawaban Anda.",
    );
  }
  teks.push("", `- ${input.siteName}`);

  // Ringkasan acara bergaya Luma (kalender mini + waktu + lokasi + info tiket)
  const calParts = extractCalendarBadgeParts(input.startAt);
  const summaryLinesHtml: string[] = [];
  if (input.eventDate) {
    summaryLinesHtml.push(
      `<div class="em-ink" style="font-size:14px;font-weight:700;line-height:1.4;color:#0d0d0f">${escapeHtml(input.eventDate)}</div>`,
    );
  }
  if (input.eventLocation) {
    summaryLinesHtml.push(
      `<div class="em-body" style="margin-top:${summaryLinesHtml.length > 0 ? "4px" : "0"};font-size:13px;line-height:1.45;color:#3f3f46">${escapeHtml(input.eventLocation)}</div>`,
    );
  }
  if (input.ticket) {
    const t = input.ticket;
    const totalCount = Math.max(
      1,
      Number(t.participantCount ?? (t.participants?.length || 1)),
    );
    const kuponList = t.benefits.map(formatBenefitChipLabel).join(", ");
    const attendeeLine = t.representativeName
      ? `${escapeHtml(t.representativeName)}${totalCount > 1 ? ` (${totalCount} peserta)` : ""}`
      : escapeHtml(t.attendeeName);
    const dividerStyle =
      summaryLinesHtml.length > 0
        ? "margin-top:10px;padding-top:10px;border-top:1px solid #e4e4e7;"
        : "";
    summaryLinesHtml.push(
      `<div class="em-divider em-muted" style="${dividerStyle}font-size:12px;line-height:1.55;color:#55555d">` +
        `Peserta: <strong class="em-ink" style="color:#0d0d0f">${attendeeLine}</strong>` +
        ` &middot; Kode: <strong class="em-ink" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0d0d0f">${escapeHtml(t.ticketCode)}</strong>` +
        (kuponList
          ? `<br />Kupon: <strong class="em-ink" style="color:#0d0d0f">${escapeHtml(kuponList)}</strong>`
          : "") +
        `</div>`,
    );
  }

  const eventSummaryCardHtml =
    summaryLinesHtml.length > 0
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-surface" style="margin:18px 0;background-color:#f8f8f7;border:1px solid #e4e4e7;border-radius:16px;border-collapse:separate">` +
        `<tr><td style="padding:16px 18px">` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">` +
        `<tr>` +
        (calParts
          ? `<td width="56" style="vertical-align:top;padding-right:12px">` +
            `<table role="presentation" width="48" cellpadding="0" cellspacing="0" class="em-cal-box" style="width:48px;border-radius:12px;overflow:hidden;border:1px solid #d4d4d8;background-color:#ffffff;border-collapse:separate">` +
            `<tr><td align="center" class="em-cal-head" style="background-color:#0d0d0f;color:#f6f06a;font-size:10px;font-weight:700;letter-spacing:0.8px;padding:4px 2px;line-height:1">${escapeHtml(calParts.monthShort)}</td></tr>` +
            `<tr><td align="center" class="em-cal-day" style="color:#0d0d0f;font-size:18px;font-weight:800;padding:5px 2px;line-height:1.1">${escapeHtml(calParts.day)}</td></tr>` +
            `</table>` +
            `</td>`
          : "") +
        `<td style="vertical-align:top">${summaryLinesHtml.join("")}</td>` +
        `</tr></table>` +
        `</td></tr></table>`
      : "";

  let tiketHtml = "";
  if (input.ticket) {
    const t = input.ticket;
    const totalCards = t.cards.length;
    const totalGroupItems = Math.max(totalCards, t.groupTickets?.length ?? 0);

    const cardsHtml = t.cards
      .map((card, index) => {
        const headingHtml =
          totalCards > 1
            ? `<div class="em-muted" style="margin:18px 0 6px;font-size:12px;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;color:#55555d">Tiket ${index + 1} dari ${totalCards}: ${escapeHtml(card.attendeeName)}</div>`
            : "";

        const imgWrapperMargin = totalCards > 1 ? "0 0 8px" : "18px 0 14px";
        const cardImgHtml =
          `<div class="em-ticket-wrap" style="margin:${imgWrapperMargin};border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;background-color:#f3f3f1">` +
          `<img src="cid:${escapeHtml(card.cid)}" width="612" alt="E-Tiket ${escapeHtml(card.attendeeName)} (${escapeHtml(card.ticketCode)})" style="display:block;width:100%;max-width:612px;height:auto;border:0;outline:none;text-decoration:none" />` +
          `</div>`;

        const perCardActionHtml =
          totalCards > 1 && card.imageDownloadUrl
            ? `<div style="margin:0 0 12px;text-align:right">` +
              `<a href="${escapeHtml(card.imageDownloadUrl)}" target="_blank" rel="noopener noreferrer" class="em-btn-secondary" style="display:inline-block;background-color:#ffffff;color:#0d0d0f;border:1.5px solid #d4d4d8;border-radius:999px;padding:6px 14px;font-size:11px;font-weight:700;text-decoration:none">Unduh PNG (${escapeHtml(card.ticketCode)})</a>` +
              `</div>`
            : "";

        return headingHtml + cardImgHtml + perCardActionHtml;
      })
      .join("");

    const extraGroupTickets =
      t.groupTickets && t.groupTickets.length > totalCards
        ? t.groupTickets.slice(totalCards)
        : [];
    const extraGroupHtml =
      extraGroupTickets.length > 0
        ? `<div class="em-surface em-body" style="margin:14px 0 12px;padding:14px 16px;border:1px solid #e4e4e7;border-radius:14px;background-color:#f8f8f7;font-size:12px;color:#27272c">` +
          `<div class="em-ink" style="font-weight:700;margin-bottom:6px;color:#0d0d0f">Tiket anggota lainnya (${extraGroupTickets.length} peserta tambahan):</div>` +
          extraGroupTickets
            .map(
              (gt, idx) =>
                `<div style="margin:4px 0">${totalCards + idx + 1}. <strong class="em-ink" style="color:#0d0d0f">${escapeHtml(gt.attendeeName)}</strong> (${escapeHtml(gt.ticketCode)}) - ` +
                `<a href="${escapeHtml(gt.downloadUrl)}" target="_blank" rel="noopener noreferrer" class="em-ink" style="color:#0d0d0f;font-weight:700">Buka E-Tiket</a></div>`,
            )
            .join("") +
          `</div>`
        : "";

    const actionButtons: string[] = [];
    if (t.downloadUrl) {
      actionButtons.push(
        `<a href="${escapeHtml(t.downloadUrl)}" target="_blank" rel="noopener noreferrer" class="em-btn-primary" style="display:inline-block;margin:4px;background-color:#0d0d0f;color:#ffffff;border:1.5px solid #0d0d0f;border-radius:999px;padding:12px 22px;font-size:13px;font-weight:700;text-decoration:none;letter-spacing:0.2px">` +
          (totalGroupItems > 1
            ? `Buka &amp; Unduh Semua E-Tiket PNG (${totalGroupItems} Peserta)`
            : "Buka &amp; Unduh E-Tiket PNG Resolusi Penuh") +
          `</a>`,
      );
    }
    if (googleCalendarUrl) {
      actionButtons.push(
        `<a href="${escapeHtml(googleCalendarUrl)}" target="_blank" rel="noopener noreferrer" class="em-btn-secondary" style="display:inline-block;margin:4px;background-color:#ffffff;color:#0d0d0f;border:1.5px solid #d4d4d8;border-radius:999px;padding:12px 18px;font-size:13px;font-weight:600;text-decoration:none">Tambah ke Google Calendar</a>`,
      );
    }

    const actionsHtml =
      actionButtons.length > 0
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 8px"><tr><td align="center">${actionButtons.join("")}</td></tr></table>`
        : "";

    const instructionHtml =
      `<p class="em-muted" style="margin:6px 0 14px;text-align:center;font-size:12px;line-height:1.55;color:#6f6f78">` +
      `Tunjukkan kode QR atau Barcode pada kartu E-Tiket di atas saat registrasi ulang di lokasi kegiatan.` +
      `</p>`;

    tiketHtml = cardsHtml + extraGroupHtml + actionsHtml + instructionHtml;
  }

  let nonTicketSummaryHtml = "";
  if (!input.ticket) {
    const calendarBtnNonTicket = googleCalendarUrl
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 16px"><tr><td align="left">` +
        `<a href="${escapeHtml(googleCalendarUrl)}" target="_blank" rel="noopener noreferrer" class="em-btn-secondary" style="display:inline-block;background-color:#ffffff;color:#0d0d0f;border:1.5px solid #d4d4d8;border-radius:999px;padding:10px 18px;font-size:13px;font-weight:600;text-decoration:none">Tambah ke Google Calendar</a>` +
        `</td></tr></table>`
      : "";

    const collectiveSummaryHtml = collectiveAnswers
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-surface" style="margin:18px 0 10px;background-color:#f8f8f7;border:1px solid #e4e4e7;border-radius:14px;border-collapse:separate">` +
        `<tr><td style="padding:14px 16px">` +
        `<div class="em-muted" style="font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#6f6f78">Data Perwakilan &amp; Peserta</div>` +
        `<div class="em-ink" style="font-size:14px;font-weight:700;color:#0d0d0f;margin-top:4px">${escapeHtml(collectiveAnswers.repName)} - WA: ${escapeHtml(collectiveAnswers.repPhone)}</div>` +
        `<div class="em-body" style="font-size:13px;color:#27272c;margin-top:6px;line-height:1.55">` +
        collectiveAnswers.participants
          .map(
            (p, idx) =>
              `${idx + 1}. ${escapeHtml(p.name)}${p.note ? ` (${escapeHtml(p.note)})` : ""}`,
          )
          .join("<br />") +
        `</div>` +
        `</td></tr></table>`
      : "";

    const baris = butir
      .map(
        (b) =>
          `<tr><td class="em-divider" style="padding:10px 0;border-bottom:1px solid #ececee;vertical-align:top">` +
          `<div class="em-muted" style="font-size:12px;color:#6f6f78">${escapeHtml(b.title)}</div>` +
          `<div class="em-ink" style="margin-top:2px;font-size:14px;color:#18181b;white-space:pre-wrap">${escapeHtml(b.value)}</div></td></tr>`,
      )
      .join("");

    const rincianHtml =
      butir.length > 0
        ? `<h2 class="em-ink" style="margin:22px 0 8px;font-size:14px;font-weight:700;color:#0d0d0f">Rincian Jawaban Formulir:</h2>` +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${baris}</table>`
        : "";

    nonTicketSummaryHtml = calendarBtnNonTicket + collectiveSummaryHtml + rincianHtml;
  }

  const whatsappHtml = input.whatsappInvite
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-wa-card" style="margin:18px 0 4px;background-color:#ecfdf3;border:1px solid #a6f4c5;border-radius:16px;border-collapse:separate">` +
      `<tr><td style="padding:16px 18px">` +
      `<div class="em-wa-title" style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#067647;margin-bottom:4px">${escapeHtml(input.whatsappInvite.title)}</div>` +
      `<div class="em-wa-body" style="font-size:14px;color:#18181b;line-height:1.55;margin-bottom:12px">${escapeHtml(input.whatsappInvite.message)}</div>` +
      `<a href="${escapeHtml(input.whatsappInvite.url)}" target="_blank" rel="noopener noreferrer" class="em-wa-btn" style="display:inline-block;background-color:#067647;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 18px;border-radius:999px">${escapeHtml(input.whatsappInvite.buttonLabel)}</a>` +
      `</td></tr></table>`
    : "";

  const preheaderParts = [
    judul,
    input.eventTitle,
    input.eventDate ?? "",
    input.eventLocation ?? "",
  ].filter(Boolean);
  const preheaderText = preheaderParts.join(" - ").slice(0, 180);

  const html =
    `<!doctype html><html lang="id"><head>` +
    `<meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width,initial-scale=1" />` +
    `<meta name="color-scheme" content="light dark" />` +
    `<meta name="supported-color-schemes" content="light dark" />` +
    `<style>${EMAIL_ADAPTIVE_THEME_STYLE}</style>` +
    `</head>` +
    `<body class="em-bg" style="margin:0;padding:0;background-color:#f3f3f1;color:#0d0d0f;font-family:${EMAIL_FONT_STACK};-webkit-text-size-adjust:100%">` +
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(preheaderText)}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-bg" style="padding:24px 12px;background-color:#f3f3f1"><tr><td align="center">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-card" style="max-width:660px;width:100%;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:22px;overflow:hidden;border-collapse:separate">` +
    // Top Brand Header Bar (Gaya Luma dengan logo salib geometris)
    buildEmailBrandHeaderHtml(statusPillLabel) +
    // Body utama
    `<tr><td style="padding:24px 24px 22px">` +
    `<div class="em-muted" style="font-size:12px;font-weight:600;letter-spacing:0.6px;text-transform:uppercase;color:#6f6f78">${escapeHtml(judul)}</div>` +
    `<h1 class="em-ink" style="margin:6px 0 0;font-size:23px;line-height:1.22;font-weight:700;letter-spacing:-0.4px;color:#0d0d0f">${escapeHtml(input.eventTitle)}</h1>` +
    eventSummaryCardHtml +
    (input.confirmationMessage
      ? `<p class="em-body" style="margin:0 0 18px;font-size:14.5px;line-height:1.65;color:#27272c;white-space:pre-wrap">${escapeHtml(input.confirmationMessage)}</p>`
      : "") +
    tiketHtml +
    whatsappHtml +
    nonTicketSummaryHtml +
    (input.editUrl
      ? `<p style="margin:22px 0 6px"><a href="${escapeHtml(input.editUrl)}" class="em-btn-secondary" style="display:inline-block;background-color:#ffffff;color:#0d0d0f;border:1.5px solid #d4d4d8;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:13px;font-weight:600">Ubah jawaban</a></p>` +
        `<p class="em-muted" style="margin:0;font-size:12px;color:#6f6f78">Simpan tautan ini secara pribadi - siapa pun yang memilikinya dapat mengubah jawaban Anda.</p>`
      : "") +
    `</td></tr>` +
    // Footer
    `<tr><td class="em-footer" style="padding:16px 24px;border-top:1px solid #f0f0f2;background-color:#fafaf9;text-align:center;font-size:12px;line-height:1.5;color:#6f6f78">` +
    `<strong class="em-ink" style="color:#0d0d0f">${escapeHtml(input.siteName)}</strong><br />` +
    `<span>Email konfirmasi otomatis. Balas email ini apabila perlu menghubungi panitia.</span>` +
    `</td></tr>` +
    `</table></td></tr></table></body></html>`;

  return { subject, text: teks.join("\n"), html };
}
