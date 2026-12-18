// File: shared/utils/forms/school-quota.ts

import type { StoredAnswers } from "#shared/types/forms";

/**
 * Logika murni untuk 3 Mode Pendaftaran Formulir dan Daftar / Kuota Per Sekolah.
 *
 * Aturan bisnis:
 *  - Mode "individual": pendaftar mengisi sendiri (headcount = 1). Jika kuota sekolah
 *    aktif, setiap kiriman mengurangi kuota sekolah terpilih.
 *  - Mode "collective" (PJ saja): 1 perwakilan mendaftarkan hingga N peserta. Jika daftar
 *    sekolah aktif, dropdown hanya dipakai untuk memilih asal sekolah TANPA batas kuota
 *    per sekolah (batas cukup mengikuti collectiveMaxParticipants).
 *  - Mode "both" (Keduanya): pendaftar memilih sendiri apakah daftar Perorangan atau PJ.
 *    Jika kuota sekolah aktif, baik perorangan maupun PJ sama-sama memotong sisa kuota
 *    sekolah yang dipilih agar total peserta per sekolah tidak melebihi batas.
 */

export const FORM_REGISTRATION_TYPES = ["individual", "collective", "both"] as const;
export type FormRegistrationType = (typeof FORM_REGISTRATION_TYPES)[number];

export type FormSubmissionMode = "individual" | "collective";

export type SchoolQuotaItem = {
  id: string;
  name: string;
  /** Batas maksimal total kepala peserta untuk sekolah ini. `null` = tanpa batas. */
  quota: number | null;
};

export type SchoolQuotaOption = SchoolQuotaItem & {
  used: number;
  /** Sisa kursi tersedia, atau `null` bila tanpa batas / tidak dibatasi (mode PJ saja). */
  remaining: number | null;
};

export type SelectedSchoolData = {
  id: string;
  name: string;
};

export type SchoolResponseSummary = {
  id: string;
  name: string;
  quota: number | null;
  used: number;
  remaining: number | null;
  submissions: number;
  removed?: boolean;
};

export const SCHOOL_DEFAULT_QUOTA = 5;
export const SCHOOL_MAX_ITEMS = 100;
export const SCHOOL_NAME_MAX_LENGTH = 150;
export const SCHOOL_ID_MAX_LENGTH = 32;
export const SCHOOL_QUOTA_MAX = 100000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Menentukan mode pendaftaran formulir secara kompatibel mundur
 * (bila kolom `registration_type` belum terisi pada data lama).
 */
export function resolveRegistrationType(
  rawType: string | null | undefined,
  collectiveEnabled?: boolean | number | null,
): FormRegistrationType {
  if (rawType === "individual" || rawType === "collective" || rawType === "both") {
    return rawType;
  }
  return collectiveEnabled ? "collective" : "individual";
}

/**
 * Kuota per sekolah hanya ditegakkan pada mode "individual" dan "both".
 * Pada mode "collective" (PJ saja), dropdown sekolah tetap tampil sebagai pilihan
 * asal sekolah tanpa batas kuota per sekolah.
 */
export function isSchoolQuotaEnforced(
  registrationType: FormRegistrationType,
  schoolQuotaEnabled: boolean | number | null | undefined,
): boolean {
  return Boolean(schoolQuotaEnabled) && registrationType !== "collective";
}

/**
 * Mengurai konfigurasi daftar sekolah dari kolom JSON (atau array) secara aman.
 * Menghapus entri tidak valid dan ID duplikat.
 */
export function parseSchoolQuotasConfig(raw: unknown): SchoolQuotaItem[] {
  let source: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      source = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(source)) return [];

  const seenIds = new Set<string>();
  const results: SchoolQuotaItem[] = [];

  for (const entry of source) {
    if (!isPlainObject(entry)) continue;
    const rawId = typeof entry.id === "string" ? entry.id.trim().slice(0, SCHOOL_ID_MAX_LENGTH) : "";
    const rawName =
      typeof entry.name === "string" ? entry.name.trim().slice(0, SCHOOL_NAME_MAX_LENGTH) : "";
    if (!rawId || !rawName || seenIds.has(rawId)) continue;

    let quota: number | null = null;
    if (entry.quota !== null && entry.quota !== undefined && entry.quota !== "") {
      const n = Math.floor(Number(entry.quota));
      if (Number.isFinite(n) && n >= 1) {
        quota = Math.min(SCHOOL_QUOTA_MAX, n);
      }
    }

    seenIds.add(rawId);
    results.push({ id: rawId, name: rawName, quota });
    if (results.length >= SCHOOL_MAX_ITEMS) break;
  }

  return results;
}

