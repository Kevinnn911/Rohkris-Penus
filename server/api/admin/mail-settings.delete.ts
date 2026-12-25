// File: server/api/admin/mail-settings.delete.ts

import { defineEventHandler } from "h3";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { clearMailConfigInDb } from "~~/server/utils/email/config";
import { resetMailerTransporterCache } from "~~/server/utils/email/mailer";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireRolesForApi(event, "super_admin", "admin");

  try {
    await clearMailConfigInDb();
    resetMailerTransporterCache();
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses(
    "Pengaturan email dari panel admin dihapus. Sistem kembali memakai konfigurasi .env server bila tersedia.",
  );
});
