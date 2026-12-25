// File: server/api/admin/tickets/[ticketId]/resend-email.post.ts

import { defineEventHandler, getRouterParam } from "h3";

import type {
  EventFormRow,
  EventRow,
  FormResponseFileRow,
  FormResponseRow,
} from "#shared/types/db";
import type { FormDefinition, StoredAnswers } from "#shared/types/forms";
import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import { resolveWhatsappInvite } from "#shared/utils/forms/whatsapp";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { readDefinition } from "~~/server/utils/data/forms";
import { getSiteSettings } from "~~/server/utils/data/public";
import { execute, nowDb, query, queryOne } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { isEmailConfigured, sendEmail } from "~~/server/utils/email/mailer";
import { getSiteUrl } from "~~/server/utils/env";
import { buildConfirmationEmail } from "~~/server/utils/forms/email-template";
import {
  getTicketById,
  getTicketsByResponseId,
} from "~~/server/utils/tickets/data";
import { buildTicketEmailAssets } from "~~/server/utils/tickets/email-assets";
import {
  resolveAttendeeEmail,
  resolveAttendeeOrg,
  resolveAttendeePhone,
} from "~~/server/utils/tickets/ticket-code";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");
  await ensureExtendedFormTicketSchema();

  const ticketId = getRouterParam(event, "ticketId") ?? "";

  if (!(await isEmailConfigured())) {
    return { ok: false, message: "Pengiriman email belum dikonfigurasi pada server." };
  }

  const ticket = await getTicketById(ticketId);
  if (!ticket) {
    return { ok: false, message: "Tiket tidak ditemukan." };
  }

  const [eventRow, formRow, respRow, fileRows, siblingTickets] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [ticket.event_id]),
    queryOne<EventFormRow>("SELECT * FROM event_forms WHERE event_id = ?", [ticket.event_id]),
    queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [ticket.response_id]),
    query<FormResponseFileRow>("SELECT * FROM form_response_files WHERE response_id = ?", [
      ticket.response_id,
    ]),
    getTicketsByResponseId(ticket.response_id),
  ]);
  if (!eventRow) return { ok: false, message: "Data kegiatan tidak ditemukan." };

  const definition: FormDefinition =
    (formRow ? readDefinition(formRow.definition) : null) ?? { schemaVersion: 1, sections: [] };
  let answers: StoredAnswers = {};
  if (respRow?.answers) {
    try {
      answers = JSON.parse(respRow.answers) as StoredAnswers;
    } catch {
      answers = {};
    }
  }

  const recipientEmail =
    ticket.attendee_email ?? respRow?.respondent_email ?? resolveAttendeeEmail(answers, definition);
  if (!recipientEmail) {
    return { ok: false, message: "Tiket tidak memiliki alamat email yang tersimpan." };
  }

  const filesMap = new Map(fileRows.map((f) => [f.id, { id: f.id, name: f.original_name }]));
  const fallbackPhone = resolveAttendeePhone(answers, definition);
  const eventDate =
    formatRentangKegiatan(eventRow.start_at, eventRow.end_at) ?? formatTanggal(eventRow.start_at);
  const ticketsToSend = siblingTickets.length > 0 ? siblingTickets : [ticket];

  try {
    const settings = await getSiteSettings();
    const siteUrl = getSiteUrl();

    const { ticketEmailData, attachments } = await buildTicketEmailAssets({
      siteUrl,
      responseId: ticket.response_id,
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
      await execute(
        "UPDATE form_responses SET email_status = 'sent', email_sent_at = ? WHERE id = ?",
        [nowDb(), ticket.response_id],
      ).catch(() => undefined);
      return { ok: true, message: `E-Tiket berhasil dikirim ulang ke ${recipientEmail}.` };
    }
    return { ok: false, message: "Gagal mengirim email tiket. Coba lagi beberapa saat lagi." };
  } catch (err) {
    console.error("Gagal mengirim ulang tiket email:", err);
    return {
      ok: false,
      message: "Gagal memproses pengiriman email tiket. Silakan coba lagi beberapa saat lagi.",
    };
  }
});
