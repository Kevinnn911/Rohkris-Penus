// File: shared/utils/forms/whatsapp.ts

/**
 * Validasi & resolusi undangan Grup / Saluran WhatsApp untuk formulir internal.
 * Modul murni (tanpa I/O) agar aman dipakai di klien, server, maupun unit test.
 */

export type WhatsappInviteKind = "group" | "channel";

export type WhatsappInvite = {
  kind: WhatsappInviteKind;
  url: string;
  title: string;
  buttonLabel: string;
  message: string;
};

const ALLOWED_WHATSAPP_HOSTS = new Set([
  "chat.whatsapp.com",
  "whatsapp.com",
  "www.whatsapp.com",
  "wa.me",
  "api.whatsapp.com",
]);

export const WHATSAPP_URL_MAX_LENGTH = 500;
export const WHATSAPP_MESSAGE_MAX_LENGTH = 500;

/**
 * Memastikan tautan undangan WhatsApp menggunakan protokol HTTPS dan domain resmi WhatsApp.
 */
export function isValidWhatsappInviteUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > WHATSAPP_URL_MAX_LENGTH) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_WHATSAPP_HOSTS.has(host)) return false;
    if ((host === "whatsapp.com" || host === "www.whatsapp.com") && !parsed.pathname.startsWith("/channel/")) {
      return false;
    }
    return parsed.pathname.length > 1;
  } catch {
    return false;
  }
}

/**
 * Mendeteksi apakah tautan mengarah ke Saluran WhatsApp (Channel) atau Grup/Komunitas.
 */
export function detectWhatsappInviteKind(rawUrl: string): WhatsappInviteKind {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if ((host === "whatsapp.com" || host === "www.whatsapp.com") && parsed.pathname.startsWith("/channel/")) {
      return "channel";
    }
  } catch {
    // fallback ke group
  }
  return "group";
}

/**
 * Menghasilkan objek CTA undangan WhatsApp siap tampil apabila saklar diaktifkan
 * dan tautan valid; mengembalikan null bila dinonaktifkan.
 */
export function resolveWhatsappInvite(input: {
  enabled?: boolean | number | null;
  url?: string | null;
  message?: string | null;
}): WhatsappInvite | null {
  if (!input.enabled) return null;
  const cleanUrl = input.url?.trim() ?? "";
  if (!isValidWhatsappInviteUrl(cleanUrl)) return null;

  const kind = detectWhatsappInviteKind(cleanUrl);
  const customMessage = input.message?.trim() ?? "";

  if (kind === "channel") {
    return {
      kind: "channel",
      url: cleanUrl,
      title: "Saluran WhatsApp Kegiatan",
      buttonLabel: "Ikuti Saluran WhatsApp",
      message:
        customMessage ||
        "Ikuti saluran WhatsApp resmi kegiatan untuk menerima pengumuman dan pembaruan informasi dari panitia.",
    };
  }

  return {
    kind: "group",
    url: cleanUrl,
    title: "Grup Koordinasi Peserta",
    buttonLabel: "Gabung Grup WhatsApp",
    message:
      customMessage ||
      "Setelah mendaftar, silakan bergabung ke grup WhatsApp peserta untuk koordinasi dan informasi teknis acara.",
  };
}
