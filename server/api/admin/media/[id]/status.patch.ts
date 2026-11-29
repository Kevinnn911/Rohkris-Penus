// File: server/api/admin/media/[id]/status.patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { execute } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const VALID_MEDIA_STATUSES = ["draft", "published", "archived"] as const;

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const status = readBodyString(raw, "status");

  if (!VALID_MEDIA_STATUSES.includes(status as (typeof VALID_MEDIA_STATUSES)[number])) {
    return gagal("Status tidak valid.");
  }

  try {
    await execute("UPDATE media_items SET status = ? WHERE id = ?", [status, id]);
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Status dokumentasi diperbarui.");
});
