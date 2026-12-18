// File: server/api/admin/news/index.post.ts

import { defineEventHandler } from "h3";

import { newsFormSchema } from "#shared/utils/validation";
import { gagal, jejakPerubahan, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors, parseNewsBody } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { buildInsert, execute, newId, nowDb } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { parseJsonOrFormBody } from "~~/server/utils/http";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const hasil = newsFormSchema.safeParse(parseNewsBody(raw));
  if (!hasil.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(hasil.error));
  }

  const id = newId();
  try {
    await ensureExtendedFormTicketSchema();
    const { sql, params } = buildInsert("news_posts", {
      id,
      ...hasil.data,
      ...jejakPerubahan(auth, true),
      published_at: hasil.data.status === "published" ? nowDb() : null,
    });
    await execute(sql, params);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Berita berhasil disimpan.", id);
});
