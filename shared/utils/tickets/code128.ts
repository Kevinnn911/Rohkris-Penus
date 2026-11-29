// File: shared/utils/tickets/code128.ts

/**
 * Encoder & Decoder murni ISO/IEC 15417 Code-128 (Code Set B) tanpa dependensi eksternal.
 *
 * Digunakan untuk:
 * 1. Menghasilkan pola batang 1D Barcode standar industri (lengkap dengan Start B,
 *    Checksum Modulo-103, Stop 13-modul, dan Quiet Zone 10-modul) pada Web SVG,
 *    unduhan Canvas PNG, serta gambar inline CID Email.
 * 2. Memindai (decode) 1D Barcode secara langsung dari frame kamera / gambar unggahan
 *    pada semua orientasi (0, 90, 180, 270 derajat) di browser laptop maupun ponsel.
 */

export type Code128Segment = {
  dark: boolean;
  weight: number;
};

/**
 * Tabel standar 107 simbol ISO/IEC 15417 Code-128 (indeks 0..106).
 * Indeks 0..105 memiliki 6 elemen bergantian (bar-space-bar-space-bar-space, total 11 modul).
 * Indeks 106 (STOP) memiliki 7 elemen (bar-space-bar-space-bar-space-bar, total 13 modul).
 */
export const CODE128_PATTERNS: readonly string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

const START_CODE_B = 104;
const STOP_CODE = 106;
export const CODE128_QUIET_MODULES = 10;

const PATTERN_TO_VALUE: ReadonlyMap<string, number> = (() => {
  const map = new Map<string, number>();
  for (let i = 0; i <= 105; i += 1) {
    const p = CODE128_PATTERNS[i];
    if (p) map.set(p, i);
  }
  return map;
})();

/**
 * Menyandikan teks ASCII (32..126) ke deretan segmen modul Code-128B resmi
 * termasuk quiet zone kiri & kanan (masing-masing 10 modul ruang putih).
 */
export function encodeCode128B(
  rawText: string,
  options?: { includeQuietZone?: boolean },
): Code128Segment[] {
  const includeQuietZone = options?.includeQuietZone ?? true;
  const clean = (rawText.trim() || "ROH-TICKET")
    .slice(0, 48)
    .replace(/[^\x20-\x7E]/g, "");
  const text = clean || "ROH-TICKET";

  const values: number[] = [START_CODE_B];
  let checksum = START_CODE_B;

  for (let i = 0; i < text.length; i += 1) {
    const val = text.charCodeAt(i) - 32;
    values.push(val);
    checksum += val * (i + 1);
  }

  values.push(checksum % 103);
  values.push(STOP_CODE);

  const segments: Code128Segment[] = [];
  if (includeQuietZone) {
    segments.push({ dark: false, weight: CODE128_QUIET_MODULES });
  }

  for (const val of values) {
    const pattern = CODE128_PATTERNS[val]!;
    for (let j = 0; j < pattern.length; j += 1) {
      const weight = pattern.charCodeAt(j) - 48;
      segments.push({ dark: j % 2 === 0, weight });
    }
  }

  if (includeQuietZone) {
    segments.push({ dark: false, weight: CODE128_QUIET_MODULES });
  }

  return segments;
}

/**
 * Mengubah pola 6 lebar elemen piksel menjadi string modul ternormalisasi (total 11 modul)
 * menggunakan pembulatan proporsional toleran terhadap blur kamera.
 */
