// File: server/api/admin/events/[id]/ticket-design.patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { getTicketDesignMeta, isValidTicketDesignId } from "#shared/utils/tickets/designs";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { execute, queryOne } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const eventId = getRouterParam(event, "id") ?? "";
  if (!eventId.trim()) {
    return gagal("Pilih kegiatan terlebih dahulu.");
  }

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const ticketDesign =
    readBodyString(raw, "ticketDesign") || readBodyString(raw, "ticket_design");

  if (!isValidTicketDesignId(ticketDesign)) {
    return gagal("Pilihan desain tiket tidak dikenali.");
  }

  try {
    await ensureExtendedFormTicketSchema();
    const eventRow = await queryOne<{ id: string; title: string }>(
      "SELECT id, title FROM events WHERE id = ? LIMIT 1",
      [eventId],
    );
    if (!eventRow) {
      return gagal("Kegiatan tidak ditemukan.");
    }

    await execute("UPDATE events SET ticket_design = ?, updated_by = ? WHERE id = ?", [
      ticketDesign,
      auth.admin.id,
      eventId,
    ]);

    const designMeta = getTicketDesignMeta(ticketDesign);
    return sukses(
      `Desain "${designMeta.name}" berhasil diterapkan ke kegiatan "${eventRow.title}".`,
    );
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }
});
