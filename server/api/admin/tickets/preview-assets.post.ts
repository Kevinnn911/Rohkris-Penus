// File: server/api/admin/tickets/preview-assets.post.ts

import { createError, defineEventHandler } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";
import { generateQrDataUrl } from "~~/server/utils/tickets/qr";
import { buildPublicTicketPngUrl } from "~~/server/utils/tickets/ticket-code";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const ticketCode = readBodyString(raw, "ticketCode").trim();
  const ticketDesignRaw = readBodyString(raw, "ticketDesign").trim();
  const ticketDesign = ticketDesignRaw || null;

  if (!ticketCode) {
    throw createError({ statusCode: 400, statusMessage: "Kode tiket wajib diisi" });
  }

  const qrDataUrl = await generateQrDataUrl(ticketCode);
  return {
    qrDataUrl,
    ticketImageUrl: buildPublicTicketPngUrl("", ticketCode, { design: ticketDesign }),
    ticketDownloadUrl: buildPublicTicketPngUrl("", ticketCode, {
      download: true,
      design: ticketDesign,
    }),
  };
});
