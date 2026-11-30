// File: server/utils/tickets/canvas2d.ts

import { lookup } from "node:dns/promises";
import { existsSync, readFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";

import jpeg from "jpeg-js";
import {
  parse as parseOpenType,
  type OpenTypeFont,
  type OpenTypePathCommand,
} from "opentype.js";

import { getSiteUrl, getUploadDir } from "~~/server/utils/env";
import { decodePngToRgba } from "~~/server/utils/tickets/png";

/**
 * Mesin rasterisasi vektor 2D murni TypeScript (tanpa binary native .node & tanpa WASM)
 * dengan 4x vertical supersampling + cakupan horizontal analitik, stroke SDF halus,
 * masking kontur bertingkat, decoder gambar PNG/JPEG/WebP, dan tipografi opentype.js.
 */

export type RgbaColor = readonly [number, number, number, number];

export type DecodedRgbaImage = {
  width: number;
  height: number;
  rgba: Uint8Array;
};

export type TicketFontWeight =
  | "medium"
  | "semibold"
  | "bold"
  | "extrabold"
  | "black"
  | "mono"
  | "serif"
  | "serifItalic"
  | "signature";

type Point2D = { x: number; y: number };

type Subpath = {
  points: Point2D[];
  closed: boolean;
};

type Edge2D = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

type CanvasState = {
  fillColor: RgbaColor;
  strokeColor: RgbaColor;
  lineWidth: number;
  lineCap: "butt" | "round";
  lineDash: number[];
  clipMask: Uint8Array | null;
};

const FONT_FILES: Record<TicketFontWeight, string> = {
  medium: "Poppins-Medium.ttf",
  semibold: "Poppins-SemiBold.ttf",
  bold: "Poppins-Bold.ttf",
  extrabold: "Poppins-ExtraBold.ttf",
  black: "Poppins-Black.ttf",
  mono: "JetBrainsMono-Bold.ttf",
  serif: "DMSerifDisplay-Regular.ttf",
  serifItalic: "DMSerifDisplay-Italic.ttf",
  signature: "Allison-Regular.ttf",
};

const fontCache = new Map<TicketFontWeight, OpenTypeFont>();
const templateImageCache = new Map<string, DecodedRgbaImage>();

/**
 * Mencari lokasi berkas aset statis di `.output/public` (Nitro node-server)
 * lalu `public/` (mode pengembangan / Vitest), mengembalikan path pertama yang ada
 * atau fallback `path.join(process.cwd(), "public", ...relSegments)`.
 */
export function resolvePublicAssetPath(relSegments: readonly string[]): string {
  const cwd = process.cwd();
  const candidates = [
    path.join(cwd, ".output", "public", ...relSegments),
    path.join(cwd, "public", ...relSegments),
  ];
  if (process.argv[1]) {
    const entryDir = path.dirname(path.resolve(process.argv[1]));
    candidates.push(
      path.join(entryDir, "..", "public", ...relSegments),
      path.join(entryDir, "public", ...relSegments),
    );
  }
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return path.join(cwd, "public", ...relSegments);
}

export async function loadPublicImage(
  relativePath: string,
): Promise<DecodedRgbaImage | null> {
  const cacheKey = `public:${relativePath}`;
  const cached = templateImageCache.get(cacheKey);
  if (cached) return cached;

  const relSegments = relativePath.split(/[\\/]+/).filter(Boolean);
  if (relSegments.length === 0) return null;

  const filePath = resolvePublicAssetPath(relSegments);
  if (!existsSync(filePath)) return null;

  try {
    const buf = await readFile(filePath);
    const decoded = await decodeImageBytesToRgba(buf);
    if (decoded) {
      templateImageCache.set(cacheKey, decoded);
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function loadTicketTemplateImage(
  fileName: string,
): Promise<DecodedRgbaImage | null> {
  return loadPublicImage(path.join("tickets", fileName));
}

export function loadFont(weight: TicketFontWeight): OpenTypeFont {
  const cached = fontCache.get(weight);
  if (cached) return cached;

  const fileName = FONT_FILES[weight];
  const fontPath = resolvePublicAssetPath(["fonts", "ticket", fileName]);
  if (!existsSync(fontPath)) {
    throw new Error(`Berkas font tiket tidak ditemukan: ${fileName}`);
  }
  const buf = readFileSync(fontPath);
  const arrayBuf = buf.buffer.slice(
    buf.byteOffset,
    buf.byteOffset + buf.byteLength,
  ) as ArrayBuffer;
  const parsed = parseOpenType(arrayBuf);
  fontCache.set(weight, parsed);
  return parsed;
}

export function getTicketFont(weight: TicketFontWeight): OpenTypeFont {
  return loadFont(weight);
}

export function parseCssColor(css: string): RgbaColor {
  const clean = css.trim().toLowerCase();
  if (clean.startsWith("#")) {
    const hex = clean.slice(1);
    if (hex.length === 3) {
      const r = parseInt(`${hex[0]}${hex[0]}`, 16);
      const g = parseInt(`${hex[1]}${hex[1]}`, 16);
      const b = parseInt(`${hex[2]}${hex[2]}`, 16);
      return [r, g, b, 1];
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return [r, g, b, 1];
    }
    if (hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = parseInt(hex.slice(6, 8), 16) / 255;
      return [r, g, b, a];
    }
  }

  const rgbaMatch = clean.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/,
  );
  if (rgbaMatch) {
    const r = Math.min(255, Math.max(0, Number(rgbaMatch[1])));
    const g = Math.min(255, Math.max(0, Number(rgbaMatch[2])));
    const b = Math.min(255, Math.max(0, Number(rgbaMatch[3])));
    const a = rgbaMatch[4] !== undefined ? Math.min(1, Math.max(0, Number(rgbaMatch[4]))) : 1;
    return [r, g, b, a];
  }

  return [13, 13, 15, 1];
}

/**
 * Mendekode buffer gambar berformat PNG, JPEG, atau WebP menjadi piksel RGBA 8-bit.
 */
export async function decodeImageBytesToRgba(
  bytes: Uint8Array,
): Promise<DecodedRgbaImage | null> {
  if (bytes.length < 12) return null;

  try {
    // 1. PNG (89 50 4E 47)
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return decodePngToRgba(bytes);
    }

    // 2. JPEG (FF D8 FF)
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      const decoded = jpeg.decode(bytes, { useTArray: true, maxResolutionInMP: 64 });
      return {
        width: decoded.width,
        height: decoded.height,
        rgba: new Uint8Array(
          decoded.data.buffer,
          decoded.data.byteOffset,
          decoded.data.byteLength,
        ),
      };
    }

    // 3. WebP (RIFF .... WEBP) - dimuat via dynamic ESM import agar kompatibel penuh CJS/ESM
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      const { decode: decodeWebp } = await import("@stacksjs/ts-webp");
      const decoded = decodeWebp(bytes, { format: "rgba" });
      return {
        width: decoded.width,
        height: decoded.height,
        rgba: decoded.data,
      };
    }
  } catch {
    return null;
  }

  return null;
}

