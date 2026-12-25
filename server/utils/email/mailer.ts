// File: server/utils/email/mailer.ts

import { existsSync } from "node:fs";

import nodemailer, { type Transporter } from "nodemailer";

import { resolveActiveMailConfig } from "~~/server/utils/email/config";
import type { MailConfig } from "~~/server/utils/env";
import { EMAIL_ADAPTIVE_THEME_STYLE, escapeHtml } from "~~/server/utils/forms/email-template";

/**
 * Pengirim email (konfirmasi formulir internal & e-tiket).
 *
 * Sumber konfigurasi (otomatis):
 *   1. Pengaturan SMTP terenkripsi dari Panel Admin (tabel `site_settings`)
 *   2. Fallback variabel lingkungan `.env` (`MAIL_*` / `SMTP_*`)
 *
 * Mendukung dua transport:
 *   MAIL_TRANSPORT=smtp     -> Gmail App Password / SMTP relay / cPanel
 *   MAIL_TRANSPORT=sendmail -> /usr/sbin/sendmail milik server Linux
 */

let cache: { kunci: string; transporter: Transporter } | null = null;

export function resetMailerTransporterCache(): void {
  cache = null;
}

export async function isEmailConfigured(): Promise<boolean> {
  const resolved = await resolveActiveMailConfig();
  return resolved.config !== null;
}

function buildTransporter(config: MailConfig): Transporter {
  return config.transport === "sendmail"
    ? nodemailer.createTransport({ sendmail: true, newline: "unix", path: config.path })
    : nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: { user: config.user, pass: config.pass },
        connectionTimeout: 15_000,
        greetingTimeout: 15_000,
        socketTimeout: 20_000,
      });
}

async function getActiveTransporter(): Promise<{
  transporter: Transporter;
  from: string;
  config: MailConfig;
} | null> {
  const resolved = await resolveActiveMailConfig();
  const config = resolved.config;
  if (!config) return null;

  const kunci = JSON.stringify(config);
  if (!cache || cache.kunci !== kunci) {
    cache = { kunci, transporter: buildTransporter(config) };
  }
  return { transporter: cache.transporter, from: config.from, config };
}

export type EmailAttachment = {
  filename: string;
  content?: Buffer | string;
  path?: string;
  cid?: string;
  contentType?: string;
};

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string | null;
  attachments?: EmailAttachment[];
}): Promise<boolean> {
  const t = await getActiveTransporter();
  if (!t) return false;
  const mailPayload = {
    from: t.from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
    replyTo: input.replyTo || undefined,
    attachments: input.attachments,
  };
  try {
    await t.transporter.sendMail(mailPayload);
    return true;
  } catch (error) {
    console.error("Gagal mengirim email via transport utama:", (error as Error).message);
    if (
      t.config.transport === "smtp" &&
      process.platform !== "win32" &&
      existsSync("/usr/sbin/sendmail")
    ) {
      try {
        const fallback = nodemailer.createTransport({
          sendmail: true,
          newline: "unix",
          path: "/usr/sbin/sendmail",
        });
        await fallback.sendMail(mailPayload);
        return true;
      } catch (fallbackErr) {
        console.error(
          "Gagal mengirim email via fallback sendmail:",
          (fallbackErr as Error).message,
        );
      }
    }
    return false;
  }
}

export function classifySmtpErrorMessage(error: unknown): string {
  const err = error as { code?: string; responseCode?: number; message?: string } | null;
  const code = (err?.code ?? "").toUpperCase();
  const responseCode = Number(err?.responseCode ?? 0);
  const msg = (err?.message ?? "").toLowerCase();

  if (code === "EAUTH" || responseCode === 535 || responseCode === 534 || msg.includes("invalid login")) {
    return "Autentikasi SMTP ditolak. Periksa alamat email dan pastikan memakai App Password 16 huruf (bukan kata sandi login biasa).";
  }
  if (
    code === "ETIMEDOUT" ||
    code === "ECONNECTION" ||
    code === "ECONNREFUSED" ||
    code === "ESOCKET" ||
    msg.includes("timed out")
  ) {
    return "Tidak dapat terhubung ke server/port SMTP. Jika memakai Gmail di port 465, coba ganti ke preset Gmail (STARTTLS 587) lalu simpan dan uji ulang.";
  }
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return "Host SMTP tidak ditemukan. Periksa kembali penulisan nama host SMTP.";
  }
  if (code === "EENVELOPE" || responseCode === 550 || responseCode === 553) {
    return "Alamat pengirim (MAIL_FROM) atau penerima ditolak oleh server SMTP. Pastikan alamat pengirim sesuai dengan akun SMTP.";
  }
  return "Gagal mengirim email uji coba. Periksa host, port, SSL/TLS, dan App Password SMTP Anda.";
}