/**
 * Menghitung opsi dropdown sekolah beserta jumlah terpakai dan sisa kuota.
 * Ketika `enforced === false` (mode PJ saja), `remaining` selalu `null`.
 */
function isReadonlyMap(
  value: ReadonlyMap<string, number> | Record<string, number>,
): value is ReadonlyMap<string, number> {
  return value instanceof Map || typeof (value as ReadonlyMap<string, number>).get === "function";
}

export function computeSchoolOptions(
  schools: ReadonlyArray<SchoolQuotaItem>,
  usedBySchoolId: ReadonlyMap<string, number> | Record<string, number>,
  enforced: boolean,
): SchoolQuotaOption[] {
  const mapSource = isReadonlyMap(usedBySchoolId) ? usedBySchoolId : null;
  const recordSource = mapSource ? null : (usedBySchoolId as Record<string, number>);
  const getUsed = (id: string): number => {
    const raw = mapSource ? mapSource.get(id) : recordSource?.[id];
    const n = Number(raw ?? 0);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };

  return schools.map((school) => {
    const used = getUsed(school.id);
    const remaining =
      enforced && school.quota !== null ? Math.max(0, school.quota - used) : null;
    return {
      id: school.id,
      name: school.name,
      quota: school.quota,
      used,
      remaining,
    };
  });
}

/**
 * Bernilai true apabila kuota sekolah ditegakkan, daftar sekolah tidak kosong,
 * seluruh sekolah memiliki batas angka (tidak ada yang tanpa batas), dan seluruhnya
 * sudah mencapai sisa 0.
 */
export function areAllSchoolsFull(
  schools: ReadonlyArray<SchoolQuotaItem>,
  usedBySchoolId: ReadonlyMap<string, number> | Record<string, number>,
  enforced: boolean,
): boolean {
  if (!enforced || schools.length === 0) return false;
  const options = computeSchoolOptions(schools, usedBySchoolId, true);
  return options.every((opt) => opt.remaining !== null && opt.remaining <= 0);
}

/** Memvalidasi pilihan `schoolId` terhadap daftar sekolah aktif. */
export function validateSchoolSelection(
  rawSchoolId: unknown,
  schools: ReadonlyArray<SchoolQuotaItem>,
): { ok: true; school: SchoolQuotaItem } | { ok: false; message: string } {
  const cleanId = typeof rawSchoolId === "string" ? rawSchoolId.trim() : "";
  if (!cleanId) {
    return { ok: false, message: "Pilih asal sekolah terlebih dahulu." };
  }
  const found = schools.find((s) => s.id === cleanId);
  if (!found) {
    return { ok: false, message: "Pilihan asal sekolah tidak valid atau sudah diperbarui panitia." };
  }
  return { ok: true, school: found };
}

/** Membaca objek `_school` tersimpan di `answers` secara aman. */
export function readSchoolFromAnswers(answers: StoredAnswers): SelectedSchoolData | null {
  const raw = answers._school;
  if (!isPlainObject(raw)) return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return null;
  return {
    id: id || "legacy",
    name: name.slice(0, SCHOOL_NAME_MAX_LENGTH),
  };
}

/** Membuat ID unik stabil untuk baris sekolah baru di builder admin. */
export function makeSchoolId(usedIds: ReadonlySet<string>): string {
  for (let i = 0; i < 20; i += 1) {
    const rand = Math.random().toString(36).slice(2, 8);
    const candidate = `sch_${Date.now().toString(36).slice(-4)}${rand}`.slice(
      0,
      SCHOOL_ID_MAX_LENGTH,
    );
    if (!usedIds.has(candidate)) return candidate;
  }
  return `sch_${Date.now().toString(36)}`.slice(0, SCHOOL_ID_MAX_LENGTH);
}
