// File: shared/utils/tickets/scanner-client.ts

import jsQR from "jsqr";

import { decodeCode128FromRgba } from "#shared/utils/tickets/code128";

/**
 * Mesin pemindai tiket universal di sisi browser (Laptop Windows/Mac, Android, & iOS Safari).
 *
 * Menggabungkan tiga lapis deteksi tanpa ketergantungan pada satu API browser saja:
 * 1. Native BarcodeDetector (jika tersedia, diperiksa aman via getSupportedFormats).
 * 2. jsQR murni JavaScript (mendukung QR normal maupun inverted dark-mode).
 * 3. Decoder scanline ISO Code-128B murni TypeScript (mendukung 1D Barcode pada 0/90/180/270 derajat).
 */

export interface NativeBarcodeDetection {
  rawValue?: string;
}

export interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<NativeBarcodeDetection[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

/**
 * Membuat instance BarcodeDetector bawaan browser secara aman tanpa pernah melempar error
 * ketika sebagian format (mis. code_128) tidak didukung OS.
 */
export async function createSafeBarcodeDetector(): Promise<NativeBarcodeDetector | null> {
  if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
    return null;
  }

  const DetectorCtor = (
    window as unknown as { BarcodeDetector: BarcodeDetectorConstructor }
  ).BarcodeDetector;

  const desired = ["qr_code", "code_128"];
  try {
    if (typeof DetectorCtor.getSupportedFormats === "function") {
      const supported = await DetectorCtor.getSupportedFormats();
      const filtered = desired.filter((fmt) => supported.includes(fmt));
      if (filtered.length === 0) return null;
      return new DetectorCtor({ formats: filtered });
    }
    return new DetectorCtor({ formats: ["qr_code"] });
  } catch {
    try {
      return new DetectorCtor({ formats: ["qr_code"] });
    } catch {
      return null;
    }
  }
}

function cropSubRegion(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  cropX: number,
  cropY: number,
  cropW: number,
  cropH: number,
): { data: Uint8ClampedArray; width: number; height: number } {
  const x0 = Math.max(0, Math.min(width - 1, Math.floor(cropX)));
  const y0 = Math.max(0, Math.min(height - 1, Math.floor(cropY)));
  const w = Math.max(1, Math.min(width - x0, Math.floor(cropW)));
  const h = Math.max(1, Math.min(height - y0, Math.floor(cropH)));

  const out = new Uint8ClampedArray(w * h * 4);
  const srcStride = width * 4;
  const dstStride = w * 4;

  for (let row = 0; row < h; row += 1) {
    const srcStart = (y0 + row) * srcStride + x0 * 4;
    out.set(rgba.subarray(srcStart, srcStart + dstStride), row * dstStride);
  }

  return { data: out, width: w, height: h };
}

/**
 * Memindai piksel RGBA untuk menemukan QR Code maupun 1D Barcode Code-128B.
 * Juga memeriksa area stub kanan bila gambar yang dipindai adalah kartu tiket utuh.
 */
export function decodeTicketFromImageData(
  imageData: {
    data: Uint8ClampedArray;
    width: number;
    height: number;
  },
  options?: { liveVideo?: boolean },
): string | null {
  const { data, width, height } = imageData;
  if (width < 24 || height < 24) return null;

  // 1. Coba QR Code pada frame penuh
  const qrFull = jsQR(data, width, height, { inversionAttempts: "attemptBoth" });
  if (qrFull?.data?.trim()) {
    return qrFull.data.trim();
  }

  // 2. Coba 1D Barcode Code-128B pada frame penuh
  const code128Full = decodeCode128FromRgba(data, width, height);
  if (code128Full) {
    return code128Full;
  }

  // Pada mode kamera langsung (liveVideo), lewati crop kartu penuh agar CPU iOS/Firefox tidak membeku.
  if (options?.liveVideo) {
    return null;
  }

  // 3. Jika gambar lebar (misal kartu E-Tiket penuh 1800x760 atau tangkapan layar penuh),
  //    fokuskan ke area separuh kanan tempat stub QR + Barcode berada agar modul kecil terbaca jelas.
  if (width >= 640) {
    const rightStub = cropSubRegion(
      data,
      width,
      height,
      Math.floor(width * 0.52),
      0,
      Math.ceil(width * 0.48),
      height,
    );
    const qrRight = jsQR(rightStub.data, rightStub.width, rightStub.height, {
      inversionAttempts: "attemptBoth",
    });
    if (qrRight?.data?.trim()) {
      return qrRight.data.trim();
    }
    const code128Right = decodeCode128FromRgba(
      rightStub.data,
      rightStub.width,
      rightStub.height,
    );
    if (code128Right) {
      return code128Right;
    }
  }

  // 4. Fokus area bidik tengah (berguna saat QR berada agak jauh di tengah kamera)
  if (width >= 480 && height >= 480) {
    const centerBox = cropSubRegion(
      data,
      width,
      height,
      Math.floor(width * 0.18),
      Math.floor(height * 0.18),
      Math.floor(width * 0.64),
      Math.floor(height * 0.64),
    );
    const qrCenter = jsQR(centerBox.data, centerBox.width, centerBox.height, {
      inversionAttempts: "attemptBoth",
    });
    if (qrCenter?.data?.trim()) {
      return qrCenter.data.trim();
    }
  }

  return null;
}