const MAX_POSTER_BYTES = 10 * 1024 * 1024;

function extractLocalUploadRelativeSegments(rawUrl: string): string[] | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let pathname = "";
  if (trimmed.startsWith("/uploads/")) {
    pathname = trimmed;
  } else if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      const siteOrigin = new URL(getSiteUrl()).origin;
      if (parsed.origin === siteOrigin && parsed.pathname.startsWith("/uploads/")) {
        pathname = parsed.pathname;
      }
    } catch {
      pathname = "";
    }
  }

  if (!pathname.startsWith("/uploads/")) return null;
  const rel = pathname.slice("/uploads/".length);
  const segments = rel
    .split("/")
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    })
    .filter(Boolean);

  if (
    segments.length === 0 ||
    segments.some((s) => s === ".." || s.includes("\\") || s.startsWith("."))
  ) {
    return null;
  }
  return segments;
}

const POSTER_CACHE_MAX = 16;
const POSTER_CACHE_TTL_MS = 5 * 60 * 1000;
const posterImageCache = new Map<string, { img: DecodedRgbaImage; expiresAt: number }>();

function readCachedPoster(cacheKey: string): DecodedRgbaImage | null {
  const entry = posterImageCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    posterImageCache.delete(cacheKey);
    return null;
  }
  return entry.img;
}

function writeCachedPoster(cacheKey: string, img: DecodedRgbaImage): void {
  if (posterImageCache.size >= POSTER_CACHE_MAX && !posterImageCache.has(cacheKey)) {
    const oldest = posterImageCache.keys().next().value;
    if (oldest) posterImageCache.delete(oldest);
  }
  posterImageCache.set(cacheKey, { img, expiresAt: Date.now() + POSTER_CACHE_TTL_MS });
}

/** True bila alamat IP (IPv4 / IPv6 / IPv4-mapped IPv6) bersifat lokal, privat, atau metadata cloud. */
export function isPrivateOrReservedIp(rawAddress: string): boolean {
  let addr = rawAddress.trim().toLowerCase();
  if (addr.startsWith("[") && addr.endsWith("]")) {
    addr = addr.slice(1, -1);
  }
  const zoneIdx = addr.indexOf("%");
  if (zoneIdx >= 0) {
    addr = addr.slice(0, zoneIdx);
  }
  if (addr.startsWith("::ffff:")) {
    addr = addr.slice(7);
  }

  const version = isIP(addr);
  if (version === 4) {
    const parts = addr.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts as [number, number, number, number];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (version === 6) {
    if (addr === "::" || addr === "::1") return true;
    // ULA fc00::/7 dan link-local fe80::/10 dan multicast ff00::/8
    if (/^(?:fc|fd|fe[89ab]|ff)/i.test(addr)) return true;
    return false;
  }

  return true;
}

async function isExternalHostSafe(hostname: string): Promise<boolean> {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!clean || clean === "localhost" || clean.endsWith(".localhost") || clean.endsWith(".local")) {
    return false;
  }
  if (isIP(clean) !== 0) {
    return !isPrivateOrReservedIp(clean);
  }
  try {
    const resolved = await lookup(clean, { all: true });
    if (resolved.length === 0) return false;
    return resolved.every((entry) => !isPrivateOrReservedIp(entry.address));
  } catch {
    return false;
  }
}

