// File: server/api/admin/admins/[id]/role.patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import type { AdminRole } from "#shared/types/db";
import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import {
  ADMIN_NOT_FOUND_ERR,
  LAST_SUPER_ADMIN_ERR,
  updateAdminWithGuard,
} from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const VALID_ROLES = ["super_admin", "admin", "editor"] as const;

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireSuperAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const role = readBodyString(raw, "role") as AdminRole;

  if (!VALID_ROLES.includes(role)) {
    return gagal("Peran tidak valid.");
  }

  try {
    await updateAdminWithGuard(id, { role });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === LAST_SUPER_ADMIN_ERR) {
      return gagal(
        "Tidak dapat menurunkan peran admin penuh terakhir. Tunjuk Admin atau Super Admin aktif lain terlebih dahulu.",
      );
    }
    if (msg === ADMIN_NOT_FOUND_ERR) {
      return gagal("Admin tidak ditemukan.");
    }
    return gagal(pesanErrorDatabase(error));
  }

  return sukses("Peran admin berhasil diperbarui.");
});