function matchSymbol6(runs: readonly number[], offset: number): number {
  let total = 0;
  for (let i = 0; i < 6; i += 1) {
    total += runs[offset + i]!;
  }
  if (total < 6) return -1;

  const widths = [0, 0, 0, 0, 0, 0];
  const remainders = [0, 0, 0, 0, 0, 0];
  let sumModules = 0;

  for (let i = 0; i < 6; i += 1) {
    const exact = (runs[offset + i]! * 11) / total;
    const w = Math.max(1, Math.min(4, Math.round(exact)));
    widths[i] = w;
    remainders[i] = exact - w;
    sumModules += w;
  }

  while (sumModules !== 11) {
    if (sumModules < 11) {
      let bestIdx = -1;
      let bestRem = -Infinity;
      for (let i = 0; i < 6; i += 1) {
        if (widths[i]! < 4 && remainders[i]! > bestRem) {
          bestRem = remainders[i]!;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) return -1;
      widths[bestIdx]! += 1;
      remainders[bestIdx]! -= 1;
      sumModules += 1;
    } else {
      let bestIdx = -1;
      let bestRem = Infinity;
      for (let i = 0; i < 6; i += 1) {
        if (widths[i]! > 1 && remainders[i]! < bestRem) {
          bestRem = remainders[i]!;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) return -1;
      widths[bestIdx]! -= 1;
      remainders[bestIdx]! += 1;
      sumModules -= 1;
    }
  }

  for (let i = 0; i < 6; i += 1) {
    const expectedPx = (widths[i]! * total) / 11;
    if (Math.abs(runs[offset + i]! - expectedPx) > total * 0.095) {
      return -1;
    }
  }

  const key = widths.join("");
  return PATTERN_TO_VALUE.get(key) ?? -1;
}

function isStopPattern7(runs: readonly number[], offset: number): boolean {
  let total = 0;
  for (let i = 0; i < 7; i += 1) {
    total += runs[offset + i]!;
  }
  if (total < 7) return false;

  const stopExpected = [2, 3, 3, 1, 1, 1, 2];
  for (let i = 0; i < 7; i += 1) {
    const expectedPx = (stopExpected[i]! * total) / 13;
    if (Math.abs(runs[offset + i]! - expectedPx) > total * 0.1) {
      return false;
    }
  }
  return true;
}

/**
 * Mencoba mendekode urutan run-length [space, bar, space, bar, ...] satu arah.
 * Elemen indeks ganjil adalah bar gelap, indeks genap adalah ruang terang.
 */
function tryDecodeRuns(runs: readonly number[]): string | null {
  if (runs.length < 25) return null;

  for (let startIdx = 1; startIdx + 19 <= runs.length; startIdx += 2) {
    const startSym = matchSymbol6(runs, startIdx);
    if (startSym !== START_CODE_B) continue;

    const startTotalPx =
      runs[startIdx]! +
      runs[startIdx + 1]! +
      runs[startIdx + 2]! +
      runs[startIdx + 3]! +
      runs[startIdx + 4]! +
      runs[startIdx + 5]!;
    const modulePx = startTotalPx / 11;
    if (runs[startIdx - 1]! < modulePx * 3.5) continue;

    const decodedValues: number[] = [];
    let cursor = startIdx + 6;
    let foundStop = false;

    while (cursor + 6 < runs.length && decodedValues.length <= 52) {
      if (decodedValues.length >= 2 && isStopPattern7(runs, cursor)) {
        const trailingSpace = runs[cursor + 7] ?? modulePx * 10;
        if (trailingSpace >= modulePx * 3.5) {
          foundStop = true;
          break;
        }
      }

      const sym = matchSymbol6(runs, cursor);
      if (sym < 0 || sym > 102) break;
      decodedValues.push(sym);
      cursor += 6;
    }

    if (!foundStop || decodedValues.length < 2) continue;

    const providedChecksum = decodedValues[decodedValues.length - 1]!;
    const dataSymbols = decodedValues.slice(0, -1);

    let sum = START_CODE_B;
    for (let i = 0; i < dataSymbols.length; i += 1) {
      sum += dataSymbols[i]! * (i + 1);
    }
    if (sum % 103 !== providedChecksum) continue;

    let out = "";
    let validAscii = true;
    for (const sym of dataSymbols) {
      if (sym < 0 || sym > 94) {
        validAscii = false;
        break;
      }
      out += String.fromCharCode(sym + 32);
    }

    if (validAscii && out.trim().length > 0) {
      return out.trim();
    }
  }

  return null;
}

/**
 * Mengubah satu baris piksel grayscale menjadi array run-length [space, bar, space, bar, ...]
 * menggunakan hibrida min-max blok lokal (tahan silau layar & batang tebal 4-modul).
 */
function extractRunsFromLuminanceLine(luma: Uint8Array): number[] {
  const len = luma.length;
  if (len < 40) return [];

  let globalMin = 255;
  let globalMax = 0;
  for (let i = 0; i < len; i += 1) {
    const v = luma[i]!;
    if (v < globalMin) globalMin = v;
    if (v > globalMax) globalMax = v;
  }
  if (globalMax - globalMin < 28) return [];
  const globalMid = (globalMin + globalMax) * 0.5;

  const blockSize = Math.max(16, Math.floor(len / 32));
  const numBlocks = Math.ceil(len / blockSize);
  const blockMin = new Uint8Array(numBlocks);
  const blockMax = new Uint8Array(numBlocks);

  for (let b = 0; b < numBlocks; b += 1) {
    const start = b * blockSize;
    const end = Math.min(len, start + blockSize);
    let mn = 255;
    let mx = 0;
    for (let i = start; i < end; i += 1) {
      const v = luma[i]!;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    blockMin[b] = mn;
    blockMax[b] = mx;
  }

  const blockThreshold = new Float32Array(numBlocks);
  for (let b = 0; b < numBlocks; b += 1) {
    const leftB = Math.max(0, b - 2);
    const rightB = Math.min(numBlocks - 1, b + 2);
    let mn = 255;
    let mx = 0;
    for (let k = leftB; k <= rightB; k += 1) {
      if (blockMin[k]! < mn) mn = blockMin[k]!;
      if (blockMax[k]! > mx) mx = blockMax[k]!;
    }
    blockThreshold[b] = mx - mn >= 28 ? (mn + mx) * 0.5 : globalMid;
  }

  const runs: number[] = [];
  let currentDark = false;
  let count = 0;

  for (let i = 0; i < len; i += 1) {
    const b = Math.min(numBlocks - 1, Math.floor(i / blockSize));
    const isDark = luma[i]! < blockThreshold[b]!;

    if (runs.length === 0 && count === 0) {
      if (isDark) {
        runs.push(0);
        currentDark = true;
        count = 1;
      } else {
        currentDark = false;
        count = 1;
      }
      continue;
    }

    if (isDark === currentDark) {
      count += 1;
    } else {
      runs.push(count);
      currentDark = isDark;
      count = 1;
    }
  }
  if (count > 0) {
    runs.push(count);
  }
  return runs;
}

function decodeLineBothDirections(luma: Uint8Array): string | null {
  const forwardRuns = extractRunsFromLuminanceLine(luma);
  const hitForward = tryDecodeRuns(forwardRuns);
  if (hitForward) return hitForward;

  const reversedLuma = new Uint8Array(luma.length);
  for (let i = 0; i < luma.length; i += 1) {
    reversedLuma[i] = luma[luma.length - 1 - i]!;
  }
  const reverseRuns = extractRunsFromLuminanceLine(reversedLuma);
  return tryDecodeRuns(reverseRuns);
}

const HORIZONTAL_FRACTIONS: readonly number[] = [
  0.5, 0.46, 0.54, 0.42, 0.58, 0.38, 0.62, 0.34, 0.66, 0.3, 0.7,
  0.26, 0.74, 0.22, 0.78, 0.18, 0.82, 0.14, 0.86, 0.1, 0.9, 0.06, 0.94,
];

const VERTICAL_FRACTIONS: readonly number[] = [
  0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7,
  0.25, 0.75, 0.2, 0.8, 0.15, 0.85, 0.1, 0.9,
];

/**
 * Memindai piksel RGBA (ImageData dari <canvas>) pada sejumlah garis horizontal
 * dan vertikal untuk menemukan dan mendekode Code-128B secara instan.
 */
export function decodeCode128FromRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): string | null {
  if (width < 40 || height < 20 || rgba.length < width * height * 4) {
    return null;
  }

  const rowBuf = new Uint8Array(width);
  for (const frac of HORIZONTAL_FRACTIONS) {
    const y = Math.min(height - 1, Math.max(0, Math.floor(height * frac)));
    let base = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      rowBuf[x] = (rgba[base]! * 77 + rgba[base + 1]! * 150 + rgba[base + 2]! * 29) >> 8;
      base += 4;
    }
    const decoded = decodeLineBothDirections(rowBuf);
    if (decoded) return decoded;
  }

  const colBuf = new Uint8Array(height);
  const stride = width * 4;
  for (const frac of VERTICAL_FRACTIONS) {
    const x = Math.min(width - 1, Math.max(0, Math.floor(width * frac)));
    let idx = x * 4;
    for (let y = 0; y < height; y += 1) {
      colBuf[y] = (rgba[idx]! * 77 + rgba[idx + 1]! * 150 + rgba[idx + 2]! * 29) >> 8;
      idx += stride;
    }
    const decoded = decodeLineBothDirections(colBuf);
    if (decoded) return decoded;
  }

  return null;
}
