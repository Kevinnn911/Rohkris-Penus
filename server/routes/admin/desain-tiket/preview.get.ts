// File: server/routes/admin/desain-tiket/preview.get.ts

import {
  createError,
  defineEventHandler,
  getQuery,
  setResponseHeaders,
  setResponseStatus,
} from "h3";

import { getTicketDesignMeta, normalizeTicketDesign } from "#shared/utils/tickets/designs";
import { getAdminContext } from "~~/server/utils/auth/guard";
import { renderTicketPng } from "~~/server/utils/tickets/render-ticket-png";

export default defineEventHandler(async (event) => {
  const ctx = await getAdminContext(event);
  if (!ctx) {
    throw createError({
      statusCode: 404,
      statusMessage: "Tidak ditemukan",
    });
  }

  const query = getQuery(event);
  const rawDesign = typeof query.design === "string" ? query.design : null;
  const mode = query.mode === "group" ? "group" : "single";
  const download = query.download === "1";

  const designId = normalizeTicketDesign(rawDesign);
  const meta = getTicketDesignMeta(designId);

  const isGroup = mode === "group";
  const ticketCode =
    designId === "natal"
      ? isGroup
        ? "ROH-NATAL-7X9B2C"
        : "ROH-NATAL-4K8M3P"
      : isGroup
        ? "ROH-EVT-8R3N5Q"
        : "ROH-EVT-2W6J9T";

  const pngBuffer = await renderTicketPng({
    ticketCode,
    ticketDesign: designId,
    attendeeName: meta.sampleAttendeeName,
    attendeeEmail: "yohanes.pratama@pelitanusantara.sch.id",
    attendeePhone: meta.sampleAttendeePhone,
    attendeeOrg: meta.sampleAttendeeOrg,
    representativeName: isGroup ? meta.sampleAttendeeName : null,
    representativePhone: isGroup ? meta.sampleAttendeePhone : null,
    participantCount: isGroup ? 6 : 1,
    participants: isGroup
      ? [
          {
            name: "Yohanes Pratama Putra",
            note: "XII RPL 1",
            checkinStatus: "attended",
          },
          {
            name: "Maria Clarissa Wijaya",
            note: "XII RPL 1",
            checkinStatus: "attended",
          },
          {
            name: "Daniel Kristianto",
            note: "XI TKJ 2",
            checkinStatus: "unattended",
          },
          {
            name: "Gracia Putri Simanjuntak",
            note: "XI DKV 1",
            checkinStatus: "unattended",
          },
          {
            name: "Samuel Natanael",
            note: "X PPLG 1",
            checkinStatus: "unattended",
          },
          {
            name: "Kezia Angelina",
            note: "X PPLG 2",
            checkinStatus: "unattended",
          },
        ]
      : [],
    eventTitle: meta.sampleEventTitle,
    eventDate: meta.sampleEventDate,
    startAt: meta.sampleStartAt,
    endAt: meta.sampleEndAt,
    eventLocation: meta.sampleLocation,
    bannerUrl: null,
    benefits: [
      {
        key: "konsumsi",
        name: "Kupon Konsumsi",
        totalQty: isGroup ? 6 : 1,
        claimedQty: isGroup ? 2 : 0,
        status: "unclaimed",
      },
      {
        key: "souvenir",
        name: "Souvenir Natal",
        totalQty: isGroup ? 6 : 1,
        claimedQty: 0,
        status: "unclaimed",
      },
    ],
    checkinStatus: "unattended",
  });

  const filename = `Sampel-Desain-Tiket-${designId.toUpperCase()}-${isGroup ? "Rombongan" : "Individu"}.png`;
  const disposition = download ? "attachment" : "inline";

  setResponseStatus(event, 200);
  setResponseHeaders(event, {
    "Content-Type": "image/png",
    "Content-Length": String(pngBuffer.length),
    "Content-Disposition": `${disposition}; filename="${filename}"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
  });

  return new Uint8Array(pngBuffer);
});
