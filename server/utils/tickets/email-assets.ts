// File: server/utils/tickets/email-assets.ts

import type { EventRow } from "#shared/types/db";
import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import type {
  TicketEmailBenefit,
  TicketEmailCard,
  TicketEmailData,
  TicketEmailParticipant,
} from "~~/server/utils/forms/email-template";
import { getOrRenderTicketPng } from "~~/server/utils/tickets/png-cache";
import { buildPublicTicketPngUrl, buildPublicTicketUrl } from "~~/server/utils/tickets/ticket-code";

const MAX_INLINE_TICKET_ATTACHMENTS = 5;

export type EmailCidAttachment = {
  filename: string;
  content: Buffer;
  cid: string;
  contentType: string;
};

export type TicketEmailRenderItem = {
  ticketCode: string;
  attendeeName: string;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: TicketEmailParticipant[];
  benefits: TicketEmailBenefit[];
  checkinStatus?: "unattended" | "attended";
};

/**
 * Merender gambar PNG beresolusi penuh (1800px) yang 100% identik dengan kartu E-Tiket asli
 * untuk setiap tiket pada kiriman pendaftaran, lalu menyiapkannya sebagai lampiran inline CID
 * sekaligus berkas PNG beserta tautan publik bertanda tangan HMAC.
 */
export async function buildTicketEmailAssets(params: {
  siteUrl: string;
  responseId: string;
  event: Pick<
    EventRow,
    "title" | "start_at" | "end_at" | "location" | "cover_image_url" | "ticket_design"
  > & {
    contact_info?: string | null;
  };
  eventDate?: string | null;
  tickets: TicketEmailRenderItem[];
}): Promise<{
  ticketEmailData: TicketEmailData;
  attachments: EmailCidAttachment[];
}> {
  const { siteUrl, responseId, event, tickets } = params;
  if (tickets.length === 0) {
    throw new Error("Daftar tiket untuk email tidak boleh kosong.");
  }

  const resolvedEventDate =
    params.eventDate ??
    formatRentangKegiatan(event.start_at, event.end_at) ??
    formatTanggal(event.start_at);

  const attachments: EmailCidAttachment[] = [];
  const cards: TicketEmailCard[] = [];

  const inlineCount = Math.min(tickets.length, MAX_INLINE_TICKET_ATTACHMENTS);
  for (let i = 0; i < inlineCount; i += 1) {
    const item = tickets[i]!;
    const cid = `e-tiket-card-${i + 1}`;
    const safeCode = item.ticketCode.replace(/[^A-Z0-9-]/gi, "") || `TIKET-${i + 1}`;

    const pngBuffer = await getOrRenderTicketPng({
      ticketCode: item.ticketCode,
      ticketDesign: event.ticket_design,
      attendeeName: item.attendeeName,
      attendeeEmail: item.attendeeEmail,
      attendeePhone: item.attendeePhone,
      attendeeOrg: item.attendeeOrg,
      representativeName: item.representativeName,
      representativePhone: item.representativePhone,
      participantCount: item.participantCount,
      participants: item.participants,
      eventTitle: event.title,
      eventDate: resolvedEventDate,
      startAt: event.start_at,
      endAt: event.end_at,
      eventLocation: event.location,
      contactInfo: event.contact_info,
      bannerUrl: event.cover_image_url,
      benefits: item.benefits,
      checkinStatus: item.checkinStatus ?? "unattended",
    });

    attachments.push({
      filename: `E-Tiket-${safeCode}.png`,
      content: pngBuffer,
      cid,
      contentType: "image/png",
    });

    cards.push({
      cid,
      ticketCode: item.ticketCode,
      attendeeName: item.attendeeName,
      imageDownloadUrl: buildPublicTicketPngUrl(siteUrl, item.ticketCode, {
        download: true,
        design: event.ticket_design,
      }),
      pageUrl: buildPublicTicketUrl(siteUrl, item.ticketCode),
    });
  }

  const primary = tickets[0]!;
  const hasMultipleGroupTickets = tickets.length > 1;
  const downloadUrl = buildPublicTicketUrl(siteUrl, primary.ticketCode, {
    responseId,
    includeGroupAll: hasMultipleGroupTickets,
  });

  const groupTickets = hasMultipleGroupTickets
    ? tickets.map((gt) => ({
        ticketCode: gt.ticketCode,
        attendeeName: gt.attendeeName,
        downloadUrl: buildPublicTicketUrl(siteUrl, gt.ticketCode),
      }))
    : undefined;

  return {
    attachments,
    ticketEmailData: {
      ticketCode: primary.ticketCode,
      attendeeName: primary.attendeeName,
      attendeePhone: primary.attendeePhone,
      attendeeOrg: primary.attendeeOrg,
      representativeName: primary.representativeName,
      representativePhone: primary.representativePhone,
      participantCount: primary.participantCount,
      participants: primary.participants,
      benefits: primary.benefits,
      downloadUrl,
      cards,
      groupTickets,
    },
  };
}
