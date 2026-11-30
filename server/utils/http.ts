// File: server/utils/http.ts

import {
  createError,
  getRequestHeader,
  readBody,
  readMultipartFormData,
  type H3Event,
} from "h3";

import { UPLOAD_LIMITS } from "#shared/utils/validation";

export interface MultipartPart {
  name?: string;
  filename?: string;
  type?: string;
  data: Uint8Array;
}

const DEFAULT_MULTIPART_MAX_BYTES = UPLOAD_LIMITS.maxBytes;
const MULTIPART_HEADER_OVERHEAD_BYTES = 512 * 1024;

/**
 * Mengubah array bagian multipart menjadi `FormData` berisi string dan `File`,
 * sekaligus menolak payload melebihi `maxTotalBytes` dengan HTTP 413.
 */
export function buildFormDataFromParts(
  parts: readonly MultipartPart[] | undefined,
  maxTotalBytes = DEFAULT_MULTIPART_MAX_BYTES,
): FormData {
  const formData = new FormData();
  if (!parts || parts.length === 0) return formData;

  let totalBytes = 0;
  const decoder = new TextDecoder("utf-8");

  for (const part of parts) {
    totalBytes += part.data.byteLength;
    if (totalBytes > maxTotalBytes) {
      throw createError({
        statusCode: 413,
        statusMessage: "Ukuran berkas melebihi batas",
      });
    }

    if (!part.name) continue;

    if (part.filename !== undefined) {
      const file = new File([new Uint8Array(part.data)], part.filename, {
        type: part.type || "application/octet-stream",
      });
      formData.append(part.name, file);
    } else {
      formData.append(part.name, decoder.decode(part.data));
    }
  }

  return formData;
}

/**
 * Membaca body `multipart/form-data` dari `H3Event` menjadi `FormData`.
 */
export async function parseMultipartToFormData(
  event: H3Event,
  maxTotalBytes = DEFAULT_MULTIPART_MAX_BYTES,
): Promise<FormData> {
  const maxAllowedStreamBytes = maxTotalBytes + MULTIPART_HEADER_OVERHEAD_BYTES;
  const rawLength = getRequestHeader(event, "content-length");
  if (rawLength) {
    const contentLength = Number(rawLength);
    if (Number.isFinite(contentLength) && contentLength > maxAllowedStreamBytes) {
      throw createError({
        statusCode: 413,
        statusMessage: "Ukuran berkas melebihi batas",
      });
    }
  }

  // Jaga batas aliran (streaming) untuk Transfer-Encoding: chunked agar body besar
  // tidak pernah dibuffer penuh ke RAM sebelum ditolak.
  let streamedBytes = 0;
  let exceededStream = false;
  const req = event.node?.req;
  const onData = (chunk: Buffer | Uint8Array | string) => {
    streamedBytes += typeof chunk === "string" ? Buffer.byteLength(chunk) : chunk.byteLength;
    if (streamedBytes > maxAllowedStreamBytes && !exceededStream) {
      exceededStream = true;
      req?.destroy(new Error("MULTIPART_LIMIT_EXCEEDED"));
    }
  };
  req?.on("data", onData);

  try {
    const parts = await readMultipartFormData(event);
    if (exceededStream) {
      throw createError({
        statusCode: 413,
        statusMessage: "Ukuran berkas melebihi batas",
      });
    }
    return buildFormDataFromParts(parts, maxTotalBytes);
  } catch (err) {
    if (exceededStream) {
      throw createError({
        statusCode: 413,
        statusMessage: "Ukuran berkas melebihi batas",
      });
    }
    throw err;
  } finally {
    req?.off("data", onData);
  }
}

/**
 * Membaca body JSON, x-www-form-urlencoded, atau multipart/form-data menjadi objek.
 */
export async function parseJsonOrFormBody<T = Record<string, unknown>>(event: H3Event): Promise<T> {
  const contentType = getRequestHeader(event, "content-type")?.toLowerCase() ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await parseMultipartToFormData(event);
    const out: Record<string, unknown> = {};
    for (const [key, value] of formData.entries()) {
      if (key in out) {
        const existing = out[key];
        out[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
      } else {
        out[key] = value;
      }
    }
    return out as T;
  }

  const body = await readBody<unknown>(event).catch(() => undefined);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {} as T;
  }
  return body as T;
}

/**
 * Mengonversi body permintaan (multipart, JSON, atau urlencoded) menjadi `FormData`.
 */
export async function parseRequestToFormData(
  event: H3Event,
  maxTotalBytes = DEFAULT_MULTIPART_MAX_BYTES,
): Promise<FormData> {
  const contentType = getRequestHeader(event, "content-type")?.toLowerCase() ?? "";
  if (contentType.includes("multipart/form-data")) {
    return parseMultipartToFormData(event, maxTotalBytes);
  }

  const raw = await parseJsonOrFormBody<Record<string, unknown>>(event);
  const formData = new FormData();
  for (const [key, val] of Object.entries(raw)) {
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      for (const item of val) {
        if (item !== undefined && item !== null) {
          formData.append(key, typeof item === "string" ? item : JSON.stringify(item));
        }
      }
    } else if (typeof val === "object") {
      formData.append(key, JSON.stringify(val));
    } else {
      formData.append(key, String(val));
    }
  }
  return formData;
}

export function readBodyString(record: Record<string, unknown>, key: string, fallback = ""): string {
  const value = record[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

export function readBodyBoolean(record: Record<string, unknown>, key: string): boolean {
  const value = record[key];
  return value === true || value === "on" || value === "true" || value === 1 || value === "1";
}
