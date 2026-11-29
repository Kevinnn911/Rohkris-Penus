// File: app/(admin-protected)/admin/desain-tiket/preview/route.ts

import { NextResponse, type NextRequest } from "next/server";

import { requireAdmin } from "@/lib/auth/guard";
import { getTicketDesignMeta, normalizeTicketDesign } from "@/lib/tickets/designs";
import { renderTicketPng } from "@/lib/tickets/render-ticket-png";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  await requireAdmin();

  const rawDesign = request.nextUrl.searchParams.get("design");
  const mode = request.nextUrl.searchParams.get("mode") === "group" ? "group" : "single";
  const download = request.nextUrl.searchParams.get("download") === "1";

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

  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `${disposition}; filename="${filename}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

