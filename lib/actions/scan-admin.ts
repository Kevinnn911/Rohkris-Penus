// File: lib/actions/scan-admin.ts

"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/guard";
import { readDefinition } from "@/lib/data/forms";
import { getSiteSettings } from "@/lib/data/public";
import { execute, nowDb, query, queryOne } from "@/lib/db";
import { ensureExtendedFormTicketSchema } from "@/lib/db/ensure-collective-schema";
import type {
  EventFormRow,
  EventRow,
  FormResponseFileRow,
  FormResponseRow,
} from "@/lib/db/types";
import { isEmailConfigured, sendEmail } from "@/lib/email/mailer";
import { getSiteUrl } from "@/lib/env";
import { formatRentangKegiatan, formatTanggal } from "@/lib/format/date";
import { buildConfirmationEmail } from "@/lib/forms/email-template";
import type { FormDefinition, StoredAnswers } from "@/lib/forms/types";
import { resolveWhatsappInvite } from "@/lib/forms/whatsapp";
import {
  buildPublicTicketPngUrl,
  claimAll,
  claimBenefit,
  claimCheckin,
  claimParticipantCheckin,
  getTicketByCode,
  getTicketById,
  getTicketsByResponseId,
  resolveAttendeeEmail,
  resolveAttendeeOrg,
  resolveAttendeePhone,
} from "@/lib/tickets/data";
import { buildTicketEmailAssets } from "@/lib/tickets/email-assets";
import { generateQrDataUrl } from "@/lib/tickets/qr";
import {
  parseScannedTicketCode,
  verifyScannedQrSignature,
} from "@/lib/tickets/ticket-code";

export type TicketScanParticipant = {
  id: string;
  sortOrder: number;
  name: string;
  note: string | null;
  checkinStatus: "unattended" | "attended";
  checkinAt: string | null;
};

export type TicketScanBenefit = {
  id: string;
  key: string;
  name: string;
  totalQty: number;
  claimedQty: number;
  status: "unclaimed" | "claimed";
  claimedAt: string | null;
};

export type TicketScanResult =
  | {
      ok: true;
      status: "valid" | "already_checked_in";
      redemptionMode: "flexible" | "all_in_one";
      autoConfirmed?: boolean;
      ticket: {
        id: string;
        ticketCode: string;
        attendeeName: string;
        attendeeEmail: string | null;
        representativeName: string | null;
        representativePhone: string | null;
        participantCount: number;
        participants: TicketScanParticipant[];
        checkinStatus: "unattended" | "attended";
        checkinAt: string | null;
        checkedInByName: string | null;
        eventId: string;
        eventTitle: string;
        eventDate: string | null;
        eventLocation: string | null;
        benefits: TicketScanBenefit[];
      };
    }
  | {
      ok: false;
      message: string;
    };

/**
 * Menghasilkan data URL QR code untuk tiket cadangan (dipanggil dari modal admin).
 */
export async function dapatkanDataUrlQr(ticketCode: string): Promise<string> {
  await requireAdmin();
  return generateQrDataUrl(ticketCode);
}

/**
 * Menghasilkan aset pratinjau lengkap (QR data URL + tautan gambar/unduhan PNG bertanda tangan HMAC)
 * agar modal Admin menampilkan dan mengunduh gambar PNG 100% identik dengan email peserta.
 */
export async function dapatkanAsetPratinjauTiket(
  ticketCode: string,
  ticketDesign?: string | null,
): Promise<{
  qrDataUrl: string;
  ticketImageUrl: string;
  ticketDownloadUrl: string;
}> {
  await requireAdmin();
  const qrDataUrl = await generateQrDataUrl(ticketCode);
  return {
    qrDataUrl,
    ticketImageUrl: buildPublicTicketPngUrl("", ticketCode, { design: ticketDesign }),
    ticketDownloadUrl: buildPublicTicketPngUrl("", ticketCode, {
      download: true,
      design: ticketDesign,
    }),
  };
}

/**
 * Memeriksa kode tiket yang dipindai kamera (QR / Barcode 1D), berkas screenshot, atau input manual.
 */
