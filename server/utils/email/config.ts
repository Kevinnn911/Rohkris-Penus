// File: server/utils/email/config.ts

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import type { AdminMailConfigSource, AdminMailSettingsView } from "#shared/types/admin";
import { execute, newId, query, transaction } from "~~/server/utils/db";
import {
  getAdminSecretKey,
  getMailConfig as getEnvMailConfig,
  isDatabaseConfigured,
  type MailConfig,
} from "~~/server/utils/env";

/**
 * Pengelolaan konfigurasi SMTP/Email terenkripsi di tabel `site_settings`.
 *
 * - Kata sandi SMTP dienkripsi memakai AES-256-GCM dengan kunci turunan SHA-256 dari
 *   `ADMIN_SECRET_KEY` (tidak pernah disimpan plaintext dan tidak pernah dikirim ke browser).
 * - Seluruh key (`mail_*`, `smtp_*`) berada di luar `PUBLIC_SITE_SETTING_KEYS` sehingga
 *   tidak pernah terekspos ke endpoint publik.
 * - Prioritas resolusi: konfigurasi database (Panel Admin) -> fallback `.env` server.
 */

export const MAIL_SETTING_KEYS = [
  "mail_from",
  "mail_transport",
  "smtp_host",
  "smtp_port",
  "smtp_secure",
  "smtp_user",
  "smtp_pass_enc",
] as const;

type MailSettingKey = (typeof MAIL_SETTING_KEYS)[number];
type MailSettingsRowMap = Partial<Record<MailSettingKey, string>>;

const CACHE_TTL_MS = 15_000;
let cachedResolved: {
  expiresAt: number;
  value: { source: AdminMailConfigSource; config: MailConfig | null };
} | null = null;

function deriveEncryptionKey(): Buffer | null {
  const secret = getAdminSecretKey();
  if (!secret) return null;
  return createHash("sha256").update("rohkris:smtp-pass-v1:").update(secret).digest();
}

export function canEncryptMailSecrets(): boolean {
  return deriveEncryptionKey() !== null;
}

/**
 * Menghapus spasi pemisah 4x4 huruf pada Google App Password (mis. "abcd efgh ijkl mnop")
 * khusus saat host adalah smtp.gmail.com agar pengguna bebas menempel langsung dari Google.
 */
export function normalizeSmtpPassword(host: string, rawPassword: string): string {
  const trimmed = rawPassword.trim();
  if (
    host.trim().toLowerCase() === "smtp.gmail.com" &&
    /^[a-z]{4}(?:\s+[a-z]{4}){3}$/i.test(trimmed)
  ) {
    return trimmed.replace(/\s+/g, "");
  }
  return rawPassword;
}

