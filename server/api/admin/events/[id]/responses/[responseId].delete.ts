// File: server/api/admin/events/[id]/responses/[responseId].delete.ts

import { defineEventHandler, getRouterParam } from "h3";

import type { EventFormRow, FormResponseFileRow } from "#shared/types/db";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { transaction } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { hapusBerkasFormulir, hapusFolderFormulir } from "~~/server/utils/forms/storage";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");

  const eventId = getRouterParam(event, "id") ?? "";
  const responseId = getRouterParam(event, "responseId") ?? "";

  try {
    await ensureExtendedFormTicketSchema();

    const hasil = await transaction(async (tx) => {
      const [form] = await tx.query<Pick<EventFormRow, "id">>(
        "SELECT id FROM event_forms WHERE event_id = ? FOR UPDATE",
        [eventId],
      );
      if (!form) return null;

      const files = await tx.query<Pick<FormResponseFileRow, "storage_key">>(
        `SELECT f.storage_key FROM form_response_files f
           JOIN form_responses r ON r.id = f.response_id
          WHERE r.id = ? AND r.form_id = ?`,
        [responseId, form.id],
      );

      const n = await tx.execute("DELETE FROM form_responses WHERE id = ? AND form_id = ?", [
        responseId,
        form.id,
      ]);
      if (n === 0) return null;

      await tx.execute(
        "UPDATE event_forms SET response_count = (SELECT COALESCE(SUM(participant_count), 0) FROM form_responses WHERE form_id = ?) WHERE id = ?",
        [form.id, form.id],
      );

      return { formId: form.id, keys: files.map((f) => f.storage_key) };
    });

    if (!hasil) return gagal("Respons tidak ditemukan.");

    await hapusBerkasFormulir(hasil.keys);
    await hapusFolderFormulir(hasil.formId, responseId);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Respons dihapus.");
});
