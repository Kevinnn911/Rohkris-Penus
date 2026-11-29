// File: components/admin/tiket/PindaiTiket.tsx

"use client";

import Link from "next/link";
import { type ChangeEvent, useCallback, useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";
import {
  IconAlert,
  IconChat,
  IconCheck,
  IconChevronRight,
  IconEye,
  IconList,
  IconSearch,
  IconTicket,
  IconUpload,
  IconUsers,
} from "@/components/ui/Icons";
import {
  konfirmasiKehadiran,
  konfirmasiKehadiranAnggota,
  konfirmasiKupon,
  konfirmasiSemua,
  periksaKodeTiket,
  type TicketScanResult,
} from "@/lib/actions/scan-admin";
import { cn } from "@/lib/cn";
import { toWhatsappChatUrl } from "@/lib/forms/collective";
import {
  createSafeBarcodeDetector,
  decodeTicketFromImageFile,
  decodeTicketFromVideoFrame,
  type NativeBarcodeDetector,
} from "@/lib/tickets/scanner-client";

function playAudioTone(type: "success" | "warning" | "error") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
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

type ScanHistoryItem = {
  id: string;
  ticketCode: string;
  name: string;
  participantCount: number;
  status: "valid" | "already_checked_in";
  scannedAt: string;
};

type CameraDeviceOption = {
  deviceId: string;
  label: string;
};

function tryEnableContinuousFocus(stream: MediaStream) {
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

export function PindaiTiket({
  eventId,
  eventTitle,
  redemptionMode = "flexible",
}: {
  eventId: string;
  eventTitle: string;
  redemptionMode?: "flexible" | "all_in_one";
}) {
  const [manualInput, setManualInput] = useState("");
  const [kameraAktif, setKameraAktif] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [daftarKamera, setDaftarKamera] = useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [galatKamera, setGalatKamera] = useState<string | null>(null);
  const [memprosesGambar, setMemprosesGambar] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [scanResult, setScanResult] = useState<TicketScanResult | null>(null);
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [pending, startTransition] = useTransition();
  const [feedbackAksi, setFeedbackAksi] = useState<{ ok: boolean; message: string } | null>(null);

  const hentikanStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Auto-focus manual input field saat tidak ada tiket aktif
  useEffect(() => {
    if (!scanResult && inputRef.current) {
      inputRef.current.focus();
    }
  }, [scanResult]);

  // Hentikan stream kamera saat unmount
  useEffect(() => {
    return () => {
      hentikanStream();
    };
  }, [hentikanStream]);

  const muatDaftarKamera = useCallback(async (activeStream?: MediaStream | null) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videos = devices
        .filter((d) => d.kind === "videoinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Kamera ${idx + 1}`,
        }));
      setDaftarKamera(videos);

      const activeTrack = activeStream?.getVideoTracks()[0];
      const activeId = activeTrack?.getSettings?.().deviceId;
      if (activeId) {
        setSelectedDeviceId(activeId);
      }
    } catch {
      // Abaikan bila enumerasi perangkat ditolak
    }
  }, []);

  const mulaiStreamKamera = useCallback(
    async (opts?: { deviceId?: string; facing?: "environment" | "user" }) => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setGalatKamera(
          "Peramban ini tidak menyediakan akses kamera (pastikan halaman dibuka melalui HTTPS atau localhost).",
        );
        return;
      }

      setGalatKamera(null);
      hentikanStream();

      const targetDevice = opts?.deviceId ?? selectedDeviceId;
      const targetFacing = opts?.facing ?? facingMode;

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
      } catch {
        try {
          // Fallback universal untuk webcam laptop yang menolak resolusi/facingMode spesifik
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch {
          setKameraAktif(false);
          setGalatKamera(
            "Tidak dapat mengakses kamera. Pastikan izin kamera diizinkan pada peramban dan tidak sedang dipakai aplikasi lain.",
          );
          return;
        }
      }

      streamRef.current = stream;
      tryEnableContinuousFocus(stream);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setKameraAktif(true);
      await muatDaftarKamera(stream);
    },
    [facingMode, hentikanStream, muatDaftarKamera, selectedDeviceId],
  );

  async function toggleKamera() {
    if (kameraAktif) {
      hentikanStream();
      setKameraAktif(false);
      return;
    }
    await mulaiStreamKamera();
  }

  async function gantiKamera() {
    const modeBaru = facingMode === "environment" ? "user" : "environment";
    setFacingMode(modeBaru);
    setSelectedDeviceId("");
    if (kameraAktif) {
      await mulaiStreamKamera({ deviceId: "", facing: modeBaru });
    }
  }

  async function pilihPerangkatKamera(e: ChangeEvent<HTMLSelectElement>) {
    const nextId = e.target.value;
    setSelectedDeviceId(nextId);
    if (kameraAktif) {
      await mulaiStreamKamera({ deviceId: nextId });
    }
  }

  const prosesScan = useCallback(
    (rawText: string) => {
      if (!rawText.trim() || pending) return;
      setFeedbackAksi(null);

      startTransition(async () => {
        const res = await periksaKodeTiket(rawText, eventId);
        setScanResult(res);

        if (res.ok) {
          if (res.status === "already_checked_in") {
            playAudioTone("warning");
          } else {
            playAudioTone("success");
            if (res.autoConfirmed) {
              setFeedbackAksi({
                ok: true,
                message:
                  "Mode Semua Sekaligus aktif: Kehadiran dan seluruh kupon pada tiket ini telah otomatis dikonfirmasi.",
              });
            }
          }

          setHistory((prev) => [
            {
              id: res.ticket.id,
              ticketCode: res.ticket.ticketCode,
              name: res.ticket.attendeeName,
              participantCount: res.ticket.participantCount,
              status: res.status,
              scannedAt: new Date().toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }),
            },
            ...prev.slice(0, 19),
          ]);
        } else {
          playAudioTone("error");
        }
      });

      setManualInput("");
    },
    [pending, eventId],
  );

  const prosesScanRef = useRef(prosesScan);
  useEffect(() => {
    prosesScanRef.current = prosesScan;
  }, [prosesScan]);

  // Loop deteksi frame universal (Native BarcodeDetector + jsQR + ISO Code-128B 1D Barcode)
  useEffect(() => {
    if (!kameraAktif || scanResult) return;

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let nativeDetector: NativeBarcodeDetector | null = null;
    let inFlight = false;

    if (!scratchCanvasRef.current && typeof document !== "undefined") {
      scratchCanvasRef.current = document.createElement("canvas");
    }

    void createSafeBarcodeDetector().then((det) => {
      if (!cancelled) {
        nativeDetector = det;
      }
    });

    const tick = async () => {
      if (cancelled) return;
      const videoEl = videoRef.current;
      const canvasEl = scratchCanvasRef.current;

      if (!inFlight && videoEl && canvasEl && videoEl.readyState >= 2) {
        inFlight = true;
        try {
          const decoded = await decodeTicketFromVideoFrame(videoEl, canvasEl, nativeDetector);
          if (!cancelled && decoded) {
            prosesScanRef.current(decoded);
            inFlight = false;
            return;
          }
        } catch {
          // Abaikan kesalahan satu frame dan lanjutkan pemindaian
        }
        inFlight = false;
      }

      if (!cancelled) {
        timerId = setTimeout(tick, 95);
      }
    };

    timerId = setTimeout(tick, 120);

    return () => {
      cancelled = true;
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }, [kameraAktif, scanResult]);

  async function handleUnggahGambarTiket(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setGalatKamera(null);
    setFeedbackAksi(null);
    setMemprosesGambar(true);
    try {
      const decoded = await decodeTicketFromImageFile(file);
      if (!decoded) {
        playAudioTone("error");
        setFeedbackAksi({
          ok: false,
          message:
            "QR Code atau Barcode tidak ditemukan pada gambar tersebut. Pastikan gambar E-Tiket terlihat utuh dan jelas.",
        });
        return;
      }
      prosesScan(decoded);
    } catch {
      playAudioTone("error");
      setFeedbackAksi({
        ok: false,
        message: "Gagal membaca berkas gambar tiket. Coba unggah ulang gambar berformat PNG atau JPG.",
      });
    } finally {
      setMemprosesGambar(false);
    }
  }

  function handleCheckin() {
    if (!scanResult || !scanResult.ok) return;
    const ticketId = scanResult.ticket.id;
    startTransition(async () => {
      const res = await konfirmasiKehadiran(ticketId);
      setFeedbackAksi(res);
      if (res.ok) {
        playAudioTone("success");
        const nowIso = new Date().toISOString();
        setScanResult((prev) => {
          if (!prev || !prev.ok) return prev;
          return {
            ...prev,
            status: "already_checked_in",
            ticket: {
              ...prev.ticket,
              checkinStatus: "attended",
              checkinAt: prev.ticket.checkinAt ?? nowIso,
              participants: prev.ticket.participants.map((p) => ({
                ...p,
                checkinStatus: "attended",
                checkinAt: p.checkinAt ?? nowIso,
              })),
            },
          };
        });
      }
    });
  }

  function handleMemberCheckin(participantId: string) {
    if (!scanResult || !scanResult.ok) return;
    const ticketId = scanResult.ticket.id;
    startTransition(async () => {
      const res = await konfirmasiKehadiranAnggota(ticketId, participantId);
      setFeedbackAksi(res);
      if (res.ok) {
        playAudioTone("success");
        const nowIso = new Date().toISOString();
        setScanResult((prev) => {
          if (!prev || !prev.ok) return prev;
          const updatedParticipants = prev.ticket.participants.map((p) =>
            p.id === participantId
              ? { ...p, checkinStatus: "attended" as const, checkinAt: nowIso }
              : p,
          );
          const allDone =
            Boolean(res.allAttended) ||
            updatedParticipants.every((p) => p.checkinStatus === "attended");
          return {
            ...prev,
            status: allDone ? "already_checked_in" : prev.status,
            ticket: {
              ...prev.ticket,
              checkinStatus: allDone ? "attended" : prev.ticket.checkinStatus,
              checkinAt: allDone ? (prev.ticket.checkinAt ?? nowIso) : prev.ticket.checkinAt,
              participants: updatedParticipants,
            },
          };
        });
      }
    });
  }

  function handleClaimBenefit(benefitKey: string, qty: number | "all" = 1) {
    if (!scanResult || !scanResult.ok) return;
    const ticketId = scanResult.ticket.id;
    startTransition(async () => {
      const res = await konfirmasiKupon(ticketId, benefitKey, qty);
      setFeedbackAksi(res);
      if (res.ok) {
        playAudioTone("success");
        const nowIso = new Date().toISOString();
        setScanResult((prev) => {
          if (!prev || !prev.ok) return prev;
          return {
            ...prev,
            ticket: {
              ...prev.ticket,
              benefits: prev.ticket.benefits.map((b) => {
                if (b.key !== benefitKey) return b;
                const nextClaimed =
                  res.claimedQty ??
                  (qty === "all" ? b.totalQty : Math.min(b.totalQty, b.claimedQty + qty));
                const nextStatus = nextClaimed >= b.totalQty ? "claimed" : "unclaimed";
                return {
                  ...b,
                  claimedQty: nextClaimed,
                  status: nextStatus,
                  claimedAt: nowIso,
                };
              }),
            },
          };
        });
      }
    });
  }

  function handleClaimAll() {
    if (!scanResult || !scanResult.ok) return;
    const ticketId = scanResult.ticket.id;
    startTransition(async () => {
      const res = await konfirmasiSemua(ticketId);
      setFeedbackAksi(res);
      if (res.ok) {
        playAudioTone("success");
        const nowIso = new Date().toISOString();
        setScanResult((prev) => {
          if (!prev || !prev.ok) return prev;
          return {
            ...prev,
            status: "already_checked_in",
            ticket: {
              ...prev.ticket,
              checkinStatus: "attended",
              checkinAt: prev.ticket.checkinAt ?? nowIso,
              participants: prev.ticket.participants.map((p) => ({
                ...p,
                checkinStatus: "attended",
                checkinAt: p.checkinAt ?? nowIso,
              })),
              benefits: prev.ticket.benefits.map((b) => ({
                ...b,
                claimedQty: b.totalQty,
                status: "claimed",
                claimedAt: nowIso,
              })),
            },
          };
        });
      }
    });
  }

  function resetPemindai() {
    setScanResult(null);
    setFeedbackAksi(null);
    setManualInput("");
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }

  const activeTicket = scanResult && scanResult.ok ? scanResult.ticket : null;
  const repWhatsappUrl = activeTicket?.representativePhone
    ? toWhatsappChatUrl(activeTicket.representativePhone)
    : null;
  const attendedMembersCount = activeTicket
    ? activeTicket.participants.filter((p) => p.checkinStatus === "attended").length
    : 0;
  const hasUnattendedMembers = activeTicket
    ? activeTicket.participants.some((p) => p.checkinStatus === "unattended")
    : false;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Kolom Kiri: Kamera Scanner Universal, Unggah Gambar, & Input Manual */}
      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-3xl border border-navy-200/80 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-navy-950">Pemindai QR & Barcode 1D</h3>
              <p className="text-xs text-navy-500">Kegiatan: {eventTitle}</p>
              <span
                className={cn(
                  "mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  redemptionMode === "all_in_one"
                    ? "bg-gold-200 text-navy-950"
                    : "bg-navy-100 text-navy-700",
                )}
              >
                {redemptionMode === "all_in_one"
                  ? "Mode: Semua Sekaligus (Otomatis)"
                  : "Mode: Fleksibel (Per Pos / Anggota)"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {kameraAktif ? (
                <button
                  type="button"
                  onClick={gantiKamera}
                  className="rounded-full px-2.5 py-1 text-xs font-medium text-navy-700 ring-1 ring-inset ring-navy-200 hover:bg-navy-50"
                >
                  Balik Kamera
                </button>
              ) : null}
              <button
                type="button"
                onClick={toggleKamera}
                className={cn(
                  "pressable rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors",
                  kameraAktif
                    ? "bg-danger-600 text-white hover:bg-danger-700"
                    : "bg-navy-950 text-white hover:bg-navy-900",
                )}
              >
                {kameraAktif ? "Matikan Kamera" : "Nyalakan Kamera"}
              </button>
            </div>
          </div>

          {/* Pilihan Perangkat Kamera (Muncul bila Laptop/HP memiliki > 1 lensa/webcam) */}
          {kameraAktif && daftarKamera.length > 1 ? (
            <div className="mt-3">
              <label htmlFor="select-kamera-perangkat" className="sr-only">
                Pilih Perangkat Kamera
              </label>
              <select
                id="select-kamera-perangkat"
                value={selectedDeviceId}
                onChange={pilihPerangkatKamera}
                className="w-full rounded-xl border border-navy-200 bg-ivory-50 px-3 py-2 text-xs font-medium text-navy-900 focus:border-navy-950 focus:outline-none"
              >
                {daftarKamera.map((cam) => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {galatKamera ? (
            <p className="mt-3 rounded-xl border border-danger-600/20 bg-danger-50 px-3 py-2 text-xs font-medium text-danger-700">
              {galatKamera}
            </p>
          ) : null}

          {/* Video Preview */}
          <div className="relative mt-4 aspect-[4/3] w-full overflow-hidden rounded-2xl bg-navy-950">
            <video
              ref={videoRef}
              playsInline
              muted
              className={cn("h-full w-full object-cover", !kameraAktif && "hidden")}
            />
            {kameraAktif ? (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4">
                <div className="h-[62%] w-[82%] rounded-2xl border-2 border-gold-300 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                <span className="mt-2.5 rounded-full bg-navy-950/85 px-3 py-1 text-[11px] font-semibold text-ivory-50">
                  Arahkan ke QR Code atau Barcode Garis
                </span>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-navy-300">
                <IconTicket className="size-10 text-navy-400" />
                <p className="mt-2 text-sm font-medium text-white">Kamera belum dinyalakan</p>
                <p className="mt-1 max-w-xs text-xs text-navy-400">
                  Mendukung pemindaian QR Code maupun Barcode 1D di Laptop, Android, dan iPhone, atau unggah gambar E-Tiket di bawah.
                </p>
              </div>
            )}
          </div>

          {/* Unggah Gambar / Screenshot Tiket */}
          <div className="mt-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/*"
              onChange={handleUnggahGambarTiket}
              className="hidden"
            />
            <button
              type="button"
              disabled={memprosesGambar || pending}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-navy-200 bg-ivory-50 px-4 py-2.5 text-xs font-semibold text-navy-900 transition-colors hover:bg-ivory-100 disabled:opacity-50"
            >
              <IconUpload className="size-4 text-navy-700" />
              {memprosesGambar
                ? "Memindai Gambar Tiket..."
                : "Pindai dari Gambar / Screenshot Tiket"}
            </button>
          </div>

          {/* Form Input Manual atau Scanner Gun */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              prosesScan(manualInput);
            }}
            className="mt-4 space-y-2 border-t border-navy-100 pt-4"
          >
            <label htmlFor="input-scan-manual" className="block text-xs font-medium text-navy-700">
              Input Kode Tiket Manual / USB Barcode Scanner Gun
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="input-scan-manual"
                type="text"
                value={manualInput}
                placeholder="Misal: ROH-NATAL-7X9B2C"
                onChange={(e) => setManualInput(e.target.value)}
                className="min-h-11 w-full rounded-2xl border border-navy-200 px-4 font-mono text-sm uppercase placeholder:font-sans placeholder:normal-case focus:border-navy-950 focus:outline-none focus:ring-2 focus:ring-gold-200"
              />
              <Button type="submit" disabled={!manualInput.trim() || pending} className="shrink-0 px-4">
                <IconSearch className="size-4" />
                Cek
              </Button>
            </div>
            <p className="text-[11px] text-navy-500">
              Tips: Alat Barcode Scanner USB otomatis mengetik kode ke kolom di atas dan menekan Enter.
            </p>
          </form>
        </div>

        {/* Riwayat Pindaian Terkini */}
        <div className="rounded-3xl border border-navy-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-navy-100 pb-3">
            <h4 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-navy-600 uppercase">
              <IconList className="size-4" />
              Riwayat Pindaian Sesi Ini ({history.length})
            </h4>
            {history.length > 0 ? (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-[11px] font-medium text-navy-500 hover:text-navy-950"
              >
                Hapus
              </button>
            ) : null}
          </div>

          {history.length === 0 ? (
            <p className="mt-4 text-center text-xs text-navy-400">
              Belum ada tiket yang dipindai pada sesi ini.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-navy-50 text-xs">
              {history.map((h, i) => (
                <li key={`${h.id}-${i}`} className="flex items-center justify-between py-2">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-semibold text-navy-950">
                      {h.name}
                      {h.participantCount > 1 ? ` (${h.participantCount} Peserta)` : ""}
                    </p>
                    <p className="font-mono text-[11px] text-navy-500">{h.ticketCode}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                        h.status === "valid"
                          ? "bg-sage-100 text-sage-800"
                          : "bg-amber-100 text-amber-800",
                      )}
                    >
                      {h.status === "valid" ? "Valid" : "Sudah Check-in"}
                    </span>
                    <p className="mt-0.5 text-[10px] text-navy-400 tabular-nums">{h.scannedAt}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Kolom Kanan: Hasil Pindaian, Presensi Rombongan, & Penukaran Kupon */}
      <div className="space-y-6 lg:col-span-7">
        {feedbackAksi ? (
          <div
            role={feedbackAksi.ok ? "status" : "alert"}
            className={cn(
              "flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium",
              feedbackAksi.ok
                ? "border-sage-300 bg-sage-100 text-sage-800"
                : "border-danger-600/20 bg-danger-50 text-danger-700",
            )}
          >
            {feedbackAksi.ok ? (
              <IconCheck className="size-4 shrink-0 text-sage-700" />
            ) : (
              <IconAlert className="size-4 shrink-0" />
            )}
            <span>{feedbackAksi.message}</span>
          </div>
        ) : null}

        {!scanResult ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-navy-300 bg-white p-12 text-center shadow-sm">
            <div className="rounded-full bg-navy-50 p-4">
              <IconTicket className="size-12 text-navy-400" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-navy-950">Menunggu Pemindaian Tiket</h3>
            <p className="mt-1 max-w-sm text-sm text-navy-600">
              Arahkan kamera ke QR Code atau Barcode 1D peserta, unggah gambar tiket, atau ketik kode tiket secara manual.
            </p>
          </div>
        ) : !scanResult.ok ? (
          <div className="rounded-3xl border-2 border-danger-500 bg-white p-6 shadow-md">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-danger-100 p-3 text-danger-700">
                <IconAlert className="size-8" />
              </div>
              <div className="flex-1">
                <span className="inline-block rounded-md bg-danger-100 px-2.5 py-1 text-xs font-bold tracking-wider text-danger-700 uppercase">
                  Tiket Tidak Valid
                </span>
                <h3 className="mt-2 text-xl font-bold text-navy-950">Pemeriksaan Gagal</h3>
                <p className="mt-1 text-sm leading-relaxed text-danger-800">{scanResult.message}</p>
                <div className="mt-6">
                  <Button type="button" variant="secondary" onClick={resetPemindai}>
                    Pindai Tiket Berikutnya
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "overflow-hidden rounded-3xl border-2 bg-white shadow-lg transition-all",
              scanResult.status === "already_checked_in"
                ? "border-amber-400 ring-4 ring-amber-100"
                : "border-sage-500 ring-4 ring-sage-100",
            )}
          >
            {/* Banner Status Besar */}
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-2 px-6 py-4 font-bold text-white",
                scanResult.status === "already_checked_in" ? "bg-amber-600" : "bg-sage-600",
              )}
            >
              <div className="flex items-center gap-2">
                <IconCheck className="size-5" />
                <span className="text-base tracking-wider uppercase">
                  {scanResult.status === "already_checked_in"
                    ? "Tiket Sudah Check-in Lengkap"
                    : "Tiket Valid & Terdaftar"}
                </span>
              </div>
              <span className="rounded-md bg-white/20 px-2.5 py-0.5 font-mono text-sm">
                {scanResult.ticket.ticketCode}
              </span>
            </div>

            <div className="space-y-6 p-6">
              {/* Detail Peserta / Perwakilan Pendaftar */}
              <div className="border-b border-navy-100 pb-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-navy-400 uppercase">
                      {scanResult.ticket.participantCount > 1
                        ? "Perwakilan Pendaftar Rombongan"
                        : "Nama Peserta"}
                    </p>
                    <h2 className="mt-1 text-2xl font-black text-navy-950">
                      {scanResult.ticket.attendeeName}
                    </h2>
                  </div>

                  {scanResult.ticket.participantCount > 1 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-navy-950 bg-gold-200 px-3 py-1 text-xs font-extrabold text-navy-950">
                      <IconUsers className="size-3.5" />
                      Rombongan {scanResult.ticket.participantCount} Peserta
                    </span>
                  ) : null}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-navy-600">
                  {scanResult.ticket.representativeName &&
                  scanResult.ticket.representativeName.toLowerCase() !==
                    scanResult.ticket.attendeeName.toLowerCase() ? (
                    <span>
                      Perwakilan: <strong>{scanResult.ticket.representativeName}</strong>
                    </span>
                  ) : null}
                  {scanResult.ticket.representativePhone ? (
                    <span>
                      WA Perwakilan:{" "}
                      <strong className="font-mono">{scanResult.ticket.representativePhone}</strong>
                    </span>
                  ) : null}
                  {scanResult.ticket.attendeeEmail ? (
                    <span>
                      Email: <strong>{scanResult.ticket.attendeeEmail}</strong>
                    </span>
                  ) : null}
                  <span>
                    Kegiatan: <strong>{scanResult.ticket.eventTitle}</strong>
                  </span>
                </div>

                {repWhatsappUrl ? (
                  <div className="mt-3">
                    <a
                      href={repWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-sage-600/30 bg-sage-50 px-3 py-1.5 text-xs font-bold text-sage-800 hover:bg-sage-100"
                    >
                      <IconChat className="size-3.5" />
                      Hubungi WA Perwakilan
                    </a>
                  </div>
                ) : null}
              </div>

              {/* Status Kehadiran Utama & Tombol Hadir Semua */}
              <div className="rounded-2xl border border-navy-100 bg-navy-50/70 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-navy-500 uppercase">
                      Status Kehadiran
                    </p>
                    {scanResult.ticket.checkinStatus === "attended" && !hasUnattendedMembers ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sage-800">
                        <span className="inline-flex items-center gap-1 text-sm font-bold">
                          <IconCheck className="size-4 text-sage-600" />
                          {scanResult.ticket.participantCount > 1
                            ? `Seluruh Rombongan Hadir (${scanResult.ticket.participantCount} Peserta)`
                            : "Sudah Hadir"}
                        </span>
                        {scanResult.ticket.checkinAt ? (
                          <span className="text-xs text-navy-500">
                            pada{" "}
                            {new Date(scanResult.ticket.checkinAt).toLocaleTimeString("id-ID", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                            {scanResult.ticket.checkedInByName
                              ? ` (${scanResult.ticket.checkedInByName})`
                              : ""}
                          </span>
                        ) : null}
                      </div>
                    ) : scanResult.ticket.participants.length > 0 && attendedMembersCount > 0 ? (
                      <p className="mt-1 text-sm font-semibold text-amber-800 tabular-nums">
                        Hadir Sebagian ({attendedMembersCount}/{scanResult.ticket.participants.length} Peserta)
                      </p>
                    ) : (
                      <p className="mt-1 text-sm font-semibold text-amber-700">
                        Belum Terdaftar Hadir
                      </p>
                    )}
                  </div>

                  {scanResult.ticket.checkinStatus === "unattended" || hasUnattendedMembers ? (
                    <Button
                      type="button"
                      onClick={handleCheckin}
                      disabled={pending}
                      className="shrink-0"
                    >
                      <IconCheck className="size-4" />
                      {scanResult.ticket.participants.length > 1
                        ? "Hadir Semua Rombongan"
                        : "Konfirmasi Hadir (Presensi)"}
                    </Button>
                  ) : (
                    <span className="rounded-full bg-sage-200/80 px-3 py-1 text-xs font-bold text-sage-800">
                      Telah Dikonfirmasi
                    </span>
                  )}
                </div>

                {/* Daftar Anggota Rombongan untuk Presensi Per Orang */}
                {scanResult.ticket.participants.length > 0 ? (
                  <div className="mt-4 space-y-2 border-t border-navy-200/80 pt-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-navy-800">
                        Daftar Anggota Peserta ({attendedMembersCount}/{scanResult.ticket.participants.length} Hadir)
                      </span>
                      <span className="text-[11px] text-navy-500">
                        Klik Hadir per anggota bila datang terpisah
                      </span>
                    </div>
                    <ul className="divide-y divide-navy-100 rounded-xl border border-navy-200/80 bg-white px-3.5">
                      {scanResult.ticket.participants.map((member, idx) => {
                        const memberAttended = member.checkinStatus === "attended";
                        return (
                          <li
                            key={member.id}
                            className="flex items-center justify-between gap-3 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-navy-950">
                                <span className="mr-1.5 font-mono text-navy-500 tabular-nums">
                                  {idx + 1}.
                                </span>
                                {member.name}
                                {member.note ? (
                                  <span className="ml-1.5 font-normal text-navy-500">
                                    ({member.note})
                                  </span>
                                ) : null}
                              </p>
                              {memberAttended && member.checkinAt ? (
                                <p className="text-[11px] text-sage-700 tabular-nums">
                                  Hadir pukul{" "}
                                  {new Date(member.checkinAt).toLocaleTimeString("id-ID", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              ) : null}
                            </div>

                            {memberAttended ? (
                              <span className="shrink-0 rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-bold text-sage-800">
                                Sudah Hadir
                              </span>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={pending}
                                onClick={() => handleMemberCheckin(member.id)}
                                className="shrink-0 text-xs"
                              >
                                Hadir
                              </Button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </div>

              {/* Penukaran Kupon / Manfaat (Mendukung Kuantitas Rombongan Nx) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-navy-950">Kupon & Manfaat Tiket</h4>
                  {scanResult.ticket.benefits.some((b) => b.status === "unclaimed") ||
                  scanResult.ticket.checkinStatus === "unattended" ||
                  hasUnattendedMembers ? (
                    <button
                      type="button"
                      onClick={handleClaimAll}
                      disabled={pending}
                      className="text-xs font-bold text-navy-950 underline underline-offset-4 hover:text-navy-700 disabled:opacity-50"
                    >
                      Konfirmasi Semua Sekaligus
                    </button>
                  ) : null}
                </div>

                {scanResult.ticket.benefits.length === 0 ? (
                  <p className="text-xs text-navy-500">
                    Tidak ada kupon yang dikonfigurasikan pada tiket ini.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {scanResult.ticket.benefits.map((b) => {
                      const isClaimed = b.status === "claimed" || b.claimedQty >= b.totalQty;
                      const remaining = Math.max(0, b.totalQty - b.claimedQty);
                      return (
                        <div
                          key={b.id}
                          className={cn(
                            "flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition-colors",
                            isClaimed
                              ? "border-sage-200 bg-sage-50/70"
                              : "border-navy-200 bg-white shadow-sm",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-navy-950">{b.name}</p>
                              <p className="text-[11px] text-navy-500 tabular-nums">
                                {isClaimed ? (
                                  <span className="font-medium text-sage-700">
                                    Sudah Ditukar Semua
                                  </span>
                                ) : b.totalQty > 1 ? (
                                  <span>Sisa {remaining} dari {b.totalQty} kupon</span>
                                ) : (
                                  "Belum Ditukar"
                                )}
                                {b.claimedAt
                                  ? ` (${new Date(b.claimedAt).toLocaleTimeString("id-ID", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })})`
                                  : ""}
                              </p>
                            </div>
                            {b.totalQty > 1 ? (
                              <span
                                className={cn(
                                  "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                                  isClaimed
                                    ? "bg-sage-200/80 text-sage-800"
                                    : "border border-navy-950 bg-gold-200 text-navy-950",
                                )}
                              >
                                {b.claimedQty}/{b.totalQty}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {isClaimed ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled
                                className="text-xs"
                              >
                                Selesai
                              </Button>
                            ) : b.totalQty > 1 ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  disabled={pending}
                                  onClick={() => handleClaimBenefit(b.key, 1)}
                                  className="text-xs"
                                >
                                  +1 Tukar
                                </Button>
                                {remaining > 1 ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    disabled={pending}
                                    onClick={() => handleClaimBenefit(b.key, "all")}
                                    className="text-xs"
                                  >
                                    Tukar Semua ({remaining})
                                  </Button>
                                ) : null}
                              </>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                disabled={pending}
                                onClick={() => handleClaimBenefit(b.key, 1)}
                                className="text-xs"
                              >
                                Tukar Kupon
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tombol Pindai Berikutnya */}
              <div className="flex items-center justify-between border-t border-navy-100 pt-4">
                <Link
                  href={`/admin/kegiatan/${eventId}/tiket`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-600 hover:text-navy-950"
                >
                  <IconEye className="size-3.5" />
                  Lihat Seluruh Tiket
                </Link>

                <Button type="button" onClick={resetPemindai} className="px-6">
                  Pindai Tiket Berikutnya
                  <IconChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