export function encryptSmtpSecret(plaintext: string): string | null {
  const key = deriveEncryptionKey();
  if (!key) return null;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSmtpSecret(encoded: string | null | undefined): string | null {
  if (!encoded) return null;
  const key = deriveEncryptionKey();
  if (!key) return null;

  const parts = encoded.trim().split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return null;

  try {
    const iv = Buffer.from(parts[1]!, "base64");
    const tag = Buffer.from(parts[2]!, "base64");
    const ciphertext = Buffer.from(parts[3]!, "base64");
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
      return null;
    }

    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function invalidateMailConfigCache(): void {
  cachedResolved = null;
}

async function readMailSettingRows(): Promise<MailSettingsRowMap> {
  if (!isDatabaseConfigured()) return {};
  try {
    const placeholders = MAIL_SETTING_KEYS.map(() => "?").join(",");
    const rows = await query<{ key: string; value: string | null }>(
      `SELECT \`key\`, value FROM site_settings WHERE \`key\` IN (${placeholders})`,
      [...MAIL_SETTING_KEYS],
    );
    const map: MailSettingsRowMap = {};
    for (const row of rows) {
      if (row.value !== null && row.value !== undefined) {
        map[row.key as MailSettingKey] = row.value;
      }
    }
    return map;
  } catch (error) {
    console.error("Gagal membaca pengaturan email dari database:", (error as Error).message);
    return {};
  }
}

function parseDbMailConfig(map: MailSettingsRowMap): MailConfig | null {
  const from = map.mail_from?.trim();
  if (!from) return null;

  const transport = (map.mail_transport?.trim() || "smtp").toLowerCase();
  if (transport === "sendmail") {
    return {
      transport: "sendmail",
      path: process.env.SENDMAIL_PATH?.trim() || "/usr/sbin/sendmail",
      from,
    };
  }

  const host = map.smtp_host?.trim();
  const user = map.smtp_user?.trim();
  const pass = decryptSmtpSecret(map.smtp_pass_enc);
  if (!host || !user || !pass) return null;

  const rawPort = Number(map.smtp_port?.trim() || "465");
  const port = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 465;
  const secureRaw = map.smtp_secure?.trim().toLowerCase();
  const secure = secureRaw ? secureRaw === "true" || secureRaw === "1" : port === 465;

  return {
    transport: "smtp",
    host,
    port,
    secure,
    user,
    pass,
    from,
  };
}

/**
 * Mengambil konfigurasi email aktif saat ini (Database Panel Admin -> fallback `.env`).
 */
export async function resolveActiveMailConfig(): Promise<{
  source: AdminMailConfigSource;
  config: MailConfig | null;
}> {
  const now = Date.now();
  if (cachedResolved && now < cachedResolved.expiresAt) {
    return cachedResolved.value;
  }

  const dbMap = await readMailSettingRows();
  const dbConfig = parseDbMailConfig(dbMap);
  if (dbConfig) {
    const value = { source: "database" as const, config: dbConfig };
    cachedResolved = { expiresAt: now + CACHE_TTL_MS, value };
    return value;
  }

  const envConfig = getEnvMailConfig();
  if (envConfig) {
    const value = { source: "env" as const, config: envConfig };
    cachedResolved = { expiresAt: now + CACHE_TTL_MS, value };
    return value;
  }

  const value = { source: "none" as const, config: null };
  cachedResolved = { expiresAt: now + CACHE_TTL_MS, value };
  return value;
}

/**
 * Membaca tampilan aman (tanpa kata sandi) untuk halaman Pengaturan Email Super Admin.
 */
export async function getAdminMailSettingsView(): Promise<AdminMailSettingsView> {
  const dbMap = await readMailSettingRows();
  const dbConfig = parseDbMailConfig(dbMap);
  const envConfig = getEnvMailConfig();

  const source: AdminMailConfigSource = dbConfig ? "database" : envConfig ? "env" : "none";
  const rawPort = Number(dbMap.smtp_port?.trim() || "465");
  const parsedPort =
    Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 465;
  const rawSecure = dbMap.smtp_secure?.trim().toLowerCase();
  const parsedSecure = rawSecure ? rawSecure === "true" || rawSecure === "1" : parsedPort === 465;

  return {
    source,
    configured: Boolean(dbConfig || envConfig),
    hasDatabaseConfig: Boolean(dbConfig),
    hasEnvFallback: Boolean(envConfig),
    canEncrypt: canEncryptMailSecrets(),
    db: {
      mail_from: dbMap.mail_from?.trim() ?? "",
      mail_transport: dbMap.mail_transport?.trim() === "sendmail" ? "sendmail" : "smtp",
      smtp_host: dbMap.smtp_host?.trim() ?? "",
      smtp_port: parsedPort,
      smtp_secure: parsedSecure,
      smtp_user: dbMap.smtp_user?.trim() ?? "",
      has_password: decryptSmtpSecret(dbMap.smtp_pass_enc) !== null,
    },
    envSummary: envConfig
      ? envConfig.transport === "smtp"
        ? {
            mail_from: envConfig.from,
            mail_transport: "smtp",
            smtp_host: envConfig.host,
            smtp_port: envConfig.port,
            smtp_secure: envConfig.secure,
            smtp_user: envConfig.user,
          }
        : {
            mail_from: envConfig.from,
            mail_transport: "sendmail",
            smtp_host: "",
            smtp_port: 465,
            smtp_secure: true,
            smtp_user: "",
          }
      : null,
  };
}

export async function saveMailConfigInDb(
  input: {
    mail_from: string;
    mail_transport: "smtp" | "sendmail";
    smtp_host: string;
    smtp_port: number;
    smtp_secure: boolean;
    smtp_user: string;
    smtp_pass?: string;
  },
  adminId: string,
): Promise<{ ok: true } | { ok: false; message: string; fieldErrors?: Record<string, string[]> }> {
  const existingMap = await readMailSettingRows();
  let encryptedPass = existingMap.smtp_pass_enc ?? "";

  if (input.mail_transport === "smtp") {
    const incomingPass = input.smtp_pass ?? "";
    if (incomingPass.trim().length > 0) {
      const normalized = normalizeSmtpPassword(input.smtp_host, incomingPass);
      const enc = encryptSmtpSecret(normalized);
      if (!enc) {
        return {
          ok: false,
          message:
            "Kunci enkripsi server (ADMIN_SECRET_KEY) belum dikonfigurasi sehingga kata sandi SMTP tidak dapat disimpan.",
        };
      }
      encryptedPass = enc;
    } else if (decryptSmtpSecret(existingMap.smtp_pass_enc) === null) {
      return {
        ok: false,
        message: "Periksa kembali isian yang ditandai.",
        fieldErrors: {
          smtp_pass: ["Kata sandi SMTP / App Password wajib diisi."],
        },
      };
    }
  }

  const entries: ReadonlyArray<readonly [MailSettingKey, string]> = [
    ["mail_from", input.mail_from.trim()],
    ["mail_transport", input.mail_transport],
    ["smtp_host", input.mail_transport === "smtp" ? input.smtp_host.trim() : ""],
    ["smtp_port", String(input.smtp_port)],
    ["smtp_secure", input.smtp_secure ? "true" : "false"],
    ["smtp_user", input.mail_transport === "smtp" ? input.smtp_user.trim() : ""],
    ["smtp_pass_enc", input.mail_transport === "smtp" ? encryptedPass : ""],
  ];

  await transaction(async (conn) => {
    for (const [key, value] of entries) {
      await conn.execute(
        `INSERT INTO site_settings (id, \`key\`, value, updated_by) VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)`,
        [newId(), key, value, adminId],
      );
    }
  });

  invalidateMailConfigCache();
  return { ok: true };
}

export async function clearMailConfigInDb(): Promise<void> {
  const placeholders = MAIL_SETTING_KEYS.map(() => "?").join(",");
  await execute(`DELETE FROM site_settings WHERE \`key\` IN (${placeholders})`, [
    ...MAIL_SETTING_KEYS,
  ]);
  invalidateMailConfigCache();
}