/**
 * Memindai satu frame <video> kamera menggunakan gabungan Native BarcodeDetector (bila ada)
 * serta fallback murni jsQR + Code-128B di kanvas offscreen.
 */
export async function decodeTicketFromVideoFrame(
  video: HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement,
  nativeDetector?: NativeBarcodeDetector | null,
): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth < 32 || video.videoHeight < 32) {
    return null;
  }

  if (nativeDetector) {
    try {
      const results = await nativeDetector.detect(video);
      for (const hit of results) {
        if (hit.rawValue?.trim()) {
          return hit.rawValue.trim();
        }
      }
    } catch {
      // Lanjutkan ke mesin jsQR + Code-128B
    }
  }

  const maxDim = 720;
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
  const targetW = Math.max(64, Math.round(video.videoWidth * scale));
  const targetH = Math.max(64, Math.round(video.videoHeight * scale));

  if (scratchCanvas.width !== targetW) scratchCanvas.width = targetW;
  if (scratchCanvas.height !== targetH) scratchCanvas.height = targetH;

  const ctx = scratchCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(video, 0, 0, targetW, targetH);
  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  return decodeTicketFromImageData(imageData, { liveVideo: true });
}

/**
 * Memindai berkas gambar unggahan panitia/peserta (PNG/JPG/WebP screenshot E-Tiket).
 */
export async function decodeTicketFromImageFile(file: File): Promise<string | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new window.Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Berkas gambar tidak dapat dibaca."));
      img.src = objectUrl;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (natW < 16 || natH < 16) return null;

    const nativeDetector = await createSafeBarcodeDetector();
    if (nativeDetector) {
      try {
        const hits = await nativeDetector.detect(img);
        for (const hit of hits) {
          if (hit.rawValue?.trim()) {
            return hit.rawValue.trim();
          }
        }
      } catch {
        // Lanjutkan ke kanvas
      }
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    // Skala pertama: resolusi asli hingga 1800px (menjaga ketajaman PNG tiket 1800x760)
    const scale1 = Math.min(1, 1800 / Math.max(natW, natH));
    const w1 = Math.max(32, Math.round(natW * scale1));
    const h1 = Math.max(32, Math.round(natH * scale1));
    canvas.width = w1;
    canvas.height = h1;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w1, h1);
    ctx.drawImage(img, 0, 0, w1, h1);

    const pass1 = decodeTicketFromImageData(ctx.getImageData(0, 0, w1, h1));
    if (pass1) return pass1;

    // Skala kedua: downscale ke 960px (membantu bila screenshot HP beresolusi tinggi agak berbintik)
    if (Math.max(w1, h1) > 1000) {
      const scale2 = 960 / Math.max(natW, natH);
      const w2 = Math.max(32, Math.round(natW * scale2));
      const h2 = Math.max(32, Math.round(natH * scale2));
      canvas.width = w2;
      canvas.height = h2;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w2, h2);
      ctx.drawImage(img, 0, 0, w2, h2);
      const pass2 = decodeTicketFromImageData(ctx.getImageData(0, 0, w2, h2));
      if (pass2) return pass2;
    }

    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
