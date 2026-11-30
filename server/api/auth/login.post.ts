// File: server/api/auth/login.post.ts

import { defineEventHandler, readBody } from "h3";

import { loginSchema } from "#shared/utils/validation";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { hasAdminGateAccess, setAdminGateCookie } from "~~/server/utils/auth/gate";
import {
  isGateAttemptThrottled,
  isGateKeyValid,
  recordGateFailure,
} from "~~/server/utils/auth/gate-crypto";
import { DUMMY_HASH, verifyPassword } from "~~/server/utils/auth/password";
import {
  createSession,
  getClientIp,
  isLoginThrottled,
  recordLoginAttempt,
} from "~~/server/utils/auth/session";
import { execute, nowDb, queryOne } from "~~/server/utils/db";
import { isDatabaseConfigured } from "~~/server/utils/env";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);

  const ip = getClientIp(event);
  if (isGateAttemptThrottled(ip)) {
    return {
      ok: false,
      message: "Terlalu banyak percobaan masuk. Tunggu 15 menit lalu coba lagi.",
    };
  }

  const rawBody = await readBody<Record<string, unknown>>(event).catch(() => undefined);
  const secretKey =
    typeof rawBody?.secretKey === "string"
      ? rawBody.secretKey
      : typeof rawBody?.secret_key === "string"
        ? rawBody.secret_key
        : "";
  const rawEmail = typeof rawBody?.email === "string" ? rawBody.email : "";
  const rawPassword = typeof rawBody?.password === "string" ? rawBody.password : "";

  const hasGateCookie = hasAdminGateAccess(event);
  const hasValidSecret = !hasGateCookie && secretKey ? isGateKeyValid(secretKey) : false;
  if (!hasGateCookie && !hasValidSecret) {
    recordGateFailure(ip);
    return { ok: false, message: "Akses panel admin tidak diizinkan." };
  }

  const hasil = loginSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
  });

  if (!hasil.success) {
    return { ok: false, message: "Email atau kata sandi tidak valid." };
  }

  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      message: "Website belum terhubung ke database. Hubungi pengelola website.",
    };
  }

  const email = hasil.data.email.trim().toLowerCase();

  if (await isLoginThrottled(email, ip)) {
    return {
      ok: false,
      message: "Terlalu banyak percobaan masuk. Tunggu 15 menit lalu coba lagi.",
    };
  }

  const admin = await queryOne<{ id: string; password_hash: string; is_active: boolean }>(
    "SELECT id, password_hash, is_active FROM admin_users WHERE email = ?",
    [email],
  );

  // Selalu jalankan verifikasi (dengan hash palsu bila email tidak ada)
  // agar lama respons tidak membocorkan keberadaan akun.
  const cocok = await verifyPassword(hasil.data.password, admin?.password_hash ?? DUMMY_HASH);

  if (!admin || !cocok || !admin.is_active) {
    await recordLoginAttempt(email, ip, false);
    return { ok: false, message: "Email atau kata sandi salah." };
  }

  if (secretKey && isGateKeyValid(secretKey)) {
    setAdminGateCookie(event, secretKey);
  }

  await recordLoginAttempt(email, ip, true);
  await execute("UPDATE admin_users SET last_login_at = ? WHERE id = ?", [nowDb(), admin.id]);
  await createSession(event, admin.id);

  return { ok: true };
});
