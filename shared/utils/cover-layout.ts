// File: shared/utils/cover-layout.ts

/**
 * Pengaturan tata letak foto sampul (Poster Kegiatan & Sampul Berita).
 *
 * Mendukung dua mode tampilan:
 *  - "cover"   : mengisi penuh bingkai dengan posisi fokus (posX, posY) dan zoom (100..200%).
 *  - "contain" : menampilkan 100% isi foto/poster tanpa terpotong di atas latar blur halus.
 */

export const COVER_LAYOUT_FITS = ["cover", "contain"] as const;
export type CoverLayoutFit = (typeof COVER_LAYOUT_FITS)[number];

export type CoverImageLayout = {
  fit: CoverLayoutFit;
  /** Titik fokus horizontal dalam persen (0 = kiri, 50 = tengah, 100 = kanan). */
  posX: number;
  /** Titik fokus vertikal dalam persen (0 = atas, 50 = tengah, 100 = bawah). */
  posY: number;
  /** Skala perbesaran persen (100..200) khusus pada mode "cover". */
  zoom: number;
};

export const DEFAULT_COVER_LAYOUT: CoverImageLayout = {
  fit: "cover",
  posX: 50,
  posY: 50,
  zoom: 100,
};

export const COVER_FOCUS_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  posX: number;
  posY: number;
}> = [
  { id: "top", label: "Atas", posX: 50, posY: 12 },
  { id: "center", label: "Tengah", posX: 50, posY: 50 },
  { id: "bottom", label: "Bawah", posX: 50, posY: 88 },
  { id: "left", label: "Kiri", posX: 15, posY: 50 },
  { id: "right", label: "Kanan", posX: 85, posY: 50 },
];

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function isDefaultCoverLayout(layout: CoverImageLayout): boolean {
  return (
    layout.fit === DEFAULT_COVER_LAYOUT.fit &&
    layout.posX === DEFAULT_COVER_LAYOUT.posX &&
    layout.posY === DEFAULT_COVER_LAYOUT.posY &&
    layout.zoom === DEFAULT_COVER_LAYOUT.zoom
  );
}

/** Mengurai string JSON / objek `cover_image_layout` menjadi objek yang selalu valid. */
export function parseCoverImageLayout(raw: unknown): CoverImageLayout {
  let source: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return { ...DEFAULT_COVER_LAYOUT };
    try {
      source = JSON.parse(trimmed);
    } catch {
      return { ...DEFAULT_COVER_LAYOUT };
    }
  }
  if (typeof source !== "object" || source === null || Array.isArray(source)) {
    return { ...DEFAULT_COVER_LAYOUT };
  }

  const obj = source as Record<string, unknown>;
  const fit: CoverLayoutFit = obj.fit === "contain" ? "contain" : "cover";
  const posX = clampInt(obj.posX, 0, 100, DEFAULT_COVER_LAYOUT.posX);
  const posY = clampInt(obj.posY, 0, 100, DEFAULT_COVER_LAYOUT.posY);
  const zoom = clampInt(obj.zoom, 100, 200, DEFAULT_COVER_LAYOUT.zoom);

  return { fit, posX, posY, zoom };
}

/**
 * Mengubah tata letak menjadi JSON ringkas untuk disimpan ke database.
 * Mengembalikan `null` bila sama dengan bawaan agar kolom tetap bersih.
 */
export function serializeCoverImageLayout(raw: unknown): string | null {
  const normalized = parseCoverImageLayout(raw);
  if (isDefaultCoverLayout(normalized)) return null;
  return JSON.stringify(normalized);
}

/** Menghasilkan inline CSS style untuk elemen `<img>` utama. */
export function coverImageStyle(layout: CoverImageLayout): Record<string, string> {
  if (layout.fit === "contain") {
    return {};
  }
  const pos = `${layout.posX}% ${layout.posY}%`;
  const style: Record<string, string> = {
    objectPosition: pos,
  };
  if (layout.zoom > 100) {
    style.transform = `scale(${Number((layout.zoom / 100).toFixed(2))})`;
    style.transformOrigin = pos;
  }
  return style;
}
