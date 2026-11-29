// File: shared/utils/forms/file-ui.ts

import type { FileKind } from "#shared/types/forms";

/** Atribut `accept` untuk <input type="file"> sesuai jenis yang diizinkan. */
export function acceptAttribute(kinds: readonly FileKind[]): string {
  const peta: Record<FileKind, string[]> = {
    image: [".jpg", ".jpeg", ".png", ".webp", ".avif"],
    pdf: [".pdf"],
    document: [".docx"],
    spreadsheet: [".xlsx"],
    presentation: [".pptx"],
  };
  return kinds.flatMap((k) => peta[k]).join(",");
}

export const FILE_KIND_LABEL: Record<FileKind, string> = {
  image: "Gambar (JPG, PNG, WebP)",
  pdf: "PDF",
  document: "Dokumen Word (.docx)",
  spreadsheet: "Spreadsheet Excel (.xlsx)",
  presentation: "Presentasi PowerPoint (.pptx)",
};

/** Ukuran berkas yang terbaca: "1,2 MB". */
export function formatUkuran(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}
