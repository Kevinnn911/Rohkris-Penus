// File: server/api/admin/announcements/[id].patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { fromDatetimeLocalValue } from "#shared/utils/date";
import { announcementFormSchema } from "#shared/utils/validation";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import {
  flattenZodFieldErrors,
  parseAnnouncementBody,
} from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { buildUpdate, execute, queryOne } from "~~/server/utils/db";
import { parseJsonOrFormBody } from "~~/server/utils/http";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const hasil = announcementFormSchema.safeParse(parseAnnouncementBody(raw));
  if (!hasil.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(hasil.error));
  }

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM announcements WHERE id = ?",
    [id],
  ).catch(() => null);
  if (!existing) {
    return gagal("Pengumuman tidak ditemukan.");
  }

  try {
    const { sql, params } = buildUpdate(
      "announcements",
      {
        ...hasil.data,
        starts_at: fromDatetimeLocalValue(hasil.data.starts_at),
        ends_at: fromDatetimeLocalValue(hasil.data.ends_at),
      },
      id,
    );
    await execute(sql, params);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Perubahan pengumuman berhasil disimpan.");
});
