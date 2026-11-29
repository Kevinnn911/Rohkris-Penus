// File: server/api/admin/news/[id]/status.patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { resolvePublishedAt } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { execute, nowDb } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const VALID_NEWS_STATUSES = ["draft", "published", "archived"] as const;

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const status = readBodyString(raw, "status");

  if (!VALID_NEWS_STATUSES.includes(status as (typeof VALID_NEWS_STATUSES)[number])) {
    return gagal("Status tidak valid.");
  }

  try {
    const publishedAt = await resolvePublishedAt("news_posts", id, status, nowDb());
    await execute("UPDATE news_posts SET status = ?, updated_by = ?, published_at = ? WHERE id = ?", [
      status,
      auth.admin.id,
      publishedAt,
      id,
    ]);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses(
    status === "published" ? "Berita berhasil diterbitkan." : "Status berita diperbarui.",
  );
});
