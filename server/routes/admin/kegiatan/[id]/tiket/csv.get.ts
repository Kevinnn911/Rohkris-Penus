// File: server/routes/admin/kegiatan/[id]/tiket/csv.get.ts

import {
  defineEventHandler,
  getQuery,
  getRouterParam,
  setResponseHeader,
  setResponseHeaders,
  setResponseStatus,
  type H3Event,
} from "h3";

import { getAdminContext, hasRole } from "~~/server/utils/auth/guard";
import { getEventById } from "~~/server/utils/data/admin";
import { getFormByEventId } from "~~/server/utils/data/forms";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { buildTicketsCsv, ticketsCsvFileName } from "~~/server/utils/tickets/csv";
import { getEventTickets } from "~~/server/utils/tickets/data";

/**
 * Unduh rekap presensi & penukaran kupon E-Tiket sebagai CSV.
 * Memeriksa sesi dan peran (super_admin / admin) secara eksplisit; tanpa izin hasilnya 404.
 */

function sendNotFound(event: H3Event): string {
  setResponseStatus(event, 404);
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
  return "Tidak ditemukan";
}

export default defineEventHandler(async (event) => {
  const ctx = await getAdminContext(event);
  if (!ctx || !hasRole(ctx, "super_admin", "admin")) return sendNotFound(event);

  await ensureExtendedFormTicketSchema();

  const id = getRouterParam(event, "id") ?? "";
  const [eventRow, form] = await Promise.all([getEventById(id), getFormByEventId(id)]);
  if (!eventRow || !form) return sendNotFound(event);

  const tickets = await getEventTickets(id);
  const queryParams = getQuery(event);
  const pemisah = queryParams.pemisah === "titikkoma" ? ";" : ",";
  const csv = buildTicketsCsv(tickets, { delimiter: pemisah });
  const nama = ticketsCsvFileName(eventRow.slug, new Date());

  setResponseStatus(event, 200);
  setResponseHeaders(event, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${nama}"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  });

  return csv;
});
