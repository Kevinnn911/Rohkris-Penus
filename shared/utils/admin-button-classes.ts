// File: shared/utils/admin-button-classes.ts

import { cn } from "#shared/utils/cn";

/**
 * Gaya tombol aksi ringkas panel admin (baris tabel / kartu).
 *
 * Varian "danger" dibuat lembut (teks merah di atas putih) agar daftar
 * tidak dipenuhi blok merah; tombol konfirmasi di dialog tetap merah penuh.
 */
export type VarianTombol = "primary" | "secondary" | "danger";

const kelasVarianKecil: Record<VarianTombol, string> = {
  primary: "bg-navy-950 text-white hover:bg-navy-800",
  secondary:
    "bg-white text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:ring-navy-300",
  danger:
    "bg-white text-danger-700 ring-1 ring-inset ring-danger-600/25 hover:bg-danger-50 hover:ring-danger-600/45",
};

const kelasDasarKecil =
  "pressable inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full font-medium " +
  "disabled:cursor-not-allowed disabled:opacity-60 " +
  "[&>svg]:size-4 [&>svg]:shrink-0";

/** Tombol pill kecil berteks (tinggi 44px - target sentuh nyaman). */
export function kelasTombolKecil(variant: VarianTombol = "secondary", className?: string): string {
  return cn(
    kelasDasarKecil,
    "min-h-11 gap-1.5 px-4 py-2 text-[0.8125rem]",
    kelasVarianKecil[variant],
    className,
  );
}

/** Tombol bulat ikon saja (44px) - label wajib disediakan lewat teks sr-only. */
export function kelasTombolBulat(variant: VarianTombol = "secondary", className?: string): string {
  return cn(kelasDasarKecil, "size-11", kelasVarianKecil[variant], className);
}
