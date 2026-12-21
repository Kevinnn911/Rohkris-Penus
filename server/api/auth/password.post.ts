// File: server/api/auth/password.post.ts

import { defineEventHandler } from "h3";
import { z } from "zod";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { hashPassword, verifyPassword } from "~~/server/utils/auth/password";
import {
  destroyOtherSessionsFor,
  getClientIp,
  isLoginThrottled,
  recordLoginAttempt,
} from "~~/server/utils/auth/session";
import { execute, nowDb, queryOne } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const gantiSandiSchema = z
  .object({
    current_password: z
      .string()
      .min(1, { error: "Kata sandi saat ini wajib diisi." })
      .max(200, { error: "Kata sandi terlalu panjang." }),
    new_password: z
      .string()
      .min(10, { error: "Kata sandi baru minimal 10 karakter." })
      .max(200, { error: "Kata sandi baru terlalu panjang." }),
    confirm_password: z
      .string()
      .min(1, { error: "Konfirmasi kata sandi baru wajib diisi." })
      .max(200, { error: "Konfirmasi kata sandi terlalu panjang." }),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Konfirmasi kata sandi tidak cocok dengan kata sandi baru.",
    path: ["confirm_password"],
  })
  .refine((data) => data.new_password !== data.current_password, {
    message: "Kata sandi baru harus berbeda dari kata sandi saat ini.",
    path: ["new_password"],
  });

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const ctx = await requireAdminForApi(event);

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const parsed = gantiSandiSchema.safeParse({
    current_password: readBodyString(raw, "current_password"),
    new_password: readBodyString(raw, "new_password"),
    confirm_password: readBodyString(raw, "confirm_password"),
  });

  if (!parsed.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(parsed.error));
  }

  const ip = getClientIp(event);
  if (await isLoginThrottled(ctx.email, ip)) {
    return gagal("Terlalu banyak percobaan gagal. Silakan tunggu 15 menit lalu coba lagi.");
  }

  try {
    const row = await queryOne<{ password_hash: string }>(
      "SELECT password_hash FROM admin_users WHERE id = ? AND is_active = 1",
      [ctx.admin.id],
    );
    if (!row) {
      return gagal("Akun admin tidak ditemukan atau sudah dinonaktifkan.");
    }

    const valid = await verifyPassword(parsed.data.current_password, row.password_hash);
    if (!valid) {
      await recordLoginAttempt(ctx.email, ip, false);
      return gagal("Kata sandi saat ini tidak sesuai.", {
        current_password: ["Kata sandi saat ini tidak sesuai."],
      });
    }

    const nextHash = await hashPassword(parsed.data.new_password);
    await execute("UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?", [
      nextHash,
      nowDb(),
      ctx.admin.id,
    ]);
    await destroyOtherSessionsFor(event, ctx.admin.id);

    return sukses("Kata sandi berhasil diperbarui. Sesi pada perangkat lain telah dikeluarkan.");
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }
});
