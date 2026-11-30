// File: server/utils/tickets/png.ts

import { deflateSync, inflateSync } from "node:zlib";

import { generateBarcodeBars } from "#shared/utils/tickets/visual";

/**
 * Encoder & Decoder PNG RGBA murni berbasis modul bawaan Node.js (node:zlib) tanpa binary native.
 * Aman dijalankan di Windows lokal maupun Linux VPS (Node.js >= 20.19).
 */

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(typeAscii: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(typeAscii, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Mengenkode piksel RGBA 8-bit menjadi Buffer berkas PNG standar RFC 2083.
 */
export function encodeRgbaToPng(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): Buffer {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  if (rgba.length < w * h * 4) {
    throw new Error("Ukuran buffer RGBA tidak mencukupi dimensi gambar PNG.");
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // Bit depth 8
  ihdr[9] = 6; // Color type 6 = RGBA
  ihdr[10] = 0; // Compression deflate
  ihdr[11] = 0; // Filter standard
  ihdr[12] = 0; // Non-interlaced

  const rowStride = w * 4;
  const rawScanlines = Buffer.alloc(h * (1 + rowStride));
  for (let y = 0; y < h; y += 1) {
    const outOffset = y * (1 + rowStride);
    rawScanlines[outOffset] = 0; // Filter None
    const srcOffset = y * rowStride;
    for (let i = 0; i < rowStride; i += 1) {
      rawScanlines[outOffset + 1 + i] = rgba[srcOffset + i]!;
    }
  }

  const compressed = deflateSync(rawScanlines, { level: 6 });

  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Mendekode berkas PNG non-interlaced standar RFC 2083 (RGBA, RGB, Grayscale, Indexed Palette)
 * menjadi buffer piksel RGBA 8-bit murni menggunakan node:zlib inflateSync.
 */
export function decodePngToRgba(pngBytes: Uint8Array): {
  width: number;
  height: number;
  rgba: Uint8Array;
} {
  const buf = Buffer.from(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Berkas bukan format PNG yang valid.");
  }

  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  let interlace = 0;
  let palette: Buffer | null = null;
  let trns: Buffer | null = null;
  const idatParts: Buffer[] = [];

  let offset = 8;
  while (offset + 8 <= buf.length) {
    const chunkLen = buf.readUInt32BE(offset);
    const chunkType = buf.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLen;
    if (dataEnd + 4 > buf.length) break;

    const chunkData = buf.subarray(dataStart, dataEnd);
    if (chunkType === "IHDR") {
      if (chunkData.length !== 13) {
        throw new Error("Chunk IHDR PNG tidak valid.");
      }
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8]!;
      colorType = chunkData[9]!;
      interlace = chunkData[12]!;
    } else if (chunkType === "PLTE") {
      palette = chunkData;
    } else if (chunkType === "tRNS") {
      trns = chunkData;
    } else if (chunkType === "IDAT") {
      idatParts.push(chunkData);
    } else if (chunkType === "IEND") {
      break;
    }

    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0 || idatParts.length === 0) {
    throw new Error("Header atau data IDAT PNG tidak lengkap.");
  }
  const MAX_PNG_DIM = 8192;
  const MAX_PNG_PIXELS = 25_000_000;
  if (width > MAX_PNG_DIM || height > MAX_PNG_DIM || width * height > MAX_PNG_PIXELS) {
    throw new Error("Dimensi gambar PNG melebihi batas aman server.");
  }
  if (interlace !== 0) {
    throw new Error("PNG interlaced (Adam7) tidak didukung.");
  }

  const channelsMap: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsMap[colorType];
  if (!channels) {
    throw new Error(`Tipe warna PNG tidak didukung: ${colorType}`);
  }

  const bpp = Math.max(1, Math.ceil((channels * bitDepth) / 8));
  const rowBytes = Math.ceil((width * channels * bitDepth) / 8);
  const expectedInflatedBytes = height * (1 + rowBytes);
  const MAX_INFLATED_BYTES = 128 * 1024 * 1024;
  if (expectedInflatedBytes <= 0 || expectedInflatedBytes > MAX_INFLATED_BYTES) {
    throw new Error("Ukuran dekompresi PNG melebihi batas aman server.");
  }
  const inflated = inflateSync(Buffer.concat(idatParts), {
    maxOutputLength: expectedInflatedBytes + 1024,
  });
  if (inflated.length < expectedInflatedBytes) {
    throw new Error("Data kompresi PNG terpotong.");
  }

  const unfiltered = new Uint8Array(height * rowBytes);
  let prevRow = new Uint8Array(rowBytes);

  for (let y = 0; y < height; y += 1) {
    const inStart = y * (1 + rowBytes);
    const filterType = inflated[inStart]!;
    const curRow = unfiltered.subarray(y * rowBytes, (y + 1) * rowBytes);

    for (let i = 0; i < rowBytes; i += 1) {
      const raw = inflated[inStart + 1 + i]!;
      const left = i >= bpp ? curRow[i - bpp]! : 0;
      const up = prevRow[i]!;
      const upLeft = i >= bpp ? prevRow[i - bpp]! : 0;

      switch (filterType) {
        case 0:
          curRow[i] = raw;
          break;
        case 1:
          curRow[i] = (raw + left) & 0xff;
          break;
        case 2:
          curRow[i] = (raw + up) & 0xff;
          break;
        case 3:
          curRow[i] = (raw + ((left + up) >>> 1)) & 0xff;
          break;
        case 4:
          curRow[i] = (raw + paethPredictor(left, up, upLeft)) & 0xff;
          break;
        default:
          throw new Error(`Filter baris PNG tidak dikenal: ${filterType}`);
      }
    }
    prevRow = curRow;
  }

  const rgba = new Uint8Array(width * height * 4);

  if (colorType === 6 && bitDepth === 8) {
    rgba.set(unfiltered);
    return { width, height, rgba };
  }

  for (let y = 0; y < height; y += 1) {
    const row = unfiltered.subarray(y * rowBytes, (y + 1) * rowBytes);
    for (let x = 0; x < width; x += 1) {
      const outIdx = (y * width + x) * 4;
      if (colorType === 2 && bitDepth === 8) {
        const s = x * 3;
        rgba[outIdx] = row[s]!;
        rgba[outIdx + 1] = row[s + 1]!;
        rgba[outIdx + 2] = row[s + 2]!;
        rgba[outIdx + 3] = 255;
      } else if (colorType === 6 && bitDepth === 16) {
        const s = x * 8;
        rgba[outIdx] = row[s]!;
        rgba[outIdx + 1] = row[s + 2]!;
        rgba[outIdx + 2] = row[s + 4]!;
        rgba[outIdx + 3] = row[s + 6]!;
      } else if (colorType === 2 && bitDepth === 16) {
        const s = x * 6;
        rgba[outIdx] = row[s]!;
        rgba[outIdx + 1] = row[s + 2]!;
        rgba[outIdx + 2] = row[s + 4]!;
        rgba[outIdx + 3] = 255;
      } else if (colorType === 0) {
        let gray = 0;
        if (bitDepth === 8) gray = row[x]!;
        else if (bitDepth === 16) gray = row[x * 2]!;
        else {
          const pixelsPerByte = 8 / bitDepth;
          const byteVal = row[Math.floor(x / pixelsPerByte)]!;
          const shift = 8 - bitDepth * ((x % pixelsPerByte) + 1);
          const mask = (1 << bitDepth) - 1;
          const sample = (byteVal >>> shift) & mask;
          gray = Math.round((sample * 255) / mask);
        }
        rgba[outIdx] = gray;
        rgba[outIdx + 1] = gray;
        rgba[outIdx + 2] = gray;
        rgba[outIdx + 3] = 255;
      } else if (colorType === 4) {
        const step = bitDepth === 16 ? 4 : 2;
        const s = x * step;
        const gray = row[s]!;
        const alpha = row[s + (bitDepth === 16 ? 2 : 1)]!;
        rgba[outIdx] = gray;
        rgba[outIdx + 1] = gray;
        rgba[outIdx + 2] = gray;
        rgba[outIdx + 3] = alpha;
      } else if (colorType === 3 && palette) {
        let palIdx = 0;
        if (bitDepth === 8) {
          palIdx = row[x]!;
        } else {
          const pixelsPerByte = 8 / bitDepth;
          const byteVal = row[Math.floor(x / pixelsPerByte)]!;
          const shift = 8 - bitDepth * ((x % pixelsPerByte) + 1);
          const mask = (1 << bitDepth) - 1;
          palIdx = (byteVal >>> shift) & mask;
        }
        const pOff = palIdx * 3;
        rgba[outIdx] = palette[pOff] ?? 0;
        rgba[outIdx + 1] = palette[pOff + 1] ?? 0;
        rgba[outIdx + 2] = palette[pOff + 2] ?? 0;
        rgba[outIdx + 3] = trns && palIdx < trns.length ? trns[palIdx]! : 255;
      }
    }
  }

  return { width, height, rgba };
}

/**
 * Merender gambar PNG tajam Barcode 1D ISO Code-128B (termasuk quiet zone)
 * untuk disematkan sebagai inline CID pada email tiket.
 */
export function renderBarcode1dPng(
  ticketCode: string,
  options?: { modulePx?: number; height?: number },
): Buffer {
  const segments = generateBarcodeBars(ticketCode);
  const totalModules = segments.reduce((sum, seg) => sum + seg.weight, 0);
  const modulePx = Math.max(2, Math.floor(options?.modulePx ?? 2));
  const width = totalModules * modulePx;
  const height = Math.max(48, Math.floor(options?.height ?? 84));
  const padY = 6;

  const rgba = new Uint8Array(width * height * 4);
  rgba.fill(255); // Latar putih penuh (#ffffff, alpha 255)

  let cursorX = 0;
  for (const seg of segments) {
    const segWidthPx = seg.weight * modulePx;
    if (seg.dark) {
      for (let y = padY; y < height - padY; y += 1) {
        let idx = (y * width + cursorX) * 4;
        for (let x = 0; x < segWidthPx; x += 1) {
          rgba[idx] = 13; // #0d0d0f
          rgba[idx + 1] = 13;
          rgba[idx + 2] = 15;
          rgba[idx + 3] = 255;
          idx += 4;
        }
      }
    }
    cursorX += segWidthPx;
  }

  return encodeRgbaToPng(rgba, width, height);
}

type RgbColor = readonly [number, number, number];

const INK: RgbColor = [13, 13, 15];
const WHITE: RgbColor = [255, 255, 255];
const LAVENDER: RgbColor = [196, 181, 253];
const SKY: RgbColor = [125, 211, 252];
const GOLD: RgbColor = [246, 240, 106];
const MINT: RgbColor = [74, 222, 128];
const ORANGE: RgbColor = [251, 146, 60];
const PINK: RgbColor = [244, 114, 182];

function blendPixel(
  rgba: Uint8Array,
  width: number,
  x: number,
  y: number,
  color: RgbColor,
  alpha: number,
): void {
  if (alpha <= 0) return;
  const a = alpha >= 1 ? 1 : alpha;
  const idx = (y * width + x) * 4;
  const inv = 1 - a;
  rgba[idx] = Math.round(color[0] * a + rgba[idx]! * inv);
  rgba[idx + 1] = Math.round(color[1] * a + rgba[idx + 1]! * inv);
  rgba[idx + 2] = Math.round(color[2] * a + rgba[idx + 2]! * inv);
  rgba[idx + 3] = 255;
}

function fillStrokedCircle(
  rgba: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  fill: RgbColor,
  strokeWidth = 3,
): void {
  const outer = radius + strokeWidth * 0.5 + 1;
  const minX = Math.max(0, Math.floor(cx - outer));
  const maxX = Math.min(width - 1, Math.ceil(cx + outer));
  const minY = Math.max(0, Math.floor(cy - outer));
  const maxY = Math.min(height - 1, Math.ceil(cy + outer));

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const fillAlpha = Math.max(0, Math.min(1, radius - dist + 0.5));
      if (fillAlpha > 0) {
        blendPixel(rgba, width, x, y, fill, fillAlpha);
      }
      const strokeDist = Math.abs(dist - radius);
      const strokeAlpha = Math.max(0, Math.min(1, strokeWidth * 0.5 - strokeDist + 0.5));
      if (strokeAlpha > 0) {
        blendPixel(rgba, width, x, y, INK, strokeAlpha);
      }
    }
  }
}

function drawTiltedKeycard(
  rgba: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  angleDeg: number,
): void {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(-rad);
  const sin = Math.sin(-rad);
  const bound = Math.hypot(halfW, halfH) + 6;
  const minX = Math.max(0, Math.floor(cx - bound));
  const maxX = Math.min(width - 1, Math.ceil(cx + bound));
  const minY = Math.max(0, Math.floor(cy - bound));
  const maxY = Math.min(height - 1, Math.ceil(cy + bound));
  const cornerR = 9;
  const strokeW = 3;

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      const qx = Math.abs(lx) - (halfW - cornerR);
      const qy = Math.abs(ly) - (halfH - cornerR);
      const sdf =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        cornerR;

      const fillAlpha = Math.max(0, Math.min(1, -sdf + 0.5));
      if (fillAlpha > 0) {
        const isBlackKey =
          ly < 4 &&
          ((lx >= -38 && lx <= -27) ||
            (lx >= -19 && lx <= -8) ||
            (lx >= 6 && lx <= 17) ||
            (lx >= 25 && lx <= 35));
        blendPixel(rgba, width, x, y, isBlackKey ? INK : WHITE, fillAlpha);
      }

      const strokeAlpha = Math.max(0, Math.min(1, strokeW * 0.5 - Math.abs(sdf) + 0.5));
      if (strokeAlpha > 0) {
        blendPixel(rgba, width, x, y, INK, strokeAlpha);
      }
    }
  }
}

