// File: server/routes/uploads/[...path].get.ts

import { readFile, stat } from "node:fs/promises";

import {
  defineEventHandler,
  getRouterParam,
  setResponseHeader,
  setResponseHeaders,
  setResponseStatus,
  type H3Event,
} from "h3";

import { detectImageType } from "#shared/utils/validation";
import { getUploadDir } from "~~/server/utils/env";
import { resolveSafeUploadTarget } from "~~/server/utils/uploads";

/**
 * Menyajikan berkas unggahan admin dari UPLOAD_DIR di "/uploads/...".
 *
 * Keamanan:
 *  - Path dinormalisasi lewat resolveSafeUploadTarget() dan WAJIB berada di dalam
 *    UPLOAD_DIR (anti "../", backslash, dotfile, serta terisolasi dari FORM_UPLOAD_DIR).
 *  - Hanya gambar yang lolos pemeriksaan magic bytes yang disajikan, dengan
 *    Content-Type dari isi berkas, header nosniff, dan CSP sandbox.
 */

const MAX_BYTES = 10 * 1024 * 1024;

function sendNotFound(event: H3Event): string {
  setResponseStatus(event, 404);
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
  return "Tidak ditemukan";
}

export default defineEventHandler(async (event) => {
  const rawPath = getRouterParam(event, "path") ?? "";
  const segments = rawPath ? rawPath.split("/") : [];
  const target = resolveSafeUploadTarget(getUploadDir(), segments);
  if (!target) {
    return sendNotFound(event);
  }

  try {
    const info = await stat(target);
    if (!info.isFile() || info.size > MAX_BYTES) {
      return sendNotFound(event);
    }

    const isi = await readFile(target);
    const jenis = detectImageType(isi);
    if (!jenis) {
      return sendNotFound(event);
    }

    setResponseStatus(event, 200);
    setResponseHeaders(event, {
      "Content-Type": jenis.mime,
      "Content-Length": String(isi.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    return new Uint8Array(isi);
  } catch {
    return sendNotFound(event);
  }
});