export async function periksaKodeTiket(
  scannedText: string,
  expectedEventId?: string,
): Promise<TicketScanResult> {
  const auth = await requireAdmin();
  await ensureExtendedFormTicketSchema();

  if (!verifyScannedQrSignature(scannedText)) {
    return {
      ok: false,
      message:
        "Tanda tangan keamanan Kode QR tidak valid (indikasi tiket palsu atau rusak).",
    };
  }

  const code = parseScannedTicketCode(scannedText);
  if (!code) {
    return { ok: false, message: "Kode tidak dikenali sebagai format tiket Rohkris." };
  }

  let ticket = await getTicketByCode(code);
  if (!ticket) {
    return { ok: false, message: `Tiket dengan kode "${code}" tidak ditemukan di database.` };
  }

  const event = await queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [ticket.event_id]);

  if (expectedEventId && ticket.event_id !== expectedEventId) {
    return {
      ok: false,
      message: `Tiket "${ticket.ticket_code}" terdaftar untuk kegiatan lain ("${event?.title ?? "Kegiatan Lain"}"), bukan kegiatan ini.`,
    };
  }

  const formRow = await queryOne<Pick<EventFormRow, "ticket_redemption_mode">>(
    "SELECT ticket_redemption_mode FROM event_forms WHERE event_id = ?",
    [ticket.event_id],
  );
  const redemptionMode = formRow?.ticket_redemption_mode ?? "flexible";

  let status: "valid" | "already_checked_in" =
    ticket.checkin_status === "attended" ? "already_checked_in" : "valid";
  let autoConfirmed = false;

  if (redemptionMode === "all_in_one") {
    const allBenefitsClaimed = ticket.benefits.every((b) => b.status === "claimed");
    const allMembersAttended =
      !ticket.participants ||
      ticket.participants.length === 0 ||
      ticket.participants.every((p) => p.checkin_status === "attended");
    const alreadyFullyUsed =
      ticket.checkin_status === "attended" && allBenefitsClaimed && allMembersAttended;

    if (alreadyFullyUsed) {
      status = "already_checked_in";
    } else {
      await claimAll(ticket.id, auth.admin.id);
      const refreshed = await getTicketById(ticket.id);
      if (refreshed) {
        ticket = refreshed;
      }
      status = "valid";
      autoConfirmed = true;
      revalidatePath(`/admin/kegiatan/${ticket.event_id}/tiket`, "page");
      revalidatePath(`/admin/kegiatan/${ticket.event_id}/scan`, "page");
    }
  }

  const eventDate = event
    ? formatRentangKegiatan(event.start_at, event.end_at) ?? formatTanggal(event.start_at)
    : null;

  return {
    ok: true,
    status,
    redemptionMode,
    autoConfirmed,
    ticket: {
      id: ticket.id,
      ticketCode: ticket.ticket_code,
      attendeeName: ticket.attendee_name,
      attendeeEmail: ticket.attendee_email,
      representativeName: ticket.representative_name ?? null,
      representativePhone: ticket.representative_phone ?? null,
      participantCount: Math.max(
        1,
        Number(ticket.participant_count ?? ticket.participants?.length ?? 1),
      ),
      participants: (ticket.participants ?? []).map((p) => ({
        id: p.id,
        sortOrder: p.sort_order,
        name: p.participant_name,
        note: p.participant_note,
        checkinStatus: p.checkin_status,
        checkinAt: p.checkin_at,
      })),
      checkinStatus: ticket.checkin_status,
      checkinAt: ticket.checkin_at,
      checkedInByName: ticket.checked_in_by_name ?? null,
      eventId: ticket.event_id,
      eventTitle: event?.title ?? "Kegiatan Rohkris",
      eventDate,
      eventLocation: event?.location ?? null,
      benefits: ticket.benefits.map((b) => {
        const totalQty = Math.max(1, Number(b.total_qty ?? 1));
        const claimedQty =
          b.status === "claimed" && !b.claimed_qty
            ? totalQty
            : Math.min(totalQty, Math.max(0, Number(b.claimed_qty ?? 0)));
        return {
          id: b.id,
          key: b.benefit_key,
          name: b.benefit_name,
          totalQty,
          claimedQty,
          status: b.status,
          claimedAt: b.claimed_at,
        };
      }),
    },
  };
}

/**
 * Konfirmasi kehadiran peserta penuh / seluruh anggota rombongan.
 */
export async function konfirmasiKehadiran(ticketId: string): Promise<{ ok: boolean; message: string }> {
  const auth = await requireAdmin();
  const res = await claimCheckin(ticketId, auth.admin.id);
  if (res.ok) {
    revalidatePath(`/admin/kegiatan/[id]/tiket`, "page");
    revalidatePath(`/admin/kegiatan/[id]/scan`, "page");
  }
  return res;
}

