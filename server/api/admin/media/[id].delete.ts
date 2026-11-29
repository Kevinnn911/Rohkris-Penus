// File: server/api/admin/media/[id].delete.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { execute, queryOne } from "~~/server/utils/db";
import { hapusBerkasJikaTakTerpakai } from "~~/server/utils/uploads";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";

  let berkasLama: string | null = null;
  try {
    berkasLama =
      (await queryOne<{ url: string | null }>("SELECT media_url AS url FROM media_items WHERE id = ?", [id]))?.url ??
      null;
    await execute("DELETE FROM media_items WHERE id = ?", [id]);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  await hapusBerkasJikaTakTerpakai(berkasLama);
  return sukses("Dokumentasi berhasil dihapus.");
});
