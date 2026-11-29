// File: server/utils/forms/files.ts

/**
 * Deteksi & validasi berkas unggahan peserta.
 *
 * Jenis berkas ditentukan dari ISI (magic bytes), bukan dari nama atau MIME
 * yang dikirim browser - keduanya bisa dipalsukan. Dokumen Office modern
 * (docx/xlsx/pptx) adalah arsip ZIP, sehingga ekstensi ikut dicocokkan.
 */

import type { FileKind } from "#shared/types/forms";
import { acceptAttribute, FILE_KIND_LABEL, formatUkuran } from "#shared/utils/forms/file-ui";
import { detectImageType } from "#shared/utils/validation";

export { acceptAttribute, FILE_KIND_LABEL, formatUkuran };

export type DetectedFile = { kind: FileKind; mime: string; ext: string };

const OFFICE: Record<string, DetectedFile> = {
  docx: {
    kind: "document",
    ext: "docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  xlsx: {
    kind: "spreadsheet",
    ext: "xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
  pptx: {
    kind: "presentation",
    ext: "pptx",
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
};

function ekstensi(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name.trim());
  return m?.[1]?.toLowerCase() ?? "";
}

export function detectFileType(bytes: Uint8Array, originalName: string): DetectedFile | null {
  const gambar = detectImageType(bytes);
  if (gambar) return { kind: "image", mime: gambar.mime, ext: gambar.ext };

  // %PDF-
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return { kind: "pdf", mime: "application/pdf", ext: "pdf" };
  }

  // ZIP (PK\x03\x04) + ekstensi Office yang cocok.
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return OFFICE[ekstensi(originalName)] ?? null;
  }
  return null;
}

const UNSAFE_FILENAME_CHARS = new Set(['"', "<", ">", "|", "*", "?", ":"]);

/** Nama asli yang aman untuk disimpan & ditampilkan (tanpa path, karakter kendali dibuang). */
export function sanitizeOriginalName(name: string): string {
  const dasar = name.split(/[\\/]/).pop() ?? "";
  let bersih = "";
  for (const ch of dasar) {
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code !== 0x7f && !UNSAFE_FILENAME_CHARS.has(ch)) {
      bersih += ch;
    }
  }
  return (bersih.trim() || "berkas").slice(0, 200);
}