/**
 * Konfirmasi kehadiran 1 anggota tertentu pada tiket rombongan.
 */
export async function konfirmasiKehadiranAnggota(
  ticketId: string,
  participantId: string,
): Promise<{ ok: boolean; message: string; allAttended?: boolean }> {
  const auth = await requireAdmin();
  const res = await claimParticipantCheckin(ticketId, participantId, auth.admin.id);
  if (res.ok) {
    revalidatePath(`/admin/kegiatan/[id]/tiket`, "page");
    revalidatePath(`/admin/kegiatan/[id]/scan`, "page");
  }
  return res;
}

/**
 * Konfirmasi penukaran kupon tertentu (mendukung +1 maupun sekaligus untuk tiket rombongan).
 */
export async function konfirmasiKupon(
  ticketId: string,
  benefitKey: string,
  qty: number | "all" = 1,
): Promise<{ ok: boolean; message: string; claimedQty?: number; totalQty?: number }> {
  const auth = await requireAdmin();
  const res = await claimBenefit(ticketId, benefitKey, auth.admin.id, qty);
  if (res.ok) {
    revalidatePath(`/admin/kegiatan/[id]/tiket`, "page");
    revalidatePath(`/admin/kegiatan/[id]/scan`, "page");
  }
  return res;
}

/**
 * Konfirmasi sekaligus: Kehadiran dan semua kupon.
 */
export async function konfirmasiSemua(ticketId: string): Promise<{ ok: boolean; message: string }> {
  const auth = await requireAdmin();
  const res = await claimAll(ticketId, auth.admin.id);
  if (res.ok) {
    revalidatePath(`/admin/kegiatan/[id]/tiket`, "page");
    revalidatePath(`/admin/kegiatan/[id]/scan`, "page");
  }
  return res;
}

/**
 * Mengirim ulang email E-Tiket PNG 100% identik ke email pendaftar dari panel admin.
 */
export async function kirimUlangEmailTiket(ticketId: string): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  await ensureExtendedFormTicketSchema();

  if (!isEmailConfigured()) {
    return { ok: false, message: "Pengiriman email belum dikonfigurasi pada server (cek .env.local)." };
  }

  const ticket = await getTicketById(ticketId);
  if (!ticket) {
    return { ok: false, message: "Tiket tidak ditemukan." };
  }

  const [event, formRow, respRow, fileRows, siblingTickets] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [ticket.event_id]),
    queryOne<EventFormRow>("SELECT * FROM event_forms WHERE event_id = ?", [ticket.event_id]),
    queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [ticket.response_id]),
    query<FormResponseFileRow>("SELECT * FROM form_response_files WHERE response_id = ?", [ticket.response_id]),
    getTicketsByResponseId(ticket.response_id),
  ]);
  if (!event) return { ok: false, message: "Data kegiatan tidak ditemukan." };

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
    formatRentangKegiatan(event.start_at, event.end_at) ?? formatTanggal(event.start_at);
  const ticketsToSend = siblingTickets.length > 0 ? siblingTickets : [ticket];

  try {
    const settings = await getSiteSettings();
    const siteUrl = getSiteUrl();

    const { ticketEmailData, attachments } = await buildTicketEmailAssets({
      siteUrl,
      responseId: ticket.response_id,
      event,
      eventDate,
      tickets: ticketsToSend.map((st) => ({
        ticketCode: st.ticket_code,
        attendeeName: st.attendee_name,
        attendeeEmail: st.attendee_email ?? recipientEmail,
        attendeePhone: st.representative_phone ?? fallbackPhone,
        attendeeOrg: resolveAttendeeOrg(answers, definition, st.attendee_name),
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
      eventTitle: event.title,
      eventDate,
      startAt: event.start_at,
      endAt: event.end_at,
      eventLocation: event.location,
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
      revalidatePath(`/admin/kegiatan/${ticket.event_id}/tiket`);
      revalidatePath(`/admin/kegiatan/${ticket.event_id}/formulir`);
      return { ok: true, message: `E-Tiket berhasil dikirim ulang ke ${recipientEmail}.` };
    }
    return { ok: false, message: "Gagal mengirim email tiket. Coba lagi beberapa saat lagi." };
  } catch (err) {
    console.error("Gagal mengirim ulang tiket email:", err);
    return { ok: false, message: (err as Error).message || "Gagal memproses pengiriman email tiket." };
  }
}
