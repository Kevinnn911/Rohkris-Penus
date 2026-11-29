// File: server/utils/uploads.ts

import { unlink } from "node:fs/promises";
import path from "node:path";

import { UPLOAD_PATH_PATTERN } from "#shared/utils/validation";
import { query } from "~~/server/utils/db";
import { getFormUploadDir, getUploadDir } from "~~/server/utils/env";

function decodeSegmentSafe(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/**
 * Memvalidasi dan menyelesaikan path berkas unggahan publik di dalam `uploadDir`.
 * Menolak segmen kosong, `.`, `..`, backslash, dotfile (`.env`), traversal ter-encode,
 * maupun jalur yang menembus ke `FORM_UPLOAD_DIR`.
 */
export function resolveSafeUploadTarget(uploadDir: string, segments: string[]): string | null {
  if (!segments.length) return null;

  const decodedSegments: string[] = [];
  for (const rawSegment of segments) {
    if (!rawSegment) return null;
    const decoded = rawSegment.includes("%") ? decodeSegmentSafe(rawSegment) : rawSegment;
    if (decoded === null || !decoded) return null;

    if (
      rawSegment === "." ||
      rawSegment === ".." ||
      rawSegment.includes("\\") ||
      rawSegment.includes("/") ||
      rawSegment.includes("\0") ||
      rawSegment.startsWith(".") ||
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("\\") ||
      decoded.includes("/") ||
      decoded.includes("\0") ||
      decoded.startsWith(".")
    ) {
      return null;
    }

    decodedSegments.push(decoded);
  }

  const root = path.resolve(uploadDir);
  const target = path.resolve(root, ...decodedSegments);
  if (!target.startsWith(root + path.sep)) {
    return null;
  }

  const formRoot = path.resolve(getFormUploadDir());
  if (target === formRoot || target.startsWith(formRoot + path.sep)) {
    return null;
  }

  return target;
}

/**
 * Menghapus berkas unggahan lokal yang sudah tidak dipakai lagi.
 *
 * Aman dipanggil dengan nilai apa pun:
 *  - URL eksternal / kosong diabaikan.
 *  - Path harus cocok dengan UPLOAD_PATH_PATTERN dan berada di dalam
 *    UPLOAD_DIR (anti path traversal).
 *  - Berkas TIDAK dihapus bila masih dirujuk konten lain (poster yang sama
 *    bisa dipakai kegiatan, berita, dan galeri sekaligus).
 * Kegagalan hanya dicatat di log; tidak pernah menggagalkan aksi admin.
 */
export async function hapusBerkasJikaTakTerpakai(
  ...urls: Array<string | null | undefined>
): Promise<void> {
  for (const url of new Set(urls)) {
    if (!url || !UPLOAD_PATH_PATTERN.test(url)) continue;

    try {
      const rujukan = await query<{ n: number }>(
        `SELECT
           (SELECT COUNT(*) FROM events      WHERE cover_image_url = ?) +
           (SELECT COUNT(*) FROM news_posts  WHERE cover_image_url = ?) +
           (SELECT COUNT(*) FROM media_items WHERE media_url = ?) AS n`,
        [url, url, url],
      );
      if (Number(rujukan[0]?.n ?? 0) > 0) continue;

      const target = resolveSafeUploadTarget(getUploadDir(), url.replace(/^\/uploads\//, "").split("/"));
      if (!target) continue;

      await unlink(target);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error("Gagal menghapus berkas unggahan:", (error as Error).message);
      }
    }
  }
}
