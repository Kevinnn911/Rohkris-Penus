// File: shared/utils/images.ts

/**
 * Penanda unggahan lokal ("/uploads/...") vs URL eksternal.
 * Seluruh gambar publik dirender dengan elemen <img> standar tanpa proxy pengolah eksternal.
 */
export function perluTanpaOptimasi(src: string | null | undefined): boolean {
  return !src?.startsWith("/uploads/");
}
