// File: server/api/admin/events/[id]/responses.delete.ts

import { defineEventHandler, getRouterParam } from "h3";

import type { EventFormRow } from "#shared/types/db";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { transaction } from "~~/server/utils/db";
import { hapusFolderFormulir } from "~~/server/utils/forms/storage";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");

  const eventId = getRouterParam(event, "id") ?? "";

  let formId: string | null = null;
  try {
    formId = await transaction(async (tx) => {
      const [form] = await tx.query<Pick<EventFormRow, "id">>(
        "SELECT id FROM event_forms WHERE event_id = ? FOR UPDATE",
        [eventId],
      );
      if (!form) return null;
      await tx.execute("DELETE FROM form_responses WHERE form_id = ?", [form.id]);
      await tx.execute("UPDATE event_forms SET response_count = 0 WHERE id = ?", [form.id]);
      return form.id;
    });
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  if (!formId) return gagal("Formulir tidak ditemukan.");

  await hapusFolderFormulir(formId);
  return sukses("Semua respons dihapus.");
});
