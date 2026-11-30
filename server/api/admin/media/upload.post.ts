// File: server/api/admin/media/upload.post.ts

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { defineEventHandler } from "h3";

import {
  UPLOAD_LIMITS,
  detectImageType,
  safeFileName,
  validateUploadFile,
} from "#shared/utils/validation";
import { gagal, sukses } from "~~/server/utils/action-helpers";
import { assertSameOrigin } from "~~/server/utils/auth/csrf";
import { requireAdminForApi } from "~~/server/utils/auth/guard";
import { newId } from "~~/server/utils/db";
import { getUploadDir } from "~~/server/utils/env";
import { parseMultipartToFormData } from "~~/server/utils/http";

export default defineEventHandler(async (event) => {
  assertSameOrigin(event);
  await requireAdminForApi(event);

  const formData = await parseMultipartToFormData(event, UPLOAD_LIMITS.maxBytes);
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return gagal("Pilih berkas gambar terlebih dahulu.");
  }

  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return gagal("Ukuran berkas maksimal 5 MB.");
  }
  if (file.type) {
    const cek = validateUploadFile({ type: file.type, size: file.size });
    if (!cek.ok) return gagal(cek.message);
  }

  const isi = Buffer.from(await file.arrayBuffer());
  const jenis = detectImageType(isi);
  if (!jenis) {
    return gagal("Isi berkas bukan gambar JPG, PNG, WebP, atau AVIF yang valid.");
  }

  const suffix = `${Date.now().toString(36)}-${newId().slice(0, 8)}`;
  const namaDasar = safeFileName(file.name, suffix).replace(/\.[a-z0-9]+$/, "");
  const namaAman = `${namaDasar}.${jenis.ext}`;

  const sekarang = new Date();
  const subfolder = `${sekarang.getUTCFullYear()}/${String(sekarang.getUTCMonth() + 1).padStart(2, "0")}`;
  const folder = path.join(getUploadDir(), subfolder);

  try {
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, namaAman), isi, { flag: "wx" });
  } catch (error) {
    console.error("Gagal menyimpan unggahan:", (error as Error).message);
    return gagal("Berkas gagal diunggah. Periksa izin folder unggahan di hosting.");
  }

  return sukses(`/uploads/${subfolder}/${namaAman}`);
});
