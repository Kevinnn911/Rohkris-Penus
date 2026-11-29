// File: server/api/admin/tickets/qr.post.ts

import { createError, defineEventHandler } from "h3";

import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";
import { generateQrDataUrl } from "~~/server/utils/tickets/qr";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const ticketCode = readBodyString(raw, "ticketCode").trim();
  if (!ticketCode) {
    throw createError({ statusCode: 400, statusMessage: "Kode tiket wajib diisi" });
  }

  return {
    qrDataUrl: await generateQrDataUrl(ticketCode),
  };
});
