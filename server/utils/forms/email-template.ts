// File: server/utils/forms/email-template.ts

/**
 * Penyusun pesan email konfirmasi pendaftaran & E-Tiket resmi.
 *
 * Menggunakan tata letak kolom tunggal seragam tanpa @media pemecah kolom sehingga
 * tampilan di Desktop dan Handphone (termasuk mode gelap aplikasi email) 100% konsisten,
 * dengan menyematkan gambar PNG kartu E-Tiket asli (cid:) hasil renderTicketPng.
 *
 * Seluruh isian peserta selalu melewati escapeHtml.
 */

import { allQuestions, type FormDefinition, type StoredAnswers } from "#shared/types/forms";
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

function formatBenefitChipLabel(b: TicketEmailBenefit): string {
  const qty = Math.max(1, Number(b.totalQty ?? 1));
  return qty > 1 ? `${qty}x ${b.name}` : b.name;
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
  const subject = `${judul}: ${input.eventTitle}`.slice(0, 200);

  const butir = allQuestions(input.definition)
    .filter((q) => input.answers[q.id] !== undefined)
    .map((q) => ({ title: q.title, value: answerToText(q, input.answers[q.id], { files: input.files }) }))
    .filter((b) => b.value !== "");

  const collectiveAnswers = readCollectiveFromAnswers(input.answers);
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
      teks.push(`Perwakilan   : ${t.representativeName}${t.representativePhone ? ` (${t.representativePhone})` : ""}`);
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

  let tiketHtml = "";
  if (input.ticket) {
    const t = input.ticket;
    const totalCards = t.cards.length;
    const totalGroupItems = Math.max(totalCards, t.groupTickets?.length ?? 0);

    const cardsHtml = t.cards
      .map((card, index) => {
        const headingHtml =
          totalCards > 1
            ? `<div style="margin:18px 0 6px;font-size:12px;font-weight:bold;letter-spacing:0.5px;text-transform:uppercase;color:#27272c">Tiket ${index + 1} dari ${totalCards}: ${escapeHtml(card.attendeeName)}</div>`
            : "";

        const imgWrapperMargin = totalCards > 1 ? "0 0 8px" : "16px 0 12px";
        const cardImgHtml =
          `<div style="margin:${imgWrapperMargin};border-radius:18px;overflow:hidden;background:#f3f3f1">` +
          `<img src="cid:${escapeHtml(card.cid)}" width="632" alt="E-Tiket ${escapeHtml(card.attendeeName)} (${escapeHtml(card.ticketCode)})" style="display:block;width:100%;max-width:632px;height:auto;border:0;outline:none;text-decoration:none" />` +
          `</div>`;

        const perCardActionHtml =
          totalCards > 1 && card.imageDownloadUrl
            ? `<div style="margin:0 0 12px;text-align:right">` +
              `<a href="${escapeHtml(card.imageDownloadUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#ffffff;color:#0d0d0f;border:1.5px solid #0d0d0f;border-radius:999px;padding:5px 12px;font-size:11px;font-weight:bold;text-decoration:none">Unduh PNG (${escapeHtml(card.ticketCode)})</a>` +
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
        ? `<div style="margin:14px 0 12px;padding:12px 14px;border:1px solid #d4d4d8;border-radius:12px;background:#faf8f2;font-size:12px;color:#27272c">` +
          `<div style="font-weight:bold;margin-bottom:6px">Tiket anggota lainnya (${extraGroupTickets.length} peserta tambahan):</div>` +
          extraGroupTickets
            .map(
              (gt, idx) =>
                `<div style="margin:4px 0">${totalCards + idx + 1}. <strong>${escapeHtml(gt.attendeeName)}</strong> (${escapeHtml(gt.ticketCode)}) - ` +
                `<a href="${escapeHtml(gt.downloadUrl)}" target="_blank" rel="noopener noreferrer" style="color:#0d0d0f;font-weight:bold">Buka E-Tiket</a></div>`,
            )
            .join("") +
          `</div>`
        : "";

    const downloadButtonHtml = t.downloadUrl
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 8px"><tr><td align="center">` +
        `<a href="${escapeHtml(t.downloadUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#0d0d0f;color:#f6f06a;border:2px solid #0d0d0f;border-radius:999px;padding:12px 24px;font-size:13px;font-weight:bold;text-decoration:none;letter-spacing:0.3px">` +
        (totalGroupItems > 1
          ? `Buka &amp; Unduh Semua E-Tiket PNG (${totalGroupItems} Peserta)`
          : "Buka &amp; Unduh E-Tiket PNG Resolusi Penuh") +
        `</a>` +
        `</td></tr></table>`
      : "";

    const instructionHtml =
      `<p style="margin:4px 0 14px;text-align:center;font-size:12px;line-height:1.5;color:#55555d">` +
      `Tunjukkan kode QR atau Barcode pada kartu E-Tiket di atas saat registrasi ulang di lokasi kegiatan.` +
      `</p>`;

    tiketHtml = cardsHtml + extraGroupHtml + downloadButtonHtml + instructionHtml;
  }

  let nonTicketSummaryHtml = "";
  if (!input.ticket) {
    const collectiveSummaryHtml = collectiveAnswers
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 10px;background:#fafaf8;border:1px solid #dedee2;border-radius:12px">` +
        `<tr><td style="padding:14px 16px">` +
        `<div style="font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#6f6f78">Data Perwakilan &amp; Peserta</div>` +
        `<div style="font-size:14px;font-weight:bold;color:#0d0d0f;margin-top:4px">${escapeHtml(collectiveAnswers.repName)} - WA: ${escapeHtml(collectiveAnswers.repPhone)}</div>` +
        `<div style="font-size:13px;color:#27272c;margin-top:6px">` +
        collectiveAnswers.participants
          .map((p, idx) => `${idx + 1}. ${escapeHtml(p.name)}${p.note ? ` (${escapeHtml(p.note)})` : ""}`)
          .join("<br />") +
        `</div>` +
        `</td></tr></table>`
      : "";

    const baris = butir
      .map(
        (b) =>
          `<tr><td style="padding:10px 0;border-bottom:1px solid #ececee;vertical-align:top">` +
          `<div style="font-size:13px;color:#55555d">${escapeHtml(b.title)}</div>` +
          `<div style="font-size:15px;color:#18181b;white-space:pre-wrap">${escapeHtml(b.value)}</div></td></tr>`,
      )
      .join("");

    const rincianHtml =
      butir.length > 0
        ? `<h2 style="margin:24px 0 10px;font-size:15px;font-weight:bold;color:#0d0d0f">Rincian Jawaban Formulir:</h2>` +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${baris}</table>`
        : "";

    nonTicketSummaryHtml = collectiveSummaryHtml + rincianHtml;
  }

  const whatsappHtml = input.whatsappInvite
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#f0fdf4;border:1.5px solid #16a34a;border-radius:14px">` +
      `<tr><td style="padding:18px 20px">` +
      `<div style="font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#15803d;margin-bottom:4px">${escapeHtml(input.whatsappInvite.title)}</div>` +
      `<div style="font-size:14px;color:#18181b;line-height:1.5;margin-bottom:14px">${escapeHtml(input.whatsappInvite.message)}</div>` +
      `<a href="${escapeHtml(input.whatsappInvite.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#15803d;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:11px 20px;border-radius:999px">${escapeHtml(input.whatsappInvite.buttonLabel)}</a>` +
      `</td></tr></table>`
    : "";

  const html =
    `<!doctype html><html lang="id"><head>` +
    `<meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width,initial-scale=1" />` +
    `<meta name="color-scheme" content="light only" />` +
    `<meta name="supported-color-schemes" content="light only" />` +
    `</head>` +
    `<body style="margin:0;padding:0;background:#f3f3f1;color:#0d0d0f;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:20px 10px;background:#f3f3f1"><tr><td align="center">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;width:100%;background:#ffffff;border-radius:18px;padding:24px;box-sizing:border-box">` +
    `<tr><td>` +
    `<h1 style="margin:0 0 6px;font-size:20px;line-height:1.25;color:#0d0d0f">${escapeHtml(judul)}</h1>` +
    `<p style="margin:0 0 14px;font-size:15px;color:#55555d">${escapeHtml(input.eventTitle)}</p>` +
    (input.confirmationMessage
      ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#27272c;white-space:pre-wrap">${escapeHtml(input.confirmationMessage)}</p>`
      : "") +
    tiketHtml +
    whatsappHtml +
    nonTicketSummaryHtml +
    (input.editUrl
      ? `<p style="margin:22px 0 6px"><a href="${escapeHtml(input.editUrl)}" style="display:inline-block;background:#0d0d0f;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:14px">Ubah jawaban</a></p>` +
        `<p style="margin:0;font-size:12px;color:#6f6f78">Simpan tautan ini secara pribadi - siapa pun yang memilikinya dapat mengubah jawaban Anda.</p>`
      : "") +
    `<p style="margin:24px 0 0;font-size:12px;color:#6f6f78">${escapeHtml(input.siteName)}</p>` +
    `</td></tr></table></td></tr></table></body></html>`;

  return { subject, text: teks.join("\n"), html };
}
