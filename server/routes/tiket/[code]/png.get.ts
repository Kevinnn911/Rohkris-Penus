// File: server/routes/tiket/[code]/png.get.ts

import {
  defineEventHandler,
  getQuery,
  getRouterParam,
  setResponseHeader,
  setResponseHeaders,
  setResponseStatus,
  type H3Event,
} from "h3";

import type { EventRow, FormResponseRow } from "#shared/types/db";
import type { FormDefinition, StoredAnswers } from "#shared/types/forms";
import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import { getFormByEventId, readDefinition } from "~~/server/utils/data/forms";
import { queryOne } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { getTicketSigningSecret, isDatabaseConfigured } from "~~/server/utils/env";
import { getFormClientIp } from "~~/server/utils/forms/rate-limit";
import { getTicketByCode } from "~~/server/utils/tickets/data";
import { getOrRenderTicketPng, isTicketPngRateLimited } from "~~/server/utils/tickets/png-cache";
import {
  resolveAttendeeOrg,
  resolveAttendeePhone,
  verifyTicketSignature,
} from "~~/server/utils/tickets/ticket-code";

function sendNotFound(event: H3Event): string {
  setResponseStatus(event, 404);
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
  return "Tidak ditemukan.";
}

export default defineEventHandler(async (event) => {
  const rawCode = getRouterParam(event, "code") ?? "";
  let code = rawCode;
  try {
    code = rawCode ? decodeURIComponent(rawCode) : "";
  } catch {
    return sendNotFound(event);
  }

  const queryParams = getQuery(event);
  const sig = typeof queryParams.sig === "string" ? queryParams.sig : "";
  const download = queryParams.download === "1";

  if (!getTicketSigningSecret() || !verifyTicketSignature(code, sig) || !isDatabaseConfigured()) {
    return sendNotFound(event);
  }

  const clientIp = getFormClientIp(event);
  if (isTicketPngRateLimited(clientIp)) {
    setResponseStatus(event, 429);
    setResponseHeaders(event, {
      "Content-Type": "text/plain; charset=utf-8",
      "Retry-After": "60",
      "Cache-Control": "private, no-store, max-age=0",
    });
    return "Terlalu banyak permintaan gambar tiket. Coba lagi sebentar lagi.";
  }

  await ensureExtendedFormTicketSchema();

  const ticket = await getTicketByCode(code);
  if (!ticket) {
    return sendNotFound(event);
  }

  const [eventRow, formRow, respRow] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [ticket.event_id]),
    getFormByEventId(ticket.event_id),
    queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [ticket.response_id]),
  ]);

  if (!eventRow) {
    return sendNotFound(event);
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
    formatRentangKegiatan(eventRow.start_at, eventRow.end_at) ?? formatTanggal(eventRow.start_at);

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

  const pngBuffer = await getOrRenderTicketPng(
    {
      ticketCode: ticket.ticket_code,
      ticketDesign: eventRow.ticket_design,
      attendeeName: ticket.attendee_name,
      attendeeEmail: ticket.attendee_email,
      attendeePhone: ticket.representative_phone ?? fallbackPhone,
      attendeeOrg,
      representativeName: ticket.representative_name,
      representativePhone: ticket.representative_phone,
      participantCount: Math.max(1, Number(ticket.participant_count ?? 1)),
      participants: mappedParticipants,
      eventTitle: eventRow.title,
      eventDate,
      startAt: eventRow.start_at,
      endAt: eventRow.end_at,
      eventLocation: eventRow.location,
      contactInfo: eventRow.contact_info,
      bannerUrl: eventRow.cover_image_url,
      benefits: mappedBenefits,
      checkinStatus: ticket.checkin_status,
    },
    `${ticket.updated_at ?? ""}|${eventRow.updated_at ?? ""}`,
  );

  const safeCode = ticket.ticket_code.replace(/[^A-Z0-9-]/gi, "") || "TIKET";
  const disposition = download ? "attachment" : "inline";

  setResponseStatus(event, 200);
  setResponseHeaders(event, {
    "Content-Type": "image/png",
    "Content-Length": String(pngBuffer.length),
    "Content-Disposition": `${disposition}; filename="E-Tiket-${safeCode}.png"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
  });

  return new Uint8Array(pngBuffer);
});
