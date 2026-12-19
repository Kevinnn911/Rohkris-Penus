// File: shared/utils/participant-rules.ts

/** Ambang batas agar ketentuan singkat tampil penuh, sedangkan ketentuan panjang bisa diringkas. */
export const PARTICIPANT_RULES_MAX_LINES = 6;
export const PARTICIPANT_RULES_MAX_CHARS = 420;

/**
 * Menentukan apakah teks ketentuan peserta cukup panjang untuk diringkas
 * pada tampilan awal dengan tombol "Lihat selengkapnya".
 */
export function shouldCollapseParticipantRules(text: string | null | undefined): boolean {
  if (!text) return false;
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return false;
  const lines = normalized.split("\n");
  if (lines.length > PARTICIPANT_RULES_MAX_LINES) return true;
  return normalized.length > PARTICIPANT_RULES_MAX_CHARS;
}
