// File: server/utils/tickets/resend-email.ts

import type {
  EventFormRow,
  EventRow,
  FormResponseFileRow,
  FormResponseRow,
  SiteSettings,
  TicketWithBenefits,
} from "#shared/types/db";
import type { FormDefinition, StoredAnswers } from "#shared/types/forms";
import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import { resolveWhatsappInvite } from "#shared/utils/forms/whatsapp";
import { readDefinition } from "~~/server/utils/data/forms";
import { getSiteSettings } from "~~/server/utils/data/public";
import { execute, nowDb, query, queryOne } from "~~/server/utils/db";
import { isEmailConfigured, sendEmail } from "~~/server/utils/email/mailer";
import { getSiteUrl } from "~~/server/utils/env";
import { buildConfirmationEmail } from "~~/server/utils/forms/email-template";
import {
  getEventTickets,
  getTicketById,
  getTicketsByResponseId,
} from "~~/server/utils/tickets/data";
import { buildTicketEmailAssets } from "~~/server/utils/tickets/email-assets";
import {
  resolveAttendeeEmail,
  resolveAttendeeOrg,
  resolveAttendeePhone,
} from "~~/server/utils/tickets/ticket-code";

export const BULK_RESEND_DEFAULT_LIMIT = 50;
export const BULK_RESEND_DEFAULT_DELAY_MS = 150;

export type SingleTicketResendResult = {
  ok: boolean;
  message: string;
  recipientEmail?: string;
  emailSentAt?: string;
};

export type BulkTicketResendResult = {
  ok: boolean;
  message: string;
  sentCount: number;
  failedCount: number;
  remainingCount: number;
};

function parseAnswersSafe(raw: string | null | undefined): StoredAnswers {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as StoredAnswers;
  } catch {
    return {};
  }
}

async function sendTicketBundleEmail(params: {
  responseId: string;
  eventRow: EventRow;
  formRow: EventFormRow | null;
  respRow: FormResponseRow | null;
  fileRows: FormResponseFileRow[];
  ticketsToSend: TicketWithBenefits[];
  settings: SiteSettings;
  siteUrl: string;
}): Promise<SingleTicketResendResult> {
  const { eventRow, formRow, respRow, fileRows, ticketsToSend, settings, siteUrl } = params;
  const primaryTicket = ticketsToSend[0];
  if (!primaryTicket) {
    return { ok: false, message: "Tiket tidak ditemukan." };
  }

  const definition: FormDefinition =
    (formRow ? readDefinition(formRow.definition) : null) ?? { schemaVersion: 1, sections: [] };
  const answers = parseAnswersSafe(respRow?.answers);

  const recipientEmail =
    primaryTicket.attendee_email ??
    respRow?.respondent_email ??
    resolveAttendeeEmail(answers, definition);
  if (!recipientEmail) {
    return { ok: false, message: "Tiket tidak memiliki alamat email yang tersimpan." };
  }

  const filesMap = new Map(fileRows.map((f) => [f.id, { id: f.id, name: f.original_name }]));
  const fallbackPhone = resolveAttendeePhone(answers, definition);
  const eventDate =
    formatRentangKegiatan(eventRow.start_at, eventRow.end_at) ?? formatTanggal(eventRow.start_at);

  try {
    const { ticketEmailData, attachments } = await buildTicketEmailAssets({
      siteUrl,
      responseId: params.responseId,
      event: eventRow,
      eventDate,
      tickets: ticketsToSend.map((st) => ({
        ticketCode: st.ticket_code,
        attendeeName: st.attendee_name,
        attendeeEmail: st.attendee_email ?? recipientEmail,
        attendeePhone: st.representative_phone ?? fallbackPhone,
        attendeeOrg: resolveAttendeeOrg(answers, definition, st.attendee_name),
        representativeName: st.representative_name ?? null,
        representativePhone: st.representative_phone ?? null,
        participantCount: Math.max(
          1,
          Number(st.participant_count ?? st.participants?.length ?? 1),
        ),
        participants: (st.participants ?? []).map((p) => ({
          name: p.participant_name,
          note: p.participant_note,
        })),
        benefits: st.benefits.map((b) => ({
          key: b.benefit_key,
          name: b.benefit_name,
          totalQty: Math.max(1, Number(b.total_qty ?? 1)),
        })),
        checkinStatus: st.checkin_status,
      })),
    });

    const isi = buildConfirmationEmail({
      siteName: settings.site_name ?? "Rohkris SMK Plus Pelita Nusantara",
      eventTitle: eventRow.title,
      eventDate,
      startAt: eventRow.start_at,
      endAt: eventRow.end_at,
      eventLocation: eventRow.location,
      definition,
      answers,
      files: filesMap,
      editUrl: null,
      confirmationMessage: formRow?.confirmation_message ?? null,
      ticket: ticketEmailData,
      whatsappInvite: resolveWhatsappInvite({
        enabled: formRow?.whatsapp_enabled,
        url: formRow?.whatsapp_url,
        message: formRow?.whatsapp_message,
      }),
    });

    const sent = await sendEmail({
      to: recipientEmail,
      ...isi,
      replyTo: settings.contact_email ?? null,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    if (sent) {
      const sentAtDb = nowDb();
      await execute(
        "UPDATE form_responses SET email_status = 'sent', email_sent_at = ? WHERE id = ?",
        [sentAtDb, params.responseId],
      ).catch(() => undefined);
      return {
        ok: true,
        recipientEmail,
        emailSentAt: new Date().toISOString(),
        message: `E-Tiket berhasil dikirim ulang ke ${recipientEmail}.`,
      };
    }

    await execute(
      "UPDATE form_responses SET email_status = 'failed' WHERE id = ? AND email_status <> 'sent'",
      [params.responseId],
    ).catch(() => undefined);
    return {
      ok: false,
      recipientEmail,
      message: "Gagal mengirim email tiket. Coba lagi beberapa saat lagi.",
    };
  } catch (err) {
    console.error("Gagal mengirim ulang tiket email:", err);
    await execute(
      "UPDATE form_responses SET email_status = 'failed' WHERE id = ? AND email_status <> 'sent'",
      [params.responseId],
    ).catch(() => undefined);
    return {
      ok: false,
      recipientEmail,
      message: "Gagal memproses pengiriman email tiket. Silakan coba lagi beberapa saat lagi.",
    };
  }
}

export async function resendTicketEmailByTicketId(
  ticketId: string,
): Promise<SingleTicketResendResult> {
  if (!(await isEmailConfigured())) {
    return { ok: false, message: "Pengiriman email belum dikonfigurasi pada server." };
  }

  const ticket = await getTicketById(ticketId);
  if (!ticket) {
    return { ok: false, message: "Tiket tidak ditemukan." };
  }

  const [eventRow, formRow, respRow, fileRows, siblingTickets, settings] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [ticket.event_id]),
    queryOne<EventFormRow>("SELECT * FROM event_forms WHERE event_id = ?", [ticket.event_id]),
    queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [ticket.response_id]),
    query<FormResponseFileRow>("SELECT * FROM form_response_files WHERE response_id = ?", [
      ticket.response_id,
    ]),
    getTicketsByResponseId(ticket.response_id),
    getSiteSettings(),
  ]);
  if (!eventRow) {
    return { ok: false, message: "Data kegiatan tidak ditemukan." };
  }

  return sendTicketBundleEmail({
    responseId: ticket.response_id,
    eventRow,
    formRow,
    respRow,
    fileRows,
    ticketsToSend: siblingTickets.length > 0 ? siblingTickets : [ticket],
    settings,
    siteUrl: getSiteUrl(),
  });
}

function waitMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mengirim ulang seluruh email E-Tiket yang berstatus belum terkirim (`failed` / `pending` / `none`)
 * pada suatu kegiatan secara berurutan, dideduplikasi berdasarkan `response_id` agar rombongan
 * mode `per_participant` hanya menerima 1 email lengkap.
 */
export async function resendUnsentTicketEmailsForEvent(
  eventId: string,
  options?: { maxBatch?: number; delayMs?: number },
): Promise<BulkTicketResendResult> {
  if (!(await isEmailConfigured())) {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      remainingCount: 0,
      message: "Pengiriman email belum dikonfigurasi. Atur SMTP terlebih dahulu di menu Pengaturan.",
    };
  }

  const [eventRow, formRow, allTickets, settings] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [eventId]),
    queryOne<EventFormRow>("SELECT * FROM event_forms WHERE event_id = ?", [eventId]),
    getEventTickets(eventId),
    getSiteSettings(),
  ]);

  if (!eventRow) {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      remainingCount: 0,
      message: "Kegiatan tidak ditemukan.",
    };
  }

  // Kelompokkan tiket berdasarkan response_id untuk menghindari duplikasi email rombongan.
  const grouped = new Map<string, TicketWithBenefits[]>();
  for (const t of allTickets) {
    if (!t.attendee_email?.trim()) continue;
    if (t.email_status === "sent") continue;
    const list = grouped.get(t.response_id) ?? [];
    list.push(t);
    grouped.set(t.response_id, list);
  }

  const targets = Array.from(grouped.entries());
  if (targets.length === 0) {
    return {
      ok: true,
      sentCount: 0,
      failedCount: 0,
      remainingCount: 0,
      message: "Semua tiket beralamat email pada kegiatan ini sudah berstatus terkirim.",
    };
  }

  const maxBatch = Math.max(1, options?.maxBatch ?? BULK_RESEND_DEFAULT_LIMIT);
  const delayMs = Math.max(0, options?.delayMs ?? BULK_RESEND_DEFAULT_DELAY_MS);
  const batch = targets.slice(0, maxBatch);
  const remainingCount = Math.max(0, targets.length - batch.length);
  const siteUrl = getSiteUrl();

  let sentCount = 0;
  let failedCount = 0;

  for (let i = 0; i < batch.length; i += 1) {
    const [responseId, ticketsToSend] = batch[i]!;
    const [respRow, fileRows] = await Promise.all([
      queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [responseId]),
      query<FormResponseFileRow>("SELECT * FROM form_response_files WHERE response_id = ?", [
        responseId,
      ]),
    ]);

    const res = await sendTicketBundleEmail({
      responseId,
      eventRow,
      formRow,
      respRow,
      fileRows,
      ticketsToSend,
      settings,
      siteUrl,
    });
    if (res.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
    }

    if (i < batch.length - 1 && delayMs > 0) {
      await waitMs(delayMs);
    }
  }

  const extraRemaining =
    remainingCount > 0 ? ` Masih ada ${remainingCount} email tersisa; klik sekali lagi untuk melanjutkan.` : "";

  if (sentCount > 0 && failedCount === 0) {
    return {
      ok: true,
      sentCount,
      failedCount,
      remainingCount,
      message: `Berhasil mengirim ulang ${sentCount} email E-Tiket.${extraRemaining}`,
    };
  }
  if (sentCount > 0 && failedCount > 0) {
    return {
      ok: true,
      sentCount,
      failedCount,
      remainingCount,
      message: `Berhasil mengirim ${sentCount} email, namun ${failedCount} email gagal terkirim.${extraRemaining}`,
    };
  }
  return {
    ok: false,
    sentCount,
    failedCount,
    remainingCount,
    message: `Gagal mengirim ulang ${failedCount} email E-Tiket. Periksa pengaturan SMTP di menu Pengaturan.`,
  };
}
