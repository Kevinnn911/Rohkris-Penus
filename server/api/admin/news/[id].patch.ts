// File: server/api/admin/news/[id].patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { newsFormSchema } from "#shared/utils/validation";
import { gagal, jejakPerubahan, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import {
  flattenZodFieldErrors,
  parseNewsBody,
  resolvePublishedAt,
} from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { buildUpdate, execute, nowDb, queryOne } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { parseJsonOrFormBody } from "~~/server/utils/http";
import { hapusBerkasJikaTakTerpakai } from "~~/server/utils/uploads";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const hasil = newsFormSchema.safeParse(parseNewsBody(raw));
  if (!hasil.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(hasil.error));
  }

  const existing = await queryOne<{ id: string; cover_image_url: string | null }>(
    "SELECT id, cover_image_url FROM news_posts WHERE id = ?",
    [id],
  ).catch(() => null);

  if (!existing) {
    return gagal("Berita tidak ditemukan.");
  }

  const berkasLama = existing.cover_image_url ?? null;

  try {
    await ensureExtendedFormTicketSchema();
    const publishedAt = await resolvePublishedAt("news_posts", id, hasil.data.status, nowDb());
    const { sql, params } = buildUpdate(
      "news_posts",
      { ...hasil.data, ...jejakPerubahan(auth, false), published_at: publishedAt },
      id,
    );
    await execute(sql, params);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  await hapusBerkasJikaTakTerpakai(berkasLama);
  return sukses("Perubahan berita berhasil disimpan.");
});
