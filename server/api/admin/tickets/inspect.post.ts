// File: server/api/admin/tickets/inspect.post.ts

import { defineEventHandler } from "h3";

import type { EventFormRow, EventRow } from "#shared/types/db";
import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { queryOne } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";
import { claimAll, getTicketByCode, getTicketById } from "~~/server/utils/tickets/data";
import { parseScannedTicketCode, verifyScannedQrSignature } from "~~/server/utils/tickets/ticket-code";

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

export default defineEventHandler(async (event): Promise<TicketScanResult> => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);
  await ensureExtendedFormTicketSchema();

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const scannedText = readBodyString(raw, "scannedText");
  const expectedEventId = readBodyString(raw, "expectedEventId").trim() || undefined;

  if (!verifyScannedQrSignature(scannedText)) {
    return {
      ok: false,
      message: "Tanda tangan keamanan Kode QR tidak valid (indikasi tiket palsu atau rusak).",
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

  const eventRow = await queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [ticket.event_id]);

  if (expectedEventId && ticket.event_id !== expectedEventId) {
    return {
      ok: false,
      message: `Tiket "${ticket.ticket_code}" terdaftar untuk kegiatan lain ("${eventRow?.title ?? "Kegiatan Lain"}"), bukan kegiatan ini.`,
    };
  }

  if (eventRow?.status === "cancelled") {
    return {
      ok: false,
      message: `Kegiatan "${eventRow.title}" telah dibatalkan oleh panitia sehingga tiket ini tidak berlaku.`,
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
    // Gunakan claimAll atomik (FOR UPDATE) agar 2 pintu yang memindai serentak
    // hanya 1 yang memperoleh autoConfirmed = true dan yang lain menerima already_checked_in.
    const claimRes = await claimAll(ticket.id, auth.admin.id);
    const refreshed = await getTicketById(ticket.id);
    if (refreshed) {
      ticket = refreshed;
    }
    if (claimRes.ok && claimRes.changed) {
      status = "valid";
      autoConfirmed = true;
    } else {
      status = "already_checked_in";
      autoConfirmed = false;
    }
  }

  const eventDate = eventRow
    ? formatRentangKegiatan(eventRow.start_at, eventRow.end_at) ?? formatTanggal(eventRow.start_at)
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
      eventTitle: eventRow?.title ?? "Kegiatan Rohkris",
      eventDate,
      eventLocation: eventRow?.location ?? null,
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
});
