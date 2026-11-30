// File: app/composables/useTicketScanner.ts

import { nextTick, onUnmounted, ref, watch, type Ref } from "vue";

import {
  createSafeBarcodeDetector,
  decodeTicketFromImageFile,
  decodeTicketFromVideoFrame,
  type NativeBarcodeDetector,
} from "#shared/utils/tickets/scanner-client";

export type ScannerAudioTone = "success" | "warning" | "error";

export type CameraDeviceOption = {
  deviceId: string;
  label: string;
};

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function tryEnableContinuousFocus(stream: MediaStream): void {
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== "function") return;
  try {
    const caps = track.getCapabilities() as { focusMode?: string[] };
    if (Array.isArray(caps.focusMode) && caps.focusMode.includes("continuous")) {
      void track
        .applyConstraints({
          advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
        })
        .catch(() => undefined);
    }
  } catch {
    // Abaikan bila peramban tidak mendukung pembacaan kapabilitas fokus
  }
}

/**
 * Composable pemindai tiket universal:
 * - Manajemen stream kamera (getUserMedia, ganti facingMode, pilih deviceId)
 * - Loop deteksi frame via requestAnimationFrame + BarcodeDetector + jsQR + ISO Code-128B
 * - Pemindaian berkas gambar / screenshot tiket
 * - Sintesis nada audio Web Audio API (sukses, peringatan, galat)
 * - Pembersihan kamera, rAF, dan AudioContext otomatis saat unmount
 */
