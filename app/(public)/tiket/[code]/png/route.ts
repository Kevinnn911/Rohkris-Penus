// File: app/(public)/tiket/[code]/png/route.ts

import { NextResponse, type NextRequest } from "next/server";

import { getFormByEventId, readDefinition } from "@/lib/data/forms";
import { queryOne } from "@/lib/db";
import { ensureExtendedFormTicketSchema } from "@/lib/db/ensure-collective-schema";
import type { EventRow, FormResponseRow } from "@/lib/db/types";
import { formatRentangKegiatan, formatTanggal } from "@/lib/format/date";
import type { FormDefinition, StoredAnswers } from "@/lib/forms/types";
import {
  getTicketByCode,
  resolveAttendeeOrg,
  resolveAttendeePhone,
} from "@/lib/tickets/data";
import { renderTicketPng } from "@/lib/tickets/render-ticket-png";
import { verifyTicketSignature } from "@/lib/tickets/ticket-code";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
): Promise<NextResponse> {
  const { code } = await params;
  const sig = request.nextUrl.searchParams.get("sig") ?? "";
  const download = request.nextUrl.searchParams.get("download") === "1";

  if (!verifyTicketSignature(code, sig)) {
    return new NextResponse("Tidak ditemukan.", { status: 404 });
  }

  await ensureExtendedFormTicketSchema();

  const ticket = await getTicketByCode(code);
  if (!ticket) {
    return new NextResponse("Tidak ditemukan.", { status: 404 });
  }

  const [event, formRow, respRow] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [ticket.event_id]),
    getFormByEventId(ticket.event_id),
    queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [ticket.response_id]),
  ]);

  if (!event) {
    return new NextResponse("Tidak ditemukan.", { status: 404 });
  }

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

  const fallbackPhone = resolveAttendeePhone(answers, definition);
  const attendeeOrg = resolveAttendeeOrg(answers, definition, ticket.attendee_name);
  const eventDate =
    formatRentangKegiatan(event.start_at, event.end_at) ?? formatTanggal(event.start_at);

  const mappedParticipants = (ticket.participants ?? []).map((p) => ({
    name: p.participant_name,
    note: p.participant_note,
    checkinStatus: p.checkin_status,
  }));

  const mappedBenefits = ticket.benefits.map((b) => ({
    key: b.benefit_key,
    name: b.benefit_name,
    totalQty: Math.max(1, Number(b.total_qty ?? 1)),
    claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
    status: b.status,
  }));

  const pngBuffer = await renderTicketPng({
    ticketCode: ticket.ticket_code,
    ticketDesign: event.ticket_design,
    attendeeName: ticket.attendee_name,
    attendeeEmail: ticket.attendee_email,
    attendeePhone: ticket.representative_phone ?? fallbackPhone,
    attendeeOrg,
    representativeName: ticket.representative_name,
    representativePhone: ticket.representative_phone,
    participantCount: Math.max(1, Number(ticket.participant_count ?? 1)),
    participants: mappedParticipants,
    eventTitle: event.title,
    eventDate,
    startAt: event.start_at,
    endAt: event.end_at,
    eventLocation: event.location,
    contactInfo: event.contact_info,
    bannerUrl: event.cover_image_url,
    benefits: mappedBenefits,
    checkinStatus: ticket.checkin_status,
  });

  const safeCode = ticket.ticket_code.replace(/[^A-Z0-9-]/gi, "") || "TIKET";
  const disposition = download ? "attachment" : "inline";

  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `${disposition}; filename="E-Tiket-${safeCode}.png"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

