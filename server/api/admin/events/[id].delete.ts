// File: server/api/admin/events/[id].delete.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { execute, queryOne } from "~~/server/utils/db";
import { hapusFolderFormulir } from "~~/server/utils/forms/storage";
import { hapusBerkasJikaTakTerpakai } from "~~/server/utils/uploads";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");

  const id = getRouterParam(event, "id") ?? "";

  let berkasLama: string | null = null;
  let formId: string | null = null;
  try {
    berkasLama =
      (await queryOne<{ url: string | null }>("SELECT cover_image_url AS url FROM events WHERE id = ?", [id]))?.url ??
      null;
    formId =
      (await queryOne<{ id: string }>("SELECT id FROM event_forms WHERE event_id = ?", [id]).catch(() => null))?.id ??
      null;
    const affected = await execute("DELETE FROM events WHERE id = ?", [id]);
    if (affected === 0) {
      return gagal("Kegiatan tidak ditemukan atau sudah dihapus.");
    }
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  await hapusBerkasJikaTakTerpakai(berkasLama);
  if (formId) await hapusFolderFormulir(formId);

  return sukses("Kegiatan berhasil dihapus.");
});
