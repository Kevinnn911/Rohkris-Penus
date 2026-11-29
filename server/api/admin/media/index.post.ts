// File: server/api/admin/media/index.post.ts

import { defineEventHandler } from "h3";

import { fromDatetimeLocalValue } from "#shared/utils/date";
import { mediaFormSchema } from "#shared/utils/validation";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors, parseMediaBody } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { buildInsert, execute, newId } from "~~/server/utils/db";
import { parseJsonOrFormBody } from "~~/server/utils/http";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const hasil = mediaFormSchema.safeParse(parseMediaBody(raw));
  if (!hasil.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(hasil.error));
  }

  const id = newId();
  try {
    const { sql, params } = buildInsert("media_items", {
      id,
      ...hasil.data,
      taken_at: fromDatetimeLocalValue(hasil.data.taken_at),
      created_by: auth.admin.id,
    });
    await execute(sql, params);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Dokumentasi berhasil ditambahkan.", id);
});