/**
 * Memverifikasi koneksi SMTP aktif dan mengirim satu email uji coba ke alamat tujuan.
 * Mengembalikan pesan diagnostik aman tanpa membocorkan kredensial internal.
 */
export async function verifyAndSendTestEmail(params: {
  to: string;
  siteName?: string;
}): Promise<{ ok: boolean; message: string }> {
  const active = await getActiveTransporter();
  if (!active) {
    return {
      ok: false,
      message: "Pengaturan email belum lengkap. Simpan konfigurasi SMTP terlebih dahulu.",
    };
  }

  const labelSitus = params.siteName?.trim() || "Rohkris SMK Plus Pelita Nusantara";
  const escapedLabelSitus = escapeHtml(labelSitus);
  try {
    if (active.config.transport === "smtp") {
      await active.transporter.verify();
    }
    const testHtml =
      `<!doctype html><html lang="id"><head>` +
      `<meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />` +
      `<meta name="color-scheme" content="light dark" /><meta name="supported-color-schemes" content="light dark" />` +
      `<style>${EMAIL_ADAPTIVE_THEME_STYLE}</style></head>` +
      `<body class="em-bg" style="margin:0;padding:0;background-color:#f3f3f1;color:#0d0d0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-bg" style="padding:24px 12px;background-color:#f3f3f1"><tr><td align="center">` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-card" style="max-width:560px;width:100%;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:20px;overflow:hidden;border-collapse:separate">` +
      `<tr><td class="em-header" style="padding:18px 24px;border-bottom:1px solid #f0f0f2">` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>` +
      `<td style="vertical-align:middle">` +
      `<span class="em-logo" style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background-color:#0d0d0f;color:#f6f06a;font-size:17px;font-weight:700;vertical-align:middle">+</span>` +
      `<span class="em-ink" style="margin-left:9px;font-size:15px;color:#0d0d0f;vertical-align:middle"><strong>Rohkris</strong><span style="font-weight:300">Pelita</span></span>` +
      `</td>` +
      `<td align="right" style="vertical-align:middle">` +
      `<span class="em-pill" style="display:inline-block;background-color:#f6f06a;color:#0d0d0f;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:700;letter-spacing:0.2px">Terhubung</span>` +
      `</td>` +
      `</tr></table>` +
      `</td></tr>` +
      `<tr><td style="padding:24px">` +
      `<div class="em-muted" style="font-size:12px;font-weight:600;letter-spacing:0.6px;text-transform:uppercase;color:#6f6f78">Verifikasi SMTP</div>` +
      `<h1 class="em-ink" style="margin:6px 0 12px;font-size:21px;font-weight:700;color:#0d0d0f">Koneksi Email Berhasil</h1>` +
      `<p class="em-body" style="margin:0 0 12px;font-size:14.5px;line-height:1.65;color:#27272c">Halo! Ini adalah email uji coba dari Panel Admin <strong class="em-ink" style="color:#0d0d0f">${escapedLabelSitus}</strong>.</p>` +
      `<p class="em-body" style="margin:0;font-size:14.5px;line-height:1.65;color:#27272c">Konfigurasi SMTP berhasil terhubung dan website siap mengirim email konfirmasi serta E-Tiket peserta secara otomatis.</p>` +
      `</td></tr>` +
      `<tr><td class="em-footer" style="padding:14px 24px;border-top:1px solid #f0f0f2;background-color:#fafaf9;text-align:center;font-size:12px;color:#6f6f78">${escapedLabelSitus}</td></tr>` +
      `</table></td></tr></table></body></html>`;

    await active.transporter.sendMail({
      from: active.from,
      to: params.to,
      subject: `Tes Koneksi Email - ${labelSitus}`,
      text:
        `Halo!\n\nIni adalah email uji coba dari Panel Admin ${labelSitus}.\n` +
        "Konfigurasi SMTP berhasil terhubung dan website siap mengirim email konfirmasi serta E-Tiket peserta secara otomatis.",
      html: testHtml,
    });
    return {
      ok: true,
      message: `Email uji coba berhasil terkirim ke ${params.to}. Periksa kotak masuk (atau folder Spam).`,
    };
  } catch (error) {
    console.error("Tes koneksi SMTP gagal:", (error as Error).message);
    return {
      ok: false,
      message: classifySmtpErrorMessage(error),
    };
  }
}
