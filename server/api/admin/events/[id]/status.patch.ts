// File: server/api/admin/events/[id]/status.patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { resolvePublishedAt } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { execute, nowDb } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const VALID_STATUSES = ["draft", "published", "archived", "cancelled"] as const;

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const status = readBodyString(raw, "status");

  if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    return gagal("Status tidak valid.");
  }

  try {
    const publishedAt = await resolvePublishedAt("events", id, status, nowDb());
    const affected = await execute(
      "UPDATE events SET status = ?, updated_by = ?, published_at = ? WHERE id = ?",
      [status, auth.admin.id, publishedAt, id],
    );
    if (affected === 0) {
      return gagal("Kegiatan tidak ditemukan.");
    }
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  const pesan: Record<string, string> = {
    draft: "Kegiatan dikembalikan menjadi draft.",
    published: "Kegiatan berhasil diterbitkan.",
    archived: "Kegiatan dipindahkan ke arsip.",
    cancelled: "Kegiatan ditandai sebagai dibatalkan.",
  };

  return sukses(pesan[status] ?? "Status kegiatan diperbarui.");
});
