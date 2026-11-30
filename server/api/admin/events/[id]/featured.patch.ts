// File: server/api/admin/events/[id]/featured.patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { execute } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyBoolean } from "~~/server/utils/http";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const unggulan =
    "unggulan" in raw
      ? readBodyBoolean(raw, "unggulan")
      : "is_featured" in raw
        ? readBodyBoolean(raw, "is_featured")
        : readBodyBoolean(raw, "featured");

  try {
    const affected = await execute(
      "UPDATE events SET is_featured = ?, updated_by = ? WHERE id = ?",
      [unggulan ? 1 : 0, auth.admin.id, id],
    );
    if (affected === 0) {
      return gagal("Kegiatan tidak ditemukan.");
    }
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses(
    unggulan ? "Kegiatan ditandai sebagai unggulan." : "Kegiatan dilepas dari unggulan.",
  );
});
