// File: server/api/admin/announcements/[id].delete.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { execute } from "~~/server/utils/db";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  try {
    await execute("DELETE FROM announcements WHERE id = ?", [id]);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Pengumuman berhasil dihapus.");
});
