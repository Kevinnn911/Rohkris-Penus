// File: server/api/admin/admins/[id]/password.patch.ts

import { defineEventHandler, getRouterParam } from "h3";
import { z } from "zod";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import { hashPassword } from "~~/server/utils/auth/password";
import { destroyAllSessionsFor } from "~~/server/utils/auth/session";
import { execute, nowDb, queryOne } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const resetSandiSchema = z.object({
  password: z
    .string()
    .min(10, { error: "Kata sandi baru minimal 10 karakter." })
    .max(200, { error: "Kata sandi terlalu panjang." }),
});

/**
 * Mengatur ulang kata sandi akun pengurus lain oleh Admin atau Super Admin.
 * Langsung memutus seluruh sesi aktif milik akun target agar harus masuk ulang
 * menggunakan kata sandi baru.
 */
export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const ctx = await requireSuperAdminForApi(event);

  const id = getRouterParam(event, "id") ?? "";
  if (!id) {
    return gagal("Akun admin tidak ditemukan.");
  }
  if (id === ctx.admin.id) {
    return gagal("Gunakan menu Akun & Sandi untuk mengganti kata sandi Anda sendiri.");
  }

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const parsed = resetSandiSchema.safeParse({
    password: readBodyString(raw, "password"),
  });
  if (!parsed.success) {
    return gagal("Periksa kembali kata sandi baru.", flattenZodFieldErrors(parsed.error));
  }

  try {
    const target = await queryOne<{ id: string; display_name: string }>(
      "SELECT id, display_name FROM admin_users WHERE id = ?",
      [id],
    );
    if (!target) {
      return gagal("Akun admin tidak ditemukan.");
    }

    const nextHash = await hashPassword(parsed.data.password);
    await execute("UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?", [
      nextHash,
      nowDb(),
      id,
    ]);
    await destroyAllSessionsFor(id);

    return sukses(
      `Kata sandi ${target.display_name} berhasil diatur ulang. Sesi lama akun tersebut telah dikeluarkan.`,
    );
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }
});
