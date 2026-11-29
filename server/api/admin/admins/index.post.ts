// File: server/api/admin/admins/index.post.ts

import { defineEventHandler } from "h3";
import { z } from "zod";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireSuperAdminForApi } from "~~/server/utils/auth/guard";
import { hashPassword } from "~~/server/utils/auth/password";
import { execute, newId } from "~~/server/utils/db";
import { parseJsonOrFormBody, readBodyString } from "~~/server/utils/http";

const tambahAdminSchema = z.object({
  email: z.email({ error: "Masukkan alamat email yang valid." }).max(254),
  display_name: z
    .string()
    .min(1, { error: "Nama tampilan wajib diisi." })
    .max(120, { error: "Nama tampilan maksimal 120 karakter." }),
  password: z
    .string()
    .min(10, { error: "Kata sandi awal minimal 10 karakter." })
    .max(200, { error: "Kata sandi terlalu panjang." }),
  role: z.enum(["super_admin", "admin", "editor"], { error: "Pilih peran yang valid." }),
});

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireSuperAdminForApi(event);

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const hasil = tambahAdminSchema.safeParse({
    email: readBodyString(raw, "email").trim().toLowerCase(),
    display_name: readBodyString(raw, "display_name").trim(),
    password: readBodyString(raw, "password"),
    role: readBodyString(raw, "role", "admin"),
  });

  if (!hasil.success) {
    return gagal("Periksa kembali isian yang ditandai.", flattenZodFieldErrors(hasil.error));
  }

  const id = newId();
  try {
    await execute(
      `INSERT INTO admin_users (id, email, password_hash, role, display_name, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [
        id,
        hasil.data.email,
        await hashPassword(hasil.data.password),
        hasil.data.role,
        hasil.data.display_name,
      ],
    );
  } catch (error) {
    if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
      return gagal("Email tersebut sudah terdaftar sebagai admin.", {
        email: ["Email sudah terdaftar."],
      });
    }
    return gagal(pesanErrorDatabase(error));
  }

  return sukses(
    "Admin berhasil ditambahkan. Bagikan kata sandi awal secara langsung, bukan lewat grup.",
    id,
  );
});
