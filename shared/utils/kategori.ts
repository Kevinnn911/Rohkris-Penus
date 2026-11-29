// File: shared/utils/kategori.ts

import type { EventCategory } from "#shared/types/db";
import type { TagTone, UiIconName } from "#shared/types/ui";

export type CategoryInfo = {
  icon: UiIconName;
  deskripsi: string;
};

/** Tampilan tiap kategori kegiatan: ikon garis dan deskripsi singkat. */
export const KATEGORI_INFO: Record<EventCategory, CategoryInfo> = {
  "Ibadah Rutin": { icon: "church", deskripsi: "Ibadah mingguan bersama" },
  Natal: { icon: "tree", deskripsi: "Perayaan kelahiran Kristus" },
  Paskah: { icon: "sunrise", deskripsi: "Perayaan kebangkitan" },
  Persekutuan: { icon: "users", deskripsi: "Doa & sharing kelompok" },
  Retreat: { icon: "mountain", deskripsi: "Menyepi & bertumbuh" },
  Pelayanan: { icon: "hand-heart", deskripsi: "Melayani di sekolah" },
  "Aksi Sosial": { icon: "heart", deskripsi: "Berbagi kasih ke sesama" },
  Lainnya: { icon: "compass", deskripsi: "Kegiatan lainnya" },
};

export function getCategoryInfo(category: string): CategoryInfo {
  return KATEGORI_INFO[category as EventCategory] ?? KATEGORI_INFO.Lainnya;
}

export const TAG_TONE_CLASSES: Record<TagTone, string> = {
  kuning: "bg-gold-100 text-gold-700",
  merah: "bg-danger-50 text-danger-700",
  hijau: "bg-sage-100 text-sage-700",
  biru: "bg-info-50 text-info-700",
};