/**
 * Merender strip ilustrasi pop-editorial vertikal lengkap dengan tepi awan putih
 * bergaris hitam tegas agar kartu tiket di Email serasi dengan Web & PNG.
 */
export function renderPopArtStripPng(width = 140, height = 360): Buffer {
  const w = Math.max(64, Math.floor(width));
  const h = Math.max(120, Math.floor(height));
  const rgba = new Uint8Array(w * h * 4);

  // 1. Dasar lavender (#c4b5fd)
  for (let i = 0; i < w * h * 4; i += 4) {
    rgba[i] = LAVENDER[0];
    rgba[i + 1] = LAVENDER[1];
    rgba[i + 2] = LAVENDER[2];
    rgba[i + 3] = 255;
  }

  // 2. Elemen geometris pop-editorial
  fillStrokedCircle(rgba, w, h, w * 0.76, h * 0.13, w * 0.34, SKY, 3);
  fillStrokedCircle(rgba, w, h, w * 0.56, h * 0.28, w * 0.28, GOLD, 3);
  fillStrokedCircle(rgba, w, h, w * 0.78, h * 0.47, w * 0.36, MINT, 3);
  drawTiltedKeycard(rgba, w, h, w * 0.65, h * 0.64, 52, 27, 22);
  fillStrokedCircle(rgba, w, h, w * 0.48, h * 0.81, w * 0.34, ORANGE, 3);
  fillStrokedCircle(rgba, w, h, w * 0.84, h * 0.91, w * 0.3, PINK, 3);
  fillStrokedCircle(rgba, w, h, w * 0.68, h * 0.5, 13, WHITE, 2.8);

  // Palang salib kecil di dalam lencana putih tengah
  const crossCx = Math.round(w * 0.68);
  const crossCy = Math.round(h * 0.5);
  for (let y = crossCy - 7; y <= crossCy + 7; y += 1) {
    for (let x = crossCx - 1; x <= crossCx + 1; x += 1) {
      if (x >= 0 && x < w && y >= 0 && y < h) blendPixel(rgba, w, x, y, INK, 1);
    }
  }
  for (let x = crossCx - 7; x <= crossCx + 7; x += 1) {
    for (let y = crossCy - 1; y <= crossCy + 1; y += 1) {
      if (x >= 0 && x < w && y >= 0 && y < h) blendPixel(rgba, w, x, y, INK, 1);
    }
  }

  // 3. Tepi lekukan awan putih di sisi kiri strip (menyatukan kolom teks putih ke strip)
  const waves = 5;
  for (let y = 0; y < h; y += 1) {
    const t = (y / h) * waves;
    const local = t - Math.floor(t);
    const arch = Math.sin(local * Math.PI);
    const cloudEdgeX = 10 + arch * 24;

    for (let x = 0; x < Math.min(w, Math.ceil(cloudEdgeX + 4)); x += 1) {
      const px = x + 0.5;
      const whiteAlpha = Math.max(0, Math.min(1, cloudEdgeX - px + 0.5));
      if (whiteAlpha > 0) {
        blendPixel(rgba, w, x, y, WHITE, whiteAlpha);
      }
      const edgeDist = Math.abs(px - cloudEdgeX);
      const strokeAlpha = Math.max(0, Math.min(1, 1.6 - edgeDist + 0.5));
      if (strokeAlpha > 0) {
        blendPixel(rgba, w, x, y, INK, strokeAlpha);
      }
    }
  }

  return encodeRgbaToPng(rgba, w, h);
}
