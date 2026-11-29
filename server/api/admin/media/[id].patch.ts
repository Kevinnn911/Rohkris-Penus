// File: server/api/admin/media/[id].patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { fromDatetimeLocalValue } from "#shared/utils/date";
import { mediaFormSchema } from "#shared/utils/validation";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors, parseMediaBody } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { buildUpdate, execute, queryOne } from "~~/server/utils/db";
import { parseJsonOrFormBody } from "~~/server/utils/http";
import { hapusBerkasJikaTakTerpakai } from "~~/server/utils/uploads";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const hasil = mediaFormSchema.safeParse(parseMediaBody(raw));
  if (!hasil.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(hasil.error));
  }

  const existing = await queryOne<{ id: string; media_url: string | null }>(
    "SELECT id, media_url FROM media_items WHERE id = ?",
    [id],
  ).catch(() => null);

  if (!existing) {
    return gagal("Dokumentasi tidak ditemukan.");
  }

  const berkasLama = existing.media_url ?? null;

  try {
    const { sql, params } = buildUpdate(
      "media_items",
      { ...hasil.data, taken_at: fromDatetimeLocalValue(hasil.data.taken_at) },
      id,
    );
    await execute(sql, params);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  await hapusBerkasJikaTakTerpakai(berkasLama);
  return sukses("Perubahan dokumentasi berhasil disimpan.");
});
