// File: server/api/admin/admins/[id]/status.patch.ts

import { defineEventHandler, getRouterParam } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import {
  ADMIN_NOT_FOUND_ERR,
  LAST_SUPER_ADMIN_ERR,
  updateAdminWithGuard,
} from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import { destroyAllSessionsFor } from "~~/server/utils/auth/session";
import { parseJsonOrFormBody } from "~~/server/utils/http";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireSuperAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);

  const rawValue = "is_active" in raw ? raw.is_active : raw.aktif;
  let aktif: boolean;
  if (typeof rawValue === "boolean") {
    aktif = rawValue;
  } else if (rawValue === "true" || rawValue === "1" || rawValue === 1) {
    aktif = true;
  } else if (rawValue === "false" || rawValue === "0" || rawValue === 0) {
    aktif = false;
  } else {
    return gagal("Status aktif admin tidak valid.");
  }

  try {
    await updateAdminWithGuard(id, { is_active: aktif });
    if (!aktif) await destroyAllSessionsFor(id);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === LAST_SUPER_ADMIN_ERR) {
      return gagal(
        "Tidak dapat menonaktifkan admin penuh terakhir. Tunjuk Admin atau Super Admin aktif lain terlebih dahulu.",
      );
    }
    if (msg === ADMIN_NOT_FOUND_ERR) {
      return gagal("Admin tidak ditemukan.");
    }
    return gagal(pesanErrorDatabase(error));
  }

  return sukses(aktif ? "Admin diaktifkan kembali." : "Akses admin dicabut.");
});