export function useTicketScanner(options: {
  paused: Ref<boolean>;
  onDetected: (rawText: string) => void;
}) {
  const kameraAktif = ref(false);
  const memulaiKamera = ref(false);
  const facingMode = ref<"environment" | "user">("environment");
  const daftarKamera = ref<CameraDeviceOption[]>([]);
  const selectedDeviceId = ref("");
  const galatKamera = ref<string | null>(null);
  const memprosesGambar = ref(false);

  const videoRef = ref<HTMLVideoElement | null>(null);
  let activeStream: MediaStream | null = null;
  let scratchCanvas: HTMLCanvasElement | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId: number | null = null;
  let stopLoopFn: (() => void) | null = null;
  let isUnmounted = false;
  let startRequestSeq = 0;

  /**
   * Membuka kunci Web Audio API secara sinkron di dalam event klik pengguna
   * agar nada chime/buzzer berbunyi di iOS Safari.
   */
  function unlockAudio(): void {
    if (!import.meta.client) return;
    try {
      const AudioCtor =
        window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx || audioCtx.state === "closed") {
        audioCtx = new AudioCtor();
      }
      if (audioCtx.state === "suspended") {
        void audioCtx.resume().catch(() => undefined);
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.01);
    } catch {
      // Abaikan bila peramban menolak inisialisasi audio
    }
  }

  function playAudioTone(type: ScannerAudioTone): void {
    if (!import.meta.client) return;
    try {
      const AudioCtor =
        window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx || audioCtx.state === "closed") {
        audioCtx = new AudioCtor();
      }
      if (audioCtx.state === "suspended") {
        void audioCtx.resume().catch(() => undefined);
      }
      const ctx = audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === "success") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else if (type === "warning") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(320, ctx.currentTime);
        osc.frequency.setValueAtTime(240, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      } else {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      }
    } catch {
      // Abaikan jika browser membatasi autoplay audio
    }
  }

  function hentikanStream(): void {
    if (activeStream) {
      activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
    }
    if (videoRef.value) {
      videoRef.value.srcObject = null;
    }
  }

  async function muatDaftarKamera(stream?: MediaStream | null): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videos = devices
        .filter((d) => d.kind === "videoinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Kamera ${idx + 1}`,
        }));
      daftarKamera.value = videos;

      const activeTrack = stream?.getVideoTracks()[0];
      const activeId = activeTrack?.getSettings?.().deviceId;
      if (activeId) {
        selectedDeviceId.value = activeId;
      }
    } catch {
      // Abaikan bila enumerasi perangkat ditolak
    }
  }

  async function mulaiStreamKamera(opts?: {
    deviceId?: string;
    facing?: "environment" | "user";
  }): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      galatKamera.value =
        "Peramban ini tidak menyediakan akses kamera (pastikan halaman dibuka melalui HTTPS di Safari/Chrome, bukan browser WhatsApp).";
      return;
    }

    const reqId = ++startRequestSeq;
    memulaiKamera.value = true;
    galatKamera.value = null;
    hentikanStream();

    const targetDevice = opts?.deviceId !== undefined ? opts.deviceId : selectedDeviceId.value;
    const targetFacing = opts?.facing ?? facingMode.value;

    const primaryConstraints: MediaStreamConstraints = targetDevice
      ? {
          video: {
            deviceId: { exact: targetDevice },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        }
      : {
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        };

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
    } catch (primaryErr) {
      const errName = (primaryErr as { name?: string })?.name ?? "";
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        kameraAktif.value = false;
        memulaiKamera.value = false;
        galatKamera.value =
          "Izin kamera ditolak. Izinkan akses kamera pada pengaturan peramban, atau buka tautan ini di Safari/Chrome bila sedang membuka dari WhatsApp.";
        return;
      }
      try {
        // Fallback universal untuk webcam laptop yang menolak resolusi/facingMode spesifik
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } catch (fallbackErr) {
        const fbName = (fallbackErr as { name?: string })?.name ?? "";
        kameraAktif.value = false;
        memulaiKamera.value = false;
        galatKamera.value =
          fbName === "NotReadableError"
            ? "Kamera sedang dipakai aplikasi lain. Tutup aplikasi kamera lain lalu coba lagi."
            : "Tidak dapat mengakses kamera. Pastikan izin kamera aktif dan halaman dibuka melalui HTTPS.";
        return;
      }
    }

    // Cegah kebocoran MediaStream bila komponen sudah unmount atau ada permintaan kamera lebih baru.
    if (isUnmounted || reqId !== startRequestSeq) {
      stream.getTracks().forEach((t) => t.stop());
      memulaiKamera.value = false;
      return;
    }

    activeStream = stream;
    tryEnableContinuousFocus(stream);

    // Aktifkan tampilan <video> sebelum memanggil .play() agar iOS Safari tidak macet hitam.
    kameraAktif.value = true;
    await nextTick();
    if (videoRef.value && !isUnmounted && reqId === startRequestSeq) {
      videoRef.value.srcObject = stream;
      await videoRef.value.play().catch(() => undefined);
    }
    memulaiKamera.value = false;
    await muatDaftarKamera(stream);
  }

  async function toggleKamera(): Promise<void> {
    unlockAudio();
    if (memulaiKamera.value) return;
    if (kameraAktif.value) {
      startRequestSeq += 1;
      hentikanStream();
      kameraAktif.value = false;
      return;
    }
    await mulaiStreamKamera();
  }

  async function gantiKamera(): Promise<void> {
    const modeBaru = facingMode.value === "environment" ? "user" : "environment";
    facingMode.value = modeBaru;
    selectedDeviceId.value = "";
    if (kameraAktif.value) {
      await mulaiStreamKamera({ deviceId: "", facing: modeBaru });
    }
  }

  async function pilihPerangkatKamera(deviceId: string): Promise<void> {
    selectedDeviceId.value = deviceId;
    if (kameraAktif.value) {
      await mulaiStreamKamera({ deviceId });
    }
  }

  async function decodeImageFile(file: File): Promise<string | null> {
    memprosesGambar.value = true;
    try {
      return await decodeTicketFromImageFile(file);
    } finally {
      memprosesGambar.value = false;
    }
  }

  watch(
    [kameraAktif, options.paused],
    ([active, isPaused], _prev, onCleanup) => {
      if (!import.meta.client || !active || isPaused) return;

      let cancelled = false;
      let nativeDetector: NativeBarcodeDetector | null = null;
      let inFlight = false;
      let lastScanTime = 0;

      if (!scratchCanvas && typeof document !== "undefined") {
        scratchCanvas = document.createElement("canvas");
      }

      void createSafeBarcodeDetector().then((det) => {
        if (!cancelled) {
          nativeDetector = det;
        }
      });

      const step = (timestamp: number) => {
        if (cancelled) return;
        const videoEl = videoRef.value;
        const canvasEl = scratchCanvas;

        const scanIntervalMs = nativeDetector ? 120 : 260;

        if (
          !inFlight &&
          videoEl &&
          canvasEl &&
          videoEl.readyState >= 2 &&
          timestamp - lastScanTime >= scanIntervalMs
        ) {
          inFlight = true;
          lastScanTime = timestamp;
          void decodeTicketFromVideoFrame(videoEl, canvasEl, nativeDetector)
            .then((decoded) => {
              if (!cancelled && decoded) {
                options.onDetected(decoded);
              }
            })
            .catch(() => {
              // Abaikan kesalahan satu frame dan lanjutkan pemindaian
            })
            .finally(() => {
              inFlight = false;
              if (!cancelled) {
                rafId = window.requestAnimationFrame(step);
              }
            });
          return;
        }

        if (!cancelled) {
          rafId = window.requestAnimationFrame(step);
        }
      };

      rafId = window.requestAnimationFrame(step);

      const stop = () => {
        cancelled = true;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      };
      stopLoopFn = stop;
      onCleanup(stop);
    },
    { flush: "post" },
  );

  onUnmounted(() => {
    isUnmounted = true;
    startRequestSeq += 1;
    stopLoopFn?.();
    stopLoopFn = null;
    hentikanStream();
    if (audioCtx && audioCtx.state !== "closed") {
      void audioCtx.close().catch(() => undefined);
    }
    audioCtx = null;
  });

  return {
    kameraAktif,
    memulaiKamera,
    facingMode,
    daftarKamera,
    selectedDeviceId,
    galatKamera,
    memprosesGambar,
    videoRef,
    unlockAudio,
    playAudioTone,
    toggleKamera,
    gantiKamera,
    pilihPerangkatKamera,
    decodeImageFile,
    hentikanStream,
  };
}
