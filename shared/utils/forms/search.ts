// File: shared/utils/forms/search.ts

/**
 * Mengekstrak teks pencarian murni dari sebuah respons formulir (email, nama berkas,
 * serta seluruh nilai jawaban termasuk anggota peserta kolektif) tanpa memasukkan
 * nama kunci internal/ID pertanyaan JSON.
 */

function collectAnswerValues(value: unknown, out: string[]): void {
  if (value === null || value === undefined) return;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed) out.push(trimmed);
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    out.push(String(value));
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectAnswerValues(item, out);
    }
    return;
  }
  if (typeof value === "object") {
    for (const nested of Object.values(value as Record<string, unknown>)) {
      collectAnswerValues(nested, out);
    }
  }
}

export function extractResponseSearchText(input: {
  email?: string | null;
  answers: Record<string, unknown>;
  files?: ReadonlyArray<{ name: string }>;
}): string {
  const parts: string[] = [];
  if (input.email?.trim()) {
    parts.push(input.email.trim());
  }
  collectAnswerValues(input.answers, parts);
  if (input.files) {
    for (const file of input.files) {
      if (file.name.trim()) parts.push(file.name.trim());
    }
  }
  return parts.join(" ").toLowerCase();
}
