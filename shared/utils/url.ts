// File: shared/utils/url.ts

/**
 * Mengubah path relatif (misalnya "/uploads/poster.jpg") menjadi URL absolut
 * agar pratinjau tautan OpenGraph / WhatsApp / Twitter selalu valid.
 */
export function toAbsoluteUrl(
  siteUrl: string,
  pathOrUrl: string | null | undefined,
): string | null {
  const raw = pathOrUrl?.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}${raw.startsWith("/") ? "" : "/"}${raw}`;
}
