// File: server/api/public/tickets/[code].get.ts

import {
  createError,
  defineEventHandler,
  getQuery,
  getRouterParam,
  setResponseHeaders,
} from "h3";

import type { EventRow, FormResponseRow } from "#shared/types/db";
import type { FormDefinition, StoredAnswers } from "#shared/types/forms";
import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import { getFormByEventId, readDefinition } from "~~/server/utils/data/forms";
import { queryOne } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { getTicketSigningSecret, isDatabaseConfigured } from "~~/server/utils/env";
import { getTicketByCode, getTicketsByResponseId } from "~~/server/utils/tickets/data";
import { generateQrDataUrl } from "~~/server/utils/tickets/qr";
import {
  buildPublicTicketPngUrl,
  resolveAttendeeOrg,
  resolveAttendeePhone,
  verifyResponseGroupSignature,
  verifyTicketSignature,
} from "~~/server/utils/tickets/ticket-code";

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
  });

  const rawCode = getRouterParam(event, "code") ?? "";
  let code = rawCode;
  try {
    code = rawCode ? decodeURIComponent(rawCode) : "";
  } catch {
    throw createError({ statusCode: 404, statusMessage: "Tiket tidak ditemukan" });
  }

  const queryParams = getQuery(event);
  const sig = typeof queryParams.sig === "string" ? queryParams.sig : "";

  if (!getTicketSigningSecret() || !verifyTicketSignature(code, sig) || !isDatabaseConfigured()) {
    throw createError({ statusCode: 404, statusMessage: "Tiket tidak ditemukan" });
  }

  await ensureExtendedFormTicketSchema();

  const primaryTicket = await getTicketByCode(code);
  if (!primaryTicket) {
    throw createError({ statusCode: 404, statusMessage: "Tiket tidak ditemukan" });
  }

  const [eventRow, formRow, respRow] = await Promise.all([
    queryOne<EventRow>("SELECT * FROM events WHERE id = ?", [primaryTicket.event_id]),
    getFormByEventId(primaryTicket.event_id),
    queryOne<FormResponseRow>("SELECT * FROM form_responses WHERE id = ?", [
      primaryTicket.response_id,
    ]),
  ]);

  if (!eventRow) {
    throw createError({ statusCode: 404, statusMessage: "Kegiatan tidak ditemukan" });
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
  const eventDate =
    formatRentangKegiatan(eventRow.start_at, eventRow.end_at) ?? formatTanggal(eventRow.start_at);

  const showAllGroup =
    queryParams.all === "1" &&
    typeof queryParams.rsig === "string" &&
    verifyResponseGroupSignature(primaryTicket.response_id, queryParams.rsig);

  const rawList = showAllGroup
    ? await getTicketsByResponseId(primaryTicket.response_id)
    : [primaryTicket];
  const tickets = rawList.length > 0 ? rawList : [primaryTicket];

  const qrUrls = await Promise.all(tickets.map((t) => generateQrDataUrl(t.ticket_code)));

  return {
    event: {
      id: eventRow.id,
      title: eventRow.title,
      slug: eventRow.slug,
      summary: eventRow.summary,
      startAt: eventRow.start_at,
      endAt: eventRow.end_at,
      eventDate,
      location: eventRow.location,
      contactInfo: eventRow.contact_info,
      bannerUrl: eventRow.cover_image_url,
      ticketDesign: eventRow.ticket_design ?? "classic",
      status: eventRow.status,
    },
    tickets: tickets.map((t, index) => ({
      id: t.id,
      ticketCode: t.ticket_code,
      ticketDesign: eventRow.ticket_design ?? "classic",
      attendeeName: t.attendee_name,
      attendeeEmail: t.attendee_email,
      attendeePhone: t.representative_phone ?? fallbackPhone,
      attendeeOrg: resolveAttendeeOrg(answers, definition, t.attendee_name),
      representativeName: t.representative_name ?? null,
      representativePhone: t.representative_phone ?? null,
      participantCount: Math.max(1, Number(t.participant_count ?? 1)),
      participants: (t.participants ?? []).map((p) => ({
        name: p.participant_name,
        note: p.participant_note,
        checkinStatus: p.checkin_status,
      })),
      benefits: t.benefits.map((b) => ({
        key: b.benefit_key,
        name: b.benefit_name,
        totalQty: Math.max(1, Number(b.total_qty ?? 1)),
        claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
        status: b.status,
      })),
      checkinStatus: t.checkin_status,
      qrDataUrl: qrUrls[index] ?? "",
      ticketImageUrl: buildPublicTicketPngUrl("", t.ticket_code, { design: eventRow.ticket_design }),
      ticketDownloadUrl: buildPublicTicketPngUrl("", t.ticket_code, {
        download: true,
        design: eventRow.ticket_design,
      }),
    })),
  };
});