async function readResponseWithLimit(res: Response, maxBytes: number): Promise<Uint8Array | null> {
  const contentLen = Number(res.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLen) && contentLen > maxBytes) return null;
  if (!res.body) {
    const arrBuf = await res.arrayBuffer();
    if (arrBuf.byteLength > maxBytes) return null;
    return new Uint8Array(arrBuf);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return null;
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Memuat gambar poster dari buffer langsung, direktori UPLOAD_DIR lokal (/uploads/...),
 * atau URL eksternal HTTPS dengan proteksi SSRF penuh, batas byte stream, & cache LRU.
 */
export async function loadPosterImage(
  bannerUrl?: string | null,
  posterBytes?: Uint8Array | null,
): Promise<DecodedRgbaImage | null> {
  if (posterBytes && posterBytes.byteLength > 0) {
    return decodeImageBytesToRgba(posterBytes);
  }

  const cleanUrl = bannerUrl?.trim() || "";
  if (!cleanUrl) return null;

  const localSegments = extractLocalUploadRelativeSegments(cleanUrl);
  if (localSegments) {
    try {
      const root = path.resolve(getUploadDir());
      const target = path.resolve(root, ...localSegments);
      if (!target.startsWith(root + path.sep)) return null;
      const info = await stat(target);
      if (!info.isFile() || info.size > MAX_POSTER_BYTES) return null;
      const cacheKey = `file:${target}:${info.mtimeMs}:${info.size}`;
      const cached = readCachedPoster(cacheKey);
      if (cached) return cached;
      const fileBuf = await readFile(target);
      const decoded = await decodeImageBytesToRgba(fileBuf);
      if (decoded) writeCachedPoster(cacheKey, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  if (cleanUrl.startsWith("https://")) {
    const cacheKey = `url:${cleanUrl}`;
    const cached = readCachedPoster(cacheKey);
    if (cached) return cached;
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
        return null;
      }
      if (!(await isExternalHostSafe(parsed.hostname))) {
        return null;
      }
      const res = await fetch(cleanUrl, {
        signal: AbortSignal.timeout(4500),
        redirect: "error",
        headers: { Accept: "image/*" },
      });
      if (!res.ok) return null;
      const bytes = await readResponseWithLimit(res, MAX_POSTER_BYTES);
      if (!bytes) return null;
      const decoded = await decodeImageBytesToRgba(bytes);
      if (decoded) writeCachedPoster(cacheKey, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  return null;
}

export class SoftwareCanvas2D {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array;

  private fillColor: RgbaColor = [13, 13, 15, 1];
  private strokeColor: RgbaColor = [13, 13, 15, 1];
  private lineWidthPx = 1;
  private lineCapMode: "butt" | "round" = "butt";
  private lineDashPattern: number[] = [];
  private clipMask: Uint8Array | null = null;
  private readonly stateStack: CanvasState[] = [];

  private subpaths: Subpath[] = [];
  private currentSubpath: Subpath | null = null;
  private readonly scratchCov: Uint8Array;

  constructor(width: number, height: number, backgroundHex = "#f3f3f1") {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.rgba = new Uint8Array(this.width * this.height * 4);
    this.scratchCov = new Uint8Array(this.width * this.height);

    const bg = parseCssColor(backgroundHex);
    for (let i = 0; i < this.rgba.length; i += 4) {
      this.rgba[i] = bg[0];
      this.rgba[i + 1] = bg[1];
      this.rgba[i + 2] = bg[2];
      this.rgba[i + 3] = 255;
    }
  }

  setFillStyle(css: string): void {
    this.fillColor = parseCssColor(css);
  }

  setStrokeStyle(css: string): void {
    this.strokeColor = parseCssColor(css);
  }

  setLineWidth(width: number): void {
    this.lineWidthPx = Math.max(0.5, width);
  }

  setLineCap(cap: "butt" | "round"): void {
    this.lineCapMode = cap;
  }

  setLineDash(segments: number[]): void {
    this.lineDashPattern = segments.filter((n) => n > 0);
  }

  save(): void {
    this.stateStack.push({
      fillColor: this.fillColor,
      strokeColor: this.strokeColor,
      lineWidth: this.lineWidthPx,
      lineCap: this.lineCapMode,
      lineDash: [...this.lineDashPattern],
      clipMask: this.clipMask,
    });
  }

  restore(): void {
    const prev = this.stateStack.pop();
    if (!prev) return;
    this.fillColor = prev.fillColor;
    this.strokeColor = prev.strokeColor;
    this.lineWidthPx = prev.lineWidth;
    this.lineCapMode = prev.lineCap;
    this.lineDashPattern = prev.lineDash;
    this.clipMask = prev.clipMask;
  }

  beginPath(): void {
    this.subpaths = [];
    this.currentSubpath = null;
  }

  moveTo(x: number, y: number): void {
    const sub: Subpath = { points: [{ x, y }], closed: false };
    this.subpaths.push(sub);
    this.currentSubpath = sub;
  }

  lineTo(x: number, y: number): void {
    if (!this.currentSubpath) {
      this.moveTo(x, y);
      return;
    }
    this.currentSubpath.points.push({ x, y });
  }

  closePath(): void {
    if (this.currentSubpath && this.currentSubpath.points.length > 0) {
      this.currentSubpath.closed = true;
    }
  }

  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number, steps = 16): void {
    if (!this.currentSubpath || this.currentSubpath.points.length === 0) {
      this.moveTo(x, y);
      return;
    }
    const last = this.currentSubpath.points[this.currentSubpath.points.length - 1]!;
    const x0 = last.x;
    const y0 = last.y;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const mt = 1 - t;
      const px = mt * mt * x0 + 2 * mt * t * cpx + t * t * x;
      const py = mt * mt * y0 + 2 * mt * t * cpy + t * t * y;
      this.currentSubpath.points.push({ x: px, y: py });
    }
  }

  bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number,
    steps = 24,
  ): void {
    if (!this.currentSubpath || this.currentSubpath.points.length === 0) {
      this.moveTo(x, y);
      return;
    }
    const last = this.currentSubpath.points[this.currentSubpath.points.length - 1]!;
    const x0 = last.x;
    const y0 = last.y;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      const px = mt2 * mt * x0 + 3 * mt2 * t * cp1x + 3 * mt * t2 * cp2x + t2 * t * x;
      const py = mt2 * mt * y0 + 3 * mt2 * t * cp1y + 3 * mt * t2 * cp2y + t2 * t * y;
      this.currentSubpath.points.push({ x: px, y: py });
    }
  }

  arc(
    cx: number,
    cy: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise = false,
  ): void {
    const r = Math.max(0, radius);
    const tau = Math.PI * 2;
    let sweep = 0;

    if (!counterclockwise) {
      if (endAngle - startAngle >= tau - 1e-6) {
        sweep = tau;
      } else {
        sweep = (((endAngle - startAngle) % tau) + tau) % tau;
      }
    } else if (startAngle - endAngle >= tau - 1e-6) {
      sweep = -tau;
    } else {
      const ccw = (((startAngle - endAngle) % tau) + tau) % tau;
      sweep = -ccw;
    }

    const startX = cx + Math.cos(startAngle) * r;
    const startY = cy + Math.sin(startAngle) * r;
    if (!this.currentSubpath || this.currentSubpath.points.length === 0) {
      this.moveTo(startX, startY);
    } else {
      this.lineTo(startX, startY);
    }

    const steps = Math.max(12, Math.min(96, Math.ceil((Math.abs(sweep) * Math.max(r, 8)) / 4)));
    for (let i = 1; i <= steps; i += 1) {
      const a = startAngle + (sweep * i) / steps;
      this.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
  }

  roundRect(x: number, y: number, w: number, h: number, radius: number): void {
    const r = Math.max(0, Math.min(radius, w / 2, h / 2));
    if (r <= 0.25) {
      this.rect(x, y, w, h);
      return;
    }
    this.moveTo(x + r, y);
    this.arc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    this.arc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    this.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    this.arc(x + r, y + r, r, Math.PI, (Math.PI * 3) / 2, false);
    this.closePath();
  }

  appendOpenTypeCommands(commands: readonly OpenTypePathCommand[]): void {
    for (const cmd of commands) {
      switch (cmd.type) {
        case "M":
          this.moveTo(cmd.x, cmd.y);
          break;
        case "L":
          this.lineTo(cmd.x, cmd.y);
          break;
        case "Q":
          this.quadraticCurveTo(cmd.x1, cmd.y1, cmd.x, cmd.y, 10);
          break;
        case "C":
          this.bezierCurveTo(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y, 14);
          break;
        case "Z":
          this.closePath();
          break;
      }
    }
  }

  private blendAt(x: number, y: number, color: RgbaColor, coverage01: number): void {
    if (coverage01 <= 0 || x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const pIdx = y * this.width + x;
    let alpha = color[3] * coverage01;
    if (this.clipMask) {
      const m = this.clipMask[pIdx]!;
      if (m === 0) return;
      alpha *= m / 255;
    }
    if (alpha <= 0.001) return;
    if (alpha > 1) alpha = 1;

    const rgbaIdx = pIdx * 4;
    if (alpha >= 0.999) {
      this.rgba[rgbaIdx] = color[0];
      this.rgba[rgbaIdx + 1] = color[1];
      this.rgba[rgbaIdx + 2] = color[2];
      this.rgba[rgbaIdx + 3] = 255;
      return;
    }

    const inv = 1 - alpha;
    this.rgba[rgbaIdx] = Math.round(color[0] * alpha + this.rgba[rgbaIdx]! * inv);
    this.rgba[rgbaIdx + 1] = Math.round(color[1] * alpha + this.rgba[rgbaIdx + 1]! * inv);
    this.rgba[rgbaIdx + 2] = Math.round(color[2] * alpha + this.rgba[rgbaIdx + 2]! * inv);
    this.rgba[rgbaIdx + 3] = 255;
  }

  /**
   * Pengisian cepat persegi panjang tajam (integer/subpixel) dengan dukungan clipMask.
   */
  fillRect(x: number, y: number, w: number, h: number): void {
    if (w <= 0 || h <= 0) return;
    const x0 = x;
    const y0 = y;
    const x1 = x + w;
    const y1 = y + h;

    const minPx = Math.max(0, Math.floor(x0));
    const maxPx = Math.min(this.width - 1, Math.ceil(x1) - 1);
    const minPy = Math.max(0, Math.floor(y0));
    const maxPy = Math.min(this.height - 1, Math.ceil(y1) - 1);

    for (let py = minPy; py <= maxPy; py += 1) {
      const cy = Math.max(0, Math.min(py + 1, y1) - Math.max(py, y0));
      if (cy <= 0) continue;
      for (let px = minPx; px <= maxPx; px += 1) {
        const cx = Math.max(0, Math.min(px + 1, x1) - Math.max(px, x0));
        if (cx > 0) {
          this.blendAt(px, py, this.fillColor, cx * cy);
        }
      }
    }
  }

  private collectFillEdges(): {
    edges: Edge2D[];
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } | null {
    const edges: Edge2D[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const sub of this.subpaths) {
      const pts = sub.points;
      if (pts.length < 2) continue;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        if (a.x < minX) minX = a.x;
        if (a.x > maxX) maxX = a.x;
        if (a.y < minY) minY = a.y;
        if (a.y > maxY) maxY = a.y;
        if (Math.abs(a.y - b.y) > 1e-7) {
          edges.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y });
        }
      }
    }

    if (edges.length === 0) return null;
    return { edges, minX, maxX, minY, maxY };
  }

  private rasterizePathCoverage(
    onPixel: (px: number, py: number, cov01: number) => void,
  ): void {
    const collected = this.collectFillEdges();
    if (!collected) return;
    const { edges } = collected;

    const minPx = Math.max(0, Math.floor(collected.minX));
    const maxPx = Math.min(this.width - 1, Math.ceil(collected.maxX));
    const minPy = Math.max(0, Math.floor(collected.minY));
    const maxPy = Math.min(this.height - 1, Math.ceil(collected.maxY));
    if (minPx > maxPx || minPy > maxPy) return;

    const spanW = maxPx - minPx + 1;
    const rowCov = new Float32Array(spanW);
    const hitX: number[] = [];
    const hitDir: number[] = [];

    for (let py = minPy; py <= maxPy; py += 1) {
      rowCov.fill(0);

      for (let sy = 0; sy < 4; sy += 1) {
        const sampleY = py + (sy + 0.5) * 0.25;
        hitX.length = 0;
        hitDir.length = 0;

        for (let eIdx = 0; eIdx < edges.length; eIdx += 1) {
          const e = edges[eIdx]!;
          const upward = e.y0 <= sampleY && e.y1 > sampleY;
          const downward = e.y1 <= sampleY && e.y0 > sampleY;
          if (!upward && !downward) continue;

          const ix = e.x0 + ((sampleY - e.y0) / (e.y1 - e.y0)) * (e.x1 - e.x0);
          const dir = upward ? 1 : -1;

          // Insertion sort berdasar koordinat X
          let pos = hitX.length;
          hitX.push(ix);
          hitDir.push(dir);
          while (pos > 0 && hitX[pos - 1]! > ix) {
            hitX[pos] = hitX[pos - 1]!;
            hitDir[pos] = hitDir[pos - 1]!;
            pos -= 1;
          }
          hitX[pos] = ix;
          hitDir[pos] = dir;
        }

        let winding = 0;
        let spanStart = 0;
        for (let k = 0; k < hitX.length; k += 1) {
          const prevWinding = winding;
          winding += hitDir[k]!;
          if (prevWinding === 0 && winding !== 0) {
            spanStart = hitX[k]!;
          } else if (prevWinding !== 0 && winding === 0) {
            const xStart = Math.max(minPx, spanStart);
            const xEnd = Math.min(maxPx + 1, hitX[k]!);
            if (xEnd > xStart) {
              const firstPx = Math.floor(xStart);
              const lastPx = Math.min(maxPx, Math.ceil(xEnd) - 1);
              if (firstPx === lastPx) {
                rowCov[firstPx - minPx]! += (xEnd - xStart) * 0.25;
              } else {
                rowCov[firstPx - minPx]! += (firstPx + 1 - xStart) * 0.25;
                for (let px = firstPx + 1; px < lastPx; px += 1) {
                  rowCov[px - minPx]! += 0.25;
                }
                rowCov[lastPx - minPx]! += (xEnd - lastPx) * 0.25;
              }
            }
          }
        }
      }

      for (let i = 0; i < spanW; i += 1) {
        const cov = rowCov[i]!;
        if (cov > 0) {
          onPixel(minPx + i, py, cov > 1 ? 1 : cov);
        }
      }
    }
  }

  fill(): void {
    this.rasterizePathCoverage((px, py, cov) => {
      this.blendAt(px, py, this.fillColor, cov);
    });
  }

  clip(): void {
    const nextMask = new Uint8Array(this.width * this.height);
    const prevMask = this.clipMask;
    this.rasterizePathCoverage((px, py, cov) => {
      const idx = py * this.width + px;
      const val = Math.round(cov * 255);
      nextMask[idx] = prevMask ? Math.round((prevMask[idx]! * val) / 255) : val;
    });
    this.clipMask = nextMask;
  }

  private buildStrokeSegments(): Array<{
    ax: number;
    ay: number;
    bx: number;
    by: number;
    roundEnds: boolean;
  }> {
    const out: Array<{
      ax: number;
      ay: number;
      bx: number;
      by: number;
      roundEnds: boolean;
    }> = [];

    const hasDash = this.lineDashPattern.length >= 2;

    for (const sub of this.subpaths) {
      const pts = sub.points;
      if (pts.length < 2) continue;

      const segCount = sub.closed ? pts.length : pts.length - 1;

      if (!hasDash) {
        for (let i = 0; i < segCount; i += 1) {
          const a = pts[i]!;
          const b = pts[(i + 1) % pts.length]!;
          if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-4) {
            out.push({
              ax: a.x,
              ay: a.y,
              bx: b.x,
              by: b.y,
              roundEnds: sub.closed || this.lineCapMode === "round" || segCount > 1,
            });
          }
        }
        continue;
      }

      // Pemotongan pola garis putus-putus (lineDash) sepanjang panjang busur
      let dashIdx = 0;
      let dashRem = this.lineDashPattern[0]!;
      let drawOn = true;

      for (let i = 0; i < segCount; i += 1) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const segLen = Math.hypot(dx, dy);
        if (segLen <= 1e-4) continue;

        const ux = dx / segLen;
        const uy = dy / segLen;
        let travelled = 0;

        while (travelled < segLen - 1e-4) {
          const step = Math.min(dashRem, segLen - travelled);
          if (drawOn && step > 1e-4) {
            out.push({
              ax: a.x + ux * travelled,
              ay: a.y + uy * travelled,
              bx: a.x + ux * (travelled + step),
              by: a.y + uy * (travelled + step),
              roundEnds: this.lineCapMode === "round",
            });
          }
          travelled += step;
          dashRem -= step;
          if (dashRem <= 1e-4) {
            dashIdx = (dashIdx + 1) % this.lineDashPattern.length;
            dashRem = this.lineDashPattern[dashIdx]!;
            drawOn = !drawOn;
          }
        }
      }
    }

    return out;
  }

  stroke(): void {
    const segments = this.buildStrokeSegments();
    if (segments.length === 0) return;

    const hw = this.lineWidthPx * 0.5;
    const pad = hw + 1.5;

    let gMinX = this.width;
    let gMaxX = -1;
    let gMinY = this.height;
    let gMaxY = -1;

    for (const s of segments) {
      const sMinX = Math.max(0, Math.floor(Math.min(s.ax, s.bx) - pad));
      const sMaxX = Math.min(this.width - 1, Math.ceil(Math.max(s.ax, s.bx) + pad));
      const sMinY = Math.max(0, Math.floor(Math.min(s.ay, s.by) - pad));
      const sMaxY = Math.min(this.height - 1, Math.ceil(Math.max(s.ay, s.by) + pad));

      if (sMinX < gMinX) gMinX = sMinX;
      if (sMaxX > gMaxX) gMaxX = sMaxX;
      if (sMinY < gMinY) gMinY = sMinY;
      if (sMaxY > gMaxY) gMaxY = sMaxY;

      const dx = s.bx - s.ax;
      const dy = s.by - s.ay;
      const len = Math.hypot(dx, dy);
      if (len <= 1e-5) continue;
      const invLen = 1 / len;
      const ux = dx * invLen;
      const uy = dy * invLen;

      for (let py = sMinY; py <= sMaxY; py += 1) {
        const cy = py + 0.5 - s.ay;
        for (let px = sMinX; px <= sMaxX; px += 1) {
          const cx = px + 0.5 - s.ax;
          let cov = 0;

          if (s.roundEnds) {
            const proj = Math.max(0, Math.min(len, cx * ux + cy * uy));
            const dist = Math.hypot(cx - ux * proj, cy - uy * proj);
            cov = Math.max(0, Math.min(1, hw + 0.5 - dist));
          } else {
            // Oriented box SDF untuk garis putus-putus berujung rata tajam
            const along = cx * ux + cy * uy - len * 0.5;
            const perp = Math.abs(-cx * uy + cy * ux);
            const qx = Math.abs(along) - len * 0.5;
            const qy = perp - hw;
            const sdf = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
            cov = Math.max(0, Math.min(1, 0.5 - sdf));
          }

          if (cov > 0) {
            const byteCov = Math.round(cov * 255);
            const idx = py * this.width + px;
            if (byteCov > this.scratchCov[idx]!) {
              this.scratchCov[idx] = byteCov;
            }
          }
        }
      }
    }

    if (gMinX > gMaxX || gMinY > gMaxY) return;

    for (let py = gMinY; py <= gMaxY; py += 1) {
      const rowBase = py * this.width;
      for (let px = gMinX; px <= gMaxX; px += 1) {
        const idx = rowBase + px;
        const c = this.scratchCov[idx]!;
        if (c > 0) {
          this.scratchCov[idx] = 0;
          this.blendAt(px, py, this.strokeColor, c / 255);
        }
      }
    }
  }

  /**
   * Menggambar gambar poster dengan mode object-fit: cover + interpolasi bilinear halus.
   */
  drawImageCover(
    img: DecodedRgbaImage,
    dstX: number,
    dstY: number,
    dstW: number,
    dstH: number,
  ): void {
    if (img.width <= 0 || img.height <= 0 || dstW <= 0 || dstH <= 0) return;

    const scale = Math.max(dstW / img.width, dstH / img.height);
    const sW = dstW / scale;
    const sH = dstH / scale;
    const sX = (img.width - sW) * 0.5;
    const sY = (img.height - sH) * 0.5;

    const minPx = Math.max(0, Math.floor(dstX));
    const maxPx = Math.min(this.width - 1, Math.ceil(dstX + dstW) - 1);
    const minPy = Math.max(0, Math.floor(dstY));
    const maxPy = Math.min(this.height - 1, Math.ceil(dstY + dstH) - 1);

    for (let py = minPy; py <= maxPy; py += 1) {
      const v = (py + 0.5 - dstY) / dstH;
      const srcY = Math.max(0, Math.min(img.height - 1.001, sY + v * sH - 0.5));
      const y0 = Math.floor(srcY);
      const y1 = Math.min(img.height - 1, y0 + 1);
      const fy = srcY - y0;

      for (let px = minPx; px <= maxPx; px += 1) {
        const u = (px + 0.5 - dstX) / dstW;
        const srcX = Math.max(0, Math.min(img.width - 1.001, sX + u * sW - 0.5));
        const x0 = Math.floor(srcX);
        const x1 = Math.min(img.width - 1, x0 + 1);
        const fx = srcX - x0;

        const i00 = (y0 * img.width + x0) * 4;
        const i10 = (y0 * img.width + x1) * 4;
        const i01 = (y1 * img.width + x0) * 4;
        const i11 = (y1 * img.width + x1) * 4;

        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const r = Math.round(
          img.rgba[i00]! * w00 +
            img.rgba[i10]! * w10 +
            img.rgba[i01]! * w01 +
            img.rgba[i11]! * w11,
        );
        const g = Math.round(
          img.rgba[i00 + 1]! * w00 +
            img.rgba[i10 + 1]! * w10 +
            img.rgba[i01 + 1]! * w01 +
            img.rgba[i11 + 1]! * w11,
        );
        const b = Math.round(
          img.rgba[i00 + 2]! * w00 +
            img.rgba[i10 + 2]! * w10 +
            img.rgba[i01 + 2]! * w01 +
            img.rgba[i11 + 2]! * w11,
        );
        const a =
          (img.rgba[i00 + 3]! * w00 +
            img.rgba[i10 + 3]! * w10 +
            img.rgba[i01 + 3]! * w01 +
            img.rgba[i11 + 3]! * w11) /
          255;

        this.blendAt(px, py, [r, g, b, a], 1);
      }
    }
  }

  /**
   * Menggambar gambar penuh merentang pas ke kotak tujuan (dstX, dstY, dstW, dstH)
   * dengan interpolasi bilinear halus (untuk latar template tiket).
   */
  drawImageStretch(
    img: DecodedRgbaImage,
    dstX: number,
    dstY: number,
    dstW: number,
    dstH: number,
  ): void {
    if (img.width <= 0 || img.height <= 0 || dstW <= 0 || dstH <= 0) return;

    const minPx = Math.max(0, Math.floor(dstX));
    const maxPx = Math.min(this.width - 1, Math.ceil(dstX + dstW) - 1);
    const minPy = Math.max(0, Math.floor(dstY));
    const maxPy = Math.min(this.height - 1, Math.ceil(dstY + dstH) - 1);

    for (let py = minPy; py <= maxPy; py += 1) {
      const v = (py + 0.5 - dstY) / dstH;
      const srcY = Math.max(0, Math.min(img.height - 1.001, v * img.height - 0.5));
      const y0 = Math.floor(srcY);
      const y1 = Math.min(img.height - 1, y0 + 1);
      const fy = srcY - y0;

      for (let px = minPx; px <= maxPx; px += 1) {
        const u = (px + 0.5 - dstX) / dstW;
        const srcX = Math.max(0, Math.min(img.width - 1.001, u * img.width - 0.5));
        const x0 = Math.floor(srcX);
        const x1 = Math.min(img.width - 1, x0 + 1);
        const fx = srcX - x0;

        const i00 = (y0 * img.width + x0) * 4;
        const i10 = (y0 * img.width + x1) * 4;
        const i01 = (y1 * img.width + x0) * 4;
        const i11 = (y1 * img.width + x1) * 4;

        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const r = Math.round(
          img.rgba[i00]! * w00 +
            img.rgba[i10]! * w10 +
            img.rgba[i01]! * w01 +
            img.rgba[i11]! * w11,
        );
        const g = Math.round(
          img.rgba[i00 + 1]! * w00 +
            img.rgba[i10 + 1]! * w10 +
            img.rgba[i01 + 1]! * w01 +
            img.rgba[i11 + 1]! * w11,
        );
        const b = Math.round(
          img.rgba[i00 + 2]! * w00 +
            img.rgba[i10 + 2]! * w10 +
            img.rgba[i01 + 2]! * w01 +
            img.rgba[i11 + 2]! * w11,
        );
        const a =
          (img.rgba[i00 + 3]! * w00 +
            img.rgba[i10 + 3]! * w10 +
            img.rgba[i01 + 3]! * w01 +
            img.rgba[i11 + 3]! * w11) /
          255;

        this.blendAt(px, py, [r, g, b, a], 1);
      }
    }
  }

  /**
   * Menggambar gambar beresolusi tinggi (seperti logo) ke ukuran lebih kecil menggunakan
   * area-box supersampling premultiplied-alpha agar garis tipis tetap tajam tanpa gerigi.
   */
  drawImageAreaFit(
    img: DecodedRgbaImage,
    dstX: number,
    dstY: number,
    dstW: number,
    dstH: number,
  ): void {
    if (img.width <= 0 || img.height <= 0 || dstW <= 0 || dstH <= 0) return;

    const minPx = Math.max(0, Math.floor(dstX));
    const maxPx = Math.min(this.width - 1, Math.ceil(dstX + dstW) - 1);
    const minPy = Math.max(0, Math.floor(dstY));
    const maxPy = Math.min(this.height - 1, Math.ceil(dstY + dstH) - 1);
    const scaleX = img.width / dstW;
    const scaleY = img.height / dstH;

    for (let py = minPy; py <= maxPy; py += 1) {
      const sy0 = Math.max(0, Math.floor((py - dstY) * scaleY));
      const sy1 = Math.min(img.height, Math.max(sy0 + 1, Math.ceil((py + 1 - dstY) * scaleY)));

      for (let px = minPx; px <= maxPx; px += 1) {
        const sx0 = Math.max(0, Math.floor((px - dstX) * scaleX));
        const sx1 = Math.min(img.width, Math.max(sx0 + 1, Math.ceil((px + 1 - dstX) * scaleX)));

        let pr = 0;
        let pg = 0;
        let pb = 0;
        let pa = 0;
        let count = 0;

        for (let sy = sy0; sy < sy1; sy += 1) {
          for (let sx = sx0; sx < sx1; sx += 1) {
            const idx = (sy * img.width + sx) * 4;
            const a = img.rgba[idx + 3]! / 255;
            pr += img.rgba[idx]! * a;
            pg += img.rgba[idx + 1]! * a;
            pb += img.rgba[idx + 2]! * a;
            pa += a;
            count += 1;
          }
        }

        if (count > 0 && pa > 0.001) {
          const avgAlpha = pa / count;
          const r = Math.round(pr / pa);
          const g = Math.round(pg / pa);
          const b = Math.round(pb / pa);
          this.blendAt(px, py, [r, g, b, avgAlpha], 1);
        }
      }
    }
  }

  private sanitizeTextForFont(text: string, font: ReturnType<typeof getTicketFont>): string {
    if (!text) return "";
    const normalized = text
      .replace(/[\r\n\t]+/g, " ")
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "");
    let out = "";
    for (const ch of Array.from(normalized)) {
      const code = ch.codePointAt(0) ?? 0;
      if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
        continue;
      }
      if (ch === " ") {
        out += " ";
        continue;
      }
      if (font.charToGlyphIndex(ch) > 0) {
        out += ch;
      }
    }
    return out.replace(/\s{2,}/g, " ").trim();
  }

  measureTextWidth(
    text: string,
    weight: TicketFontWeight,
    fontSize: number,
    letterSpacingEm = 0,
  ): number {
    if (!text) return 0;
    const font = getTicketFont(weight);
    const clean = this.sanitizeTextForFont(text, font);
    if (!clean) return 0;
    return font.getAdvanceWidth(clean, fontSize, {
      kerning: true,
      letterSpacing: letterSpacingEm,
    });
  }

  fitText(
    text: string,
    maxWidth: number,
    weight: TicketFontWeight,
    fontSize: number,
    letterSpacingEm = 0,
  ): string {
    const font = getTicketFont(weight);
    const clean = this.sanitizeTextForFont(text, font);
    if (!clean) return "";
    if (this.measureTextWidth(clean, weight, fontSize, letterSpacingEm) <= maxWidth) {
      return clean;
    }
    const chars = Array.from(clean);
    while (
      chars.length > 0 &&
      this.measureTextWidth(`${chars.join("")}...`, weight, fontSize, letterSpacingEm) > maxWidth
    ) {
      chars.pop();
    }
    return chars.length > 0 ? `${chars.join("")}...` : "...";
  }

  wrapLines(
    text: string,
    maxWidth: number,
    maxLines: number,
    weight: TicketFontWeight,
    fontSize: number,
    letterSpacingEm = 0,
  ): string[] {
    const font = getTicketFont(weight);
    const clean = this.sanitizeTextForFont(text, font);
    const words = clean.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";

    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (
        this.measureTextWidth(candidate, weight, fontSize, letterSpacingEm) > maxWidth &&
        current
      ) {
        lines.push(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    const capped =
      lines.length <= maxLines
        ? lines
        : [...lines.slice(0, maxLines - 1), lines.slice(maxLines - 1).join(" ")];
    return capped.map((line) =>
      this.fitText(line, maxWidth, weight, fontSize, letterSpacingEm),
    );
  }

  /**
   * Membungkus judul hingga maxLines baris dengan penyeimbangan lebar baris (mencegah ekor 1-2 kata pendek).
   */
  wrapBalancedLines(
    text: string,
    maxWidth: number,
    maxLines: number,
    weight: TicketFontWeight,
    fontSize: number,
    letterSpacingEm = 0,
  ): string[] {
    const greedy = this.wrapLines(text, maxWidth, maxLines, weight, fontSize, letterSpacingEm);
    if (greedy.length !== 2) return greedy;

    const words = text.split(/\s+/).filter(Boolean);
    if (words.length < 3) return greedy;

    const w0 = this.measureTextWidth(greedy[0]!, weight, fontSize, letterSpacingEm);
    const w1 = this.measureTextWidth(greedy[1]!, weight, fontSize, letterSpacingEm);
    if (w0 <= 0 || w1 / w0 >= 0.56) return greedy;

    let bestSplit: [string, string] = [greedy[0]!, greedy[1]!];
    let bestDiff = Math.abs(w0 - w1);

    for (let split = 1; split < words.length; split += 1) {
      const left = words.slice(0, split).join(" ");
      const right = words.slice(split).join(" ");
      const lw = this.measureTextWidth(left, weight, fontSize, letterSpacingEm);
      const rw = this.measureTextWidth(right, weight, fontSize, letterSpacingEm);
      if (lw <= maxWidth && rw <= maxWidth) {
        const diff = Math.abs(lw - rw);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestSplit = [left, right];
        }
      }
    }

    return bestSplit;
  }

  fillText(
    text: string,
    x: number,
    y: number,
    options: {
      weight: TicketFontWeight;
      fontSize: number;
      color: string;
      align?: "left" | "center" | "right";
      baseline?: "alphabetic" | "top" | "middle";
      letterSpacingEm?: number;
      angleDeg?: number;
    },
  ): void {
    if (!text) return;
    const font = getTicketFont(options.weight);
    const cleanText = this.sanitizeTextForFont(text, font);
    if (!cleanText) return;
    const letterSpacing = options.letterSpacingEm ?? 0;
    const width = font.getAdvanceWidth(cleanText, options.fontSize, {
      kerning: true,
      letterSpacing,
    });

    let drawX = x;
    if (options.align === "right") drawX = x - width;
    else if (options.align === "center") drawX = x - width * 0.5;

    // Untuk cap-height centering yang akurat pada pill/badge Poppins (capRatio 0.705)
    // serta DM Serif Display (capRatio 0.660) tanpa mengubah posisi desain classic.
    const isSerif = options.weight === "serif" || options.weight === "serifItalic";
    let baselineY = y;
    if (options.baseline === "top") {
      baselineY = y + options.fontSize * (isSerif ? 0.76 : 0.82);
    } else if (options.baseline === "middle") {
      baselineY = y + options.fontSize * (isSerif ? 0.33 : 0.35);
    }

    const glyphPath = font.getPath(cleanText, drawX, baselineY, options.fontSize, {
      kerning: true,
      letterSpacing,
    });

    let commands: readonly OpenTypePathCommand[] = glyphPath.commands;
    if (options.angleDeg && Math.abs(options.angleDeg) > 0.01) {
      const rad = (options.angleDeg * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);
      const pivotX = drawX + width * 0.5;
      const pivotY = baselineY;
      const rotX = (px: number, py: number) =>
        pivotX + (px - pivotX) * cosA - (py - pivotY) * sinA;
      const rotY = (px: number, py: number) =>
        pivotY + (px - pivotX) * sinA + (py - pivotY) * cosA;

      commands = glyphPath.commands.map((cmd): OpenTypePathCommand => {
        if (cmd.type === "M" || cmd.type === "L") {
          return { type: cmd.type, x: rotX(cmd.x, cmd.y), y: rotY(cmd.x, cmd.y) };
        }
        if (cmd.type === "Q") {
          return {
            type: "Q",
            x1: rotX(cmd.x1, cmd.y1),
            y1: rotY(cmd.x1, cmd.y1),
            x: rotX(cmd.x, cmd.y),
            y: rotY(cmd.x, cmd.y),
          };
        }
        if (cmd.type === "C") {
          return {
            type: "C",
            x1: rotX(cmd.x1, cmd.y1),
            y1: rotY(cmd.x1, cmd.y1),
            x2: rotX(cmd.x2, cmd.y2),
            y2: rotY(cmd.x2, cmd.y2),
            x: rotX(cmd.x, cmd.y),
            y: rotY(cmd.x, cmd.y),
          };
        }
        return cmd;
      });
    }

    this.save();
    this.setFillStyle(options.color);
    this.beginPath();
    this.appendOpenTypeCommands(commands);
    this.fill();
    this.restore();
  }
}
