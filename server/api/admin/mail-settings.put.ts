// File: server/api/admin/mail-settings.put.ts

import { defineEventHandler } from "h3";
import { z } from "zod";

import { gagal, pesanErrorDatabase, sukses } from "~~/server/utils/action-helpers";
import { flattenZodFieldErrors } from "~~/server/utils/admin/content-payload";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireRolesForApi } from "~~/server/utils/auth/guard";
import { saveMailConfigInDb } from "~~/server/utils/email/config";
import { resetMailerTransporterCache } from "~~/server/utils/email/mailer";
import { parseJsonOrFormBody, readBodyBoolean, readBodyString } from "~~/server/utils/http";

const EMAIL_SIMPLE_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const MAIL_FROM_NAMED_RE = /^[^<>\r\n]+<\s*([^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)\s*>$/;
const SMTP_HOST_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

function isValidMailFrom(value: string): boolean {
  const clean = value.trim();
  if (!clean || /[\r\n]/.test(clean)) return false;
  if (EMAIL_SIMPLE_RE.test(clean)) return true;
  return MAIL_FROM_NAMED_RE.test(clean);
}

const mailSettingsSchema = z
  .object({
    mail_from: z
      .string()
      .trim()
      .min(1, { error: "Alamat pengirim wajib diisi." })
      .max(254, { error: "Alamat pengirim maksimal 254 karakter." })
      .refine(isValidMailFrom, {
        error:
          'Format tidak valid. Gunakan contoh: Rohkris SMK Penus <rohkrissmkpluspnb@gmail.com> atau email langsung.',
      }),
    mail_transport: z.enum(["smtp", "sendmail"]).default("smtp"),
    smtp_host: z.string().trim().max(253, { error: "Host SMTP terlalu panjang." }),
    smtp_port: z.coerce
      .number()
      .int({ error: "Port harus berupa bilangan bulat." })
      .min(1, { error: "Port minimal 1." })
      .max(65535, { error: "Port maksimal 65535." }),
    smtp_secure: z.boolean(),
    smtp_user: z
      .string()
      .trim()
      .max(254, { error: "Username SMTP maksimal 254 karakter." })
      .refine((v) => !/[\r\n]/.test(v), { error: "Username SMTP tidak valid." }),
    smtp_pass: z.string().max(256, { error: "Kata sandi SMTP terlalu panjang." }).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mail_transport !== "smtp") return;
    if (!data.smtp_host) {
      ctx.addIssue({
        code: "custom",
        path: ["smtp_host"],
        message: "Host SMTP wajib diisi (contoh: smtp.gmail.com).",
      });
    } else if (!SMTP_HOST_RE.test(data.smtp_host)) {
      ctx.addIssue({
        code: "custom",
        path: ["smtp_host"],
        message: "Format host SMTP tidak valid (contoh: smtp.gmail.com).",
      });
    }
    if (!data.smtp_user) {
      ctx.addIssue({
        code: "custom",
        path: ["smtp_user"],
        message: "Email / Username SMTP wajib diisi.",
      });
    }
  });

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  const auth = await requireRolesForApi(event, "super_admin", "admin");

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const parsed = mailSettingsSchema.safeParse({
    mail_from: readBodyString(raw, "mail_from"),
    mail_transport: readBodyString(raw, "mail_transport", "smtp"),
    smtp_host: readBodyString(raw, "smtp_host"),
    smtp_port: readBodyString(raw, "smtp_port", "465"),
    smtp_secure:
      "smtp_secure" in raw
        ? readBodyBoolean(raw, "smtp_secure")
        : readBodyString(raw, "smtp_port", "465") === "465",
    smtp_user: readBodyString(raw, "smtp_user"),
    smtp_pass: readBodyString(raw, "smtp_pass"),
  });

  if (!parsed.success) {
    return gagal("Periksa kembali isian pengaturan email.", flattenZodFieldErrors(parsed.error));
  }

  try {
    const saved = await saveMailConfigInDb(parsed.data, auth.admin.id);
    if (!saved.ok) {
      return gagal(saved.message, saved.fieldErrors);
    }
    resetMailerTransporterCache();
  } catch (error) {
    return gagal(pesanErrorDatabase(error));
  }

  return sukses(
    "Pengaturan email berhasil disimpan terenkripsi. Klik Tes Kirim Email untuk memastikan koneksi berjalan lancar.",
  );
});
