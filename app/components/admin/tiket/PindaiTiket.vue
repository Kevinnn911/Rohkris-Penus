<!-- File: app/components/admin/tiket/PindaiTiket.vue -->
<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";

import type { TicketScanResult } from "#shared/types/tiket";
import { cn } from "#shared/utils/cn";
import { TIMEZONE } from "#shared/utils/date";
import { toWhatsappChatUrl } from "#shared/utils/forms/collective";

type ScanHistoryItem = {
  id: string;
  ticketCode: string;
  name: string;
  participantCount: number;
  status: "valid" | "already_checked_in";
  scannedAt: string;
};

const props = withDefaults(
  defineProps<{
    eventId: string;
    eventTitle: string;
    redemptionMode?: "flexible" | "all_in_one";
  }>(),
  {
    redemptionMode: "flexible",
  },
);

const manualInput = ref("");
const inputRef = ref<HTMLInputElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const resultPanelRef = ref<HTMLDivElement | null>(null);

const scanResult = ref<TicketScanResult | null>(null);
const history = ref<ScanHistoryItem[]>([]);
const pending = ref(false);
const lastScannedRaw = ref<string | null>(null);
const lastDismissedRaw = ref<string | null>(null);
const lastDismissedAt = ref(0);
const feedbackAksi = ref<{ ok: boolean; message: string } | null>(null);

const SAME_CODE_COOLDOWN_MS = 2_500;
const INSPECT_TIMEOUT_MS = 10_000;

const scannerPaused = computed(() => Boolean(scanResult.value) || pending.value);

const {
  kameraAktif,
  memulaiKamera,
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
} = useTicketScanner({
  paused: scannerPaused,
  onDetected: (rawText) => {
    const clean = rawText.trim();
    if (
      clean &&
      lastDismissedRaw.value === clean &&
      Date.now() - lastDismissedAt.value < SAME_CODE_COOLDOWN_MS
    ) {
      return;
    }
    void prosesScan(rawText, { fromCamera: true });
  },
});

function isDesktopFinePointer(): boolean {
  if (!import.meta.client || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(pointer: fine)").matches;
}

function focusManualInput(): void {
  if (!scanResult.value && !kameraAktif.value && isDesktopFinePointer() && inputRef.value) {
    inputRef.value.focus();
  }
}

onMounted(() => {
  focusManualInput();
});

watch(scanResult, (val) => {
  if (!val) {
    void nextTick(() => {
      focusManualInput();
    });
    return;
  }
  if (import.meta.client && window.innerWidth < 1024) {
    void nextTick(() => {
      resultPanelRef.value?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
});

function formatJamDetik(date: Date): string {
  return date.toLocaleTimeString("id-ID", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatJamMenit(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function refreshActiveTicket(ticketCode: string): Promise<void> {
  try {
    const res = await $fetch<TicketScanResult>("/api/admin/tickets/inspect", {
      method: "POST",
      body: {
        scannedText: ticketCode,
        expectedEventId: props.eventId,
      },
    });
    if (res.ok) {
      scanResult.value = res;
    }
  } catch {
    // Abaikan jika refresh diam-diam gagal
  }
}

async function prosesScan(
  rawText: string,
  opts?: { fromCamera?: boolean },
): Promise<void> {
  const trimmed = rawText.trim();
  if (!trimmed || pending.value) return;

  if (!opts?.fromCamera) {
    unlockAudio();
  }

  feedbackAksi.value = null;
  pending.value = true;
  lastScannedRaw.value = trimmed;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), INSPECT_TIMEOUT_MS);

  try {
    const res = await $fetch<TicketScanResult>("/api/admin/tickets/inspect", {
      method: "POST",
      body: {
        scannedText: trimmed,
        expectedEventId: props.eventId,
      },
      signal: controller.signal,
    });
    scanResult.value = res;

    if (res.ok) {
      manualInput.value = "";
      if (res.status === "already_checked_in") {
        playAudioTone("warning");
      } else {
        playAudioTone("success");
        if (res.autoConfirmed) {
          feedbackAksi.value = {
            ok: true,
            message:
              "Mode Semua Sekaligus aktif: Kehadiran dan seluruh kupon pada tiket ini telah otomatis dikonfirmasi.",
          };
        }
      }

      history.value = [
        {
          id: res.ticket.id,
          ticketCode: res.ticket.ticketCode,
          name: res.ticket.attendeeName,
          participantCount: res.ticket.participantCount,
          status: res.status,
          scannedAt: formatJamDetik(new Date()),
        },
        ...history.value.slice(0, 19),
      ];
    } else {
      playAudioTone("error");
    }
  } catch (err) {
    playAudioTone("error");
    const isAbort = (err as { name?: string })?.name === "AbortError";
    const parsed = parseAdminFetchError(
      err,
      isAbort
        ? "Server tidak merespons dalam 10 detik. Periksa koneksi Wi-Fi lalu tekan Coba Lagi."
        : "Gagal menghubungi server pemindai. Periksa koneksi lalu coba lagi.",
    );
    scanResult.value = {
      ok: false,
      message: parsed.message,
    };
  } finally {
    clearTimeout(timeoutId);
    pending.value = false;
  }
}

async function handleUnggahGambarTiket(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;

  galatKamera.value = null;
  feedbackAksi.value = null;
  try {
    const decoded = await decodeImageFile(file);
    if (!decoded) {
      playAudioTone("error");
      feedbackAksi.value = {
        ok: false,
        message:
          "QR Code atau Barcode tidak ditemukan pada gambar tersebut. Pastikan gambar E-Tiket terlihat utuh dan jelas.",
      };
      return;
    }
    await prosesScan(decoded);
  } catch {
    playAudioTone("error");
    feedbackAksi.value = {
      ok: false,
      message:
        "Gagal membaca berkas gambar tiket. Coba unggah ulang gambar berformat PNG atau JPG.",
    };
  }
}

async function handleCheckin(): Promise<void> {
  if (!scanResult.value || !scanResult.value.ok) return;
  const ticketId = scanResult.value.ticket.id;
  const ticketCode = scanResult.value.ticket.ticketCode;
  pending.value = true;
  try {
    const res = await $fetch<{ ok: boolean; message: string; checkinAt?: string }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/checkin`,
      { method: "POST" },
    );
    feedbackAksi.value = res;
    if (res.ok && scanResult.value && scanResult.value.ok) {
      playAudioTone("success");
      const nowIso = new Date().toISOString();
      scanResult.value = {
        ...scanResult.value,
        status: "already_checked_in",
        ticket: {
          ...scanResult.value.ticket,
          checkinStatus: "attended",
          checkinAt: scanResult.value.ticket.checkinAt ?? nowIso,
          participants: scanResult.value.ticket.participants.map((p) => ({
            ...p,
            checkinStatus: "attended",
            checkinAt: p.checkinAt ?? nowIso,
          })),
        },
      };
    } else if (!res.ok) {
      playAudioTone("warning");
      await refreshActiveTicket(ticketCode);
    }
  } catch (err) {
    feedbackAksi.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mengonfirmasi presensi.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleMemberCheckin(participantId: string): Promise<void> {
  if (!scanResult.value || !scanResult.value.ok) return;
  const ticketId = scanResult.value.ticket.id;
  const ticketCode = scanResult.value.ticket.ticketCode;
  pending.value = true;
  try {
    const res = await $fetch<{ ok: boolean; message: string; allAttended?: boolean }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/members/${encodeURIComponent(participantId)}/checkin`,
      { method: "POST" },
    );
    feedbackAksi.value = res;
    if (res.ok && scanResult.value && scanResult.value.ok) {
      playAudioTone("success");
      const nowIso = new Date().toISOString();
      const updatedParticipants = scanResult.value.ticket.participants.map((p) =>
        p.id === participantId
          ? { ...p, checkinStatus: "attended" as const, checkinAt: nowIso }
          : p,
      );
      const allDone =
        Boolean(res.allAttended) ||
        updatedParticipants.every((p) => p.checkinStatus === "attended");
      scanResult.value = {
        ...scanResult.value,
        status: allDone ? "already_checked_in" : scanResult.value.status,
        ticket: {
          ...scanResult.value.ticket,
          checkinStatus: allDone ? "attended" : scanResult.value.ticket.checkinStatus,
          checkinAt: allDone ? (scanResult.value.ticket.checkinAt ?? nowIso) : scanResult.value.ticket.checkinAt,
          participants: updatedParticipants,
        },
      };
    } else if (!res.ok) {
      playAudioTone("warning");
      await refreshActiveTicket(ticketCode);
    }
  } catch (err) {
    feedbackAksi.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mencatat kehadiran anggota.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleClaimBenefit(benefitKey: string, qty: number | "all" = 1): Promise<void> {
  if (!scanResult.value || !scanResult.value.ok) return;
  const ticketId = scanResult.value.ticket.id;
  const ticketCode = scanResult.value.ticket.ticketCode;
  pending.value = true;
  try {
    const res = await $fetch<{
      ok: boolean;
      message: string;
      claimedAt?: string;
      claimedQty?: number;
      totalQty?: number;
    }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/benefits/${encodeURIComponent(benefitKey)}/claim`,
      {
        method: "POST",
        body: { qty },
      },
    );
    feedbackAksi.value = res;
    if (res.ok && scanResult.value && scanResult.value.ok) {
      playAudioTone("success");
      const nowIso = new Date().toISOString();
      scanResult.value = {
        ...scanResult.value,
        ticket: {
          ...scanResult.value.ticket,
          benefits: scanResult.value.ticket.benefits.map((b) => {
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
    } else if (!res.ok) {
      playAudioTone("warning");
      await refreshActiveTicket(ticketCode);
    }
  } catch (err) {
    feedbackAksi.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal memproses penukaran kupon.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleClaimAll(): Promise<void> {
  if (!scanResult.value || !scanResult.value.ok) return;
  const ticketId = scanResult.value.ticket.id;
  const ticketCode = scanResult.value.ticket.ticketCode;
  pending.value = true;
  try {
    const res = await $fetch<{ ok: boolean; message: string }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/claim-all`,
      { method: "POST" },
    );
    feedbackAksi.value = res;
    if (res.ok && scanResult.value && scanResult.value.ok) {
      playAudioTone("success");
      const nowIso = new Date().toISOString();
      scanResult.value = {
        ...scanResult.value,
        status: "already_checked_in",
        ticket: {
          ...scanResult.value.ticket,
          checkinStatus: "attended",
          checkinAt: scanResult.value.ticket.checkinAt ?? nowIso,
          participants: scanResult.value.ticket.participants.map((p) => ({
            ...p,
            checkinStatus: "attended",
            checkinAt: p.checkinAt ?? nowIso,
          })),
          benefits: scanResult.value.ticket.benefits.map((b) => ({
            ...b,
            claimedQty: b.totalQty,
            status: "claimed",
            claimedAt: nowIso,
          })),
        },
      };
    } else if (!res.ok) {
      playAudioTone("warning");
      await refreshActiveTicket(ticketCode);
    }
  } catch (err) {
    feedbackAksi.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mengonfirmasi semua sekaligus.").message,
    };
  } finally {
    pending.value = false;
  }
}

function resetPemindai(): void {
  if (lastScannedRaw.value) {
    lastDismissedRaw.value = lastScannedRaw.value;
    lastDismissedAt.value = Date.now();
  }
  scanResult.value = null;
  feedbackAksi.value = null;
  manualInput.value = "";
  focusManualInput();
}

function cobaLagiScan(): void {
  if (!lastScannedRaw.value) return;
  scanResult.value = null;
  void prosesScan(lastScannedRaw.value);
}

const activeTicket = computed(() =>
  scanResult.value && scanResult.value.ok ? scanResult.value.ticket : null,
);
const repWhatsappUrl = computed(() =>
  activeTicket.value?.representativePhone
    ? toWhatsappChatUrl(activeTicket.value.representativePhone)
    : null,
);
const attendedMembersCount = computed(() =>
  activeTicket.value
    ? activeTicket.value.participants.filter((p) => p.checkinStatus === "attended").length
    : 0,
);
const hasUnattendedMembers = computed(() =>
  activeTicket.value
    ? activeTicket.value.participants.some((p) => p.checkinStatus === "unattended")
    : false,
);
const hasPendingActions = computed(() => {
  if (!activeTicket.value) return false;
  return (
    activeTicket.value.benefits.some((b) => b.status === "unclaimed") ||
    activeTicket.value.checkinStatus === "unattended" ||
    hasUnattendedMembers.value
  );
});
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-12">
    <!-- Kolom Kiri: Kamera Scanner Universal, Unggah Gambar, & Input Manual -->
    <div class="space-y-6 lg:col-span-5">
      <div class="rounded-3xl border border-navy-200/80 bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 class="font-semibold text-navy-950">Pemindai QR &amp; Barcode 1D</h3>
            <p class="text-xs text-navy-500">Kegiatan: {{ props.eventTitle }}</p>
            <span
              :class="
                cn(
                  'mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                  props.redemptionMode === 'all_in_one'
                    ? 'bg-gold-200 text-navy-950'
                    : 'bg-navy-100 text-navy-700',
                )
              "
            >
              {{
                props.redemptionMode === "all_in_one"
                  ? "Mode: Semua Sekaligus (Otomatis)"
                  : "Mode: Fleksibel (Per Pos / Anggota)"
              }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              v-if="kameraAktif"
              type="button"
              :disabled="memulaiKamera"
              class="min-h-11 rounded-full px-3.5 py-2 text-xs font-medium text-navy-700 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 disabled:opacity-50"
              @click="gantiKamera"
            >
              Balik Kamera
            </button>
            <button
              type="button"
              :disabled="memulaiKamera"
              :class="
                cn(
                  'pressable min-h-11 rounded-full px-4 py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60',
                  kameraAktif
                    ? 'bg-danger-600 text-white hover:bg-danger-700'
                    : 'bg-navy-950 text-white hover:bg-navy-900',
                )
              "
              @click="toggleKamera"
            >
              {{
                memulaiKamera
                  ? "Menyalakan..."
                  : kameraAktif
                    ? "Matikan Kamera"
                    : "Nyalakan Kamera"
              }}
            </button>
          </div>
        </div>

        <!-- Pilihan Perangkat Kamera -->
        <div v-if="kameraAktif && daftarKamera.length > 1" class="mt-3">
          <label for="select-kamera-perangkat" class="sr-only">Pilih Perangkat Kamera</label>
          <select
            id="select-kamera-perangkat"
            :value="selectedDeviceId"
            class="w-full rounded-xl border border-navy-200 bg-ivory-50 px-3 py-2 text-xs font-medium text-navy-900 focus:border-navy-950 focus:outline-none"
            @change="pilihPerangkatKamera(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="cam in daftarKamera" :key="cam.deviceId" :value="cam.deviceId">
              {{ cam.label }}
            </option>
          </select>
        </div>

        <p
          v-if="galatKamera"
          class="mt-3 rounded-xl border border-danger-600/20 bg-danger-50 px-3 py-2 text-xs font-medium text-danger-700"
        >
          {{ galatKamera }}
        </p>

        <!-- Video Preview (tanpa display:none agar iOS Safari tidak membeku hitam) -->
        <div class="relative mt-4 aspect-[4/3] w-full overflow-hidden rounded-2xl bg-navy-950">
          <video
            ref="videoRef"
            playsinline
            muted
            :class="
              cn(
                'h-full w-full object-cover transition-opacity duration-150',
                kameraAktif ? 'opacity-100' : 'pointer-events-none opacity-0',
              )
            "
          />
          <div
            v-if="kameraAktif"
            class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4"
          >
            <div class="h-[62%] w-[82%] rounded-2xl border-2 border-gold-300 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
            <span class="mt-2.5 rounded-full bg-navy-950/85 px-3 py-1 text-[11px] font-semibold text-ivory-50">
              Arahkan ke QR Code atau Barcode Garis
            </span>
          </div>
          <div
            v-else
            class="absolute inset-0 flex h-full flex-col items-center justify-center p-6 text-center text-navy-300"
          >
            <UiIcon name="ticket" class="size-10 text-navy-400" />
            <p class="mt-2 text-sm font-medium text-white">Kamera belum dinyalakan</p>
            <p class="mt-1 max-w-xs text-xs text-navy-400">
              Mendukung pemindaian QR Code maupun Barcode 1D di Laptop, Android, dan iPhone, atau unggah gambar E-Tiket di bawah.
            </p>
          </div>
        </div>

        <!-- Unggah Gambar / Screenshot Tiket -->
        <div class="mt-3">
          <input
            ref="fileInputRef"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            class="hidden"
            @change="handleUnggahGambarTiket"
          >
          <button
            type="button"
            :disabled="memprosesGambar || pending"
            class="flex w-full items-center justify-center gap-2 rounded-2xl border border-navy-200 bg-ivory-50 px-4 py-2.5 text-xs font-semibold text-navy-900 transition-colors hover:bg-ivory-100 disabled:opacity-50"
            @click="fileInputRef?.click()"
          >
            <UiIcon name="upload" class="size-4 text-navy-700" />
            {{
              memprosesGambar
                ? "Memindai Gambar Tiket\u2026"
                : "Pindai dari Gambar / Screenshot Tiket"
            }}
          </button>
        </div>

        <!-- Form Input Manual atau Scanner Gun -->
        <form
          class="mt-4 space-y-2 border-t border-navy-100 pt-4"
          @submit.prevent="prosesScan(manualInput)"
        >
          <label for="input-scan-manual" class="block text-xs font-medium text-navy-700">
            Input Kode Tiket Manual / USB Barcode Scanner Gun
          </label>
          <div class="flex gap-2">
            <input
              id="input-scan-manual"
              ref="inputRef"
              v-model="manualInput"
              type="text"
              placeholder="Misal: ROH-NATAL-7X9B2C"
              class="min-h-11 w-full rounded-2xl border border-navy-200 px-4 font-mono text-sm uppercase placeholder:font-sans placeholder:normal-case focus:border-navy-950 focus:outline-none focus:ring-2 focus:ring-gold-200"
            >
            <UiButton
              type="submit"
              :disabled="!manualInput.trim() || pending"
              class="shrink-0 px-4"
            >
              <UiIcon name="search" class="size-4" />
              Cek
            </UiButton>
          </div>
          <p class="text-[11px] text-navy-500">
            Tips: Alat Barcode Scanner USB otomatis mengetik kode ke kolom di atas dan menekan Enter.
          </p>
        </form>
      </div>

      <!-- Riwayat Pindaian Terkini -->
      <div class="rounded-3xl border border-navy-200/80 bg-white p-5 shadow-sm">
        <div class="flex items-center justify-between border-b border-navy-100 pb-3">
          <h4 class="flex items-center gap-2 text-xs font-semibold tracking-wider text-navy-600 uppercase">
            <UiIcon name="list" class="size-4" />
            Riwayat Pindaian Sesi Ini ({{ history.length }})
          </h4>
          <button
            v-if="history.length > 0"
            type="button"
            class="text-[11px] font-medium text-navy-500 hover:text-navy-950"
            @click="history = []"
          >
            Hapus
          </button>
        </div>

        <p v-if="history.length === 0" class="mt-4 text-center text-xs text-navy-400">
          Belum ada tiket yang dipindai pada sesi ini.
        </p>
        <ul v-else class="mt-3 divide-y divide-navy-50 text-xs">
          <li
            v-for="(h, i) in history"
            :key="`${h.id}-${i}`"
            class="flex items-center justify-between py-2"
          >
            <div class="min-w-0 pr-2">
              <p class="truncate font-semibold text-navy-950">
                {{ h.name }}
                {{ h.participantCount > 1 ? ` (${h.participantCount} Peserta)` : "" }}
              </p>
              <p class="font-mono text-[11px] text-navy-500">{{ h.ticketCode }}</p>
            </div>
            <div class="shrink-0 text-right">
              <span
                :class="
                  cn(
                    'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                    h.status === 'valid'
                      ? 'bg-sage-100 text-sage-700'
                      : 'bg-amber-100 text-amber-800',
                  )
                "
              >
                {{ h.status === "valid" ? "Valid" : "Sudah Check-in" }}
              </span>
              <p class="mt-0.5 text-[10px] text-navy-400 tabular-nums">{{ h.scannedAt }}</p>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <!-- Kolom Kanan: Hasil Pindaian, Presensi Rombongan, & Penukaran Kupon -->
    <div
      ref="resultPanelRef"
      :class="cn('space-y-6 lg:col-span-7', (scanResult || pending) && 'order-first lg:order-none')"
    >
      <div
        v-if="feedbackAksi"
        :role="feedbackAksi.ok ? 'status' : 'alert'"
        :class="
          cn(
            'flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium',
            feedbackAksi.ok
              ? 'border-sage-300 bg-sage-100 text-sage-700'
              : 'border-danger-600/20 bg-danger-50 text-danger-700',
          )
        "
      >
        <UiIcon
          :name="feedbackAksi.ok ? 'check' : 'alert'"
          :class="cn('size-4 shrink-0', feedbackAksi.ok && 'text-sage-700')"
        />
        <span>{{ feedbackAksi.message }}</span>
      </div>

      <div
        v-if="pending && !scanResult"
        role="status"
        class="flex flex-col items-center justify-center rounded-3xl border border-navy-200 bg-white p-12 text-center shadow-sm"
      >
        <div class="size-10 animate-spin rounded-full border-4 border-navy-200 border-t-navy-950" />
        <h3 class="mt-4 text-lg font-bold text-navy-950">Memverifikasi Tiket...</h3>
        <p class="mt-1 max-w-sm text-sm text-navy-600">
          Sedang memeriksa tanda tangan QR dan status kehadiran di server.
        </p>
      </div>

      <div
        v-else-if="!scanResult"
        class="flex flex-col items-center justify-center rounded-3xl border border-dashed border-navy-300 bg-white p-12 text-center shadow-sm"
      >
        <div class="rounded-full bg-navy-50 p-4">
          <UiIcon name="ticket" class="size-12 text-navy-400" />
        </div>
        <h3 class="mt-4 text-lg font-bold text-navy-950">Menunggu Pemindaian Tiket</h3>
        <p class="mt-1 max-w-sm text-sm text-navy-600">
          Arahkan kamera ke QR Code atau Barcode 1D peserta, unggah gambar tiket, atau ketik kode tiket secara manual.
        </p>
      </div>

      <div
        v-else-if="!scanResult.ok"
        class="rounded-3xl border-2 border-danger-500 bg-white p-6 shadow-md"
      >
        <div class="flex items-start gap-4">
          <div class="rounded-2xl bg-danger-50 p-3 text-danger-700">
            <UiIcon name="alert" class="size-8" />
          </div>
          <div class="flex-1">
            <span class="inline-block rounded-md bg-danger-50 px-2.5 py-1 text-xs font-bold tracking-wider text-danger-700 uppercase">
              Tiket Tidak Valid
            </span>
            <h3 class="mt-2 text-xl font-bold text-navy-950">Pemeriksaan Gagal</h3>
            <p class="mt-1 text-sm leading-relaxed text-danger-700">{{ scanResult.message }}</p>
            <div class="mt-6 flex flex-wrap gap-2.5">
              <UiButton
                v-if="lastScannedRaw"
                type="button"
                variant="primary"
                :disabled="pending"
                @click="cobaLagiScan"
              >
                Coba Lagi
              </UiButton>
              <UiButton type="button" variant="secondary" @click="resetPemindai">
                Pindai Tiket Berikutnya
              </UiButton>
            </div>
          </div>
        </div>
      </div>

      <div
        v-else-if="activeTicket"
        :class="
          cn(
            'overflow-hidden rounded-3xl border-2 bg-white shadow-lg transition-all',
            scanResult.status === 'already_checked_in'
              ? 'border-amber-400 ring-4 ring-amber-100'
              : 'border-sage-500 ring-4 ring-sage-100',
          )
        "
      >
        <!-- Banner Status Besar -->
        <div
          :class="
            cn(
              'flex flex-wrap items-center justify-between gap-2 px-6 py-4 font-bold text-white',
              scanResult.status === 'already_checked_in' ? 'bg-amber-600' : 'bg-sage-600',
            )
          "
        >
          <div class="flex items-center gap-2">
            <UiIcon name="check" class="size-5" />
            <span class="text-base tracking-wider uppercase">
              {{
                scanResult.status === "already_checked_in"
                  ? "Tiket Sudah Check-in Lengkap"
                  : "Tiket Valid & Terdaftar"
              }}
            </span>
          </div>
          <span class="rounded-md bg-white/20 px-2.5 py-0.5 font-mono text-sm">
            {{ activeTicket.ticketCode }}
          </span>
        </div>

        <div class="space-y-6 p-6">
          <!-- Detail Peserta / Perwakilan Pendaftar -->
          <div class="border-b border-navy-100 pb-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p class="text-xs font-semibold tracking-wider text-navy-400 uppercase">
                  {{
                    activeTicket.participantCount > 1
                      ? "Perwakilan Pendaftar Rombongan"
                      : "Nama Peserta"
                  }}
                </p>
                <h2 class="mt-1 text-2xl font-black text-navy-950">
                  {{ activeTicket.attendeeName }}
                </h2>
              </div>

              <span
                v-if="activeTicket.participantCount > 1"
                class="inline-flex items-center gap-1.5 rounded-full border border-navy-950 bg-gold-200 px-3 py-1 text-xs font-extrabold text-navy-950"
              >
                <UiIcon name="users" class="size-3.5" />
                Rombongan {{ activeTicket.participantCount }} Peserta
              </span>
            </div>

            <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-navy-600">
              <span
                v-if="
                  activeTicket.representativeName &&
                  activeTicket.representativeName.toLowerCase() !==
                    activeTicket.attendeeName.toLowerCase()
                "
              >
                Perwakilan: <strong>{{ activeTicket.representativeName }}</strong>
              </span>
              <span v-if="activeTicket.representativePhone">
                WA Perwakilan:
                <strong class="font-mono">{{ activeTicket.representativePhone }}</strong>
              </span>
              <span v-if="activeTicket.attendeeEmail">
                Email: <strong>{{ activeTicket.attendeeEmail }}</strong>
              </span>
              <span>
                Kegiatan: <strong>{{ activeTicket.eventTitle }}</strong>
              </span>
            </div>

            <div v-if="repWhatsappUrl" class="mt-3">
              <a
                :href="repWhatsappUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 rounded-full border border-sage-600/30 bg-sage-100/70 px-3 py-1.5 text-xs font-bold text-sage-700 hover:bg-sage-100"
              >
                <UiIcon name="chat" class="size-3.5" />
                Hubungi WA Perwakilan
              </a>
            </div>
          </div>

          <!-- Status Kehadiran Utama & Tombol Hadir Semua -->
          <div class="rounded-2xl border border-navy-100 bg-navy-50/70 p-4">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p class="text-xs font-semibold tracking-wider text-navy-500 uppercase">
                  Status Kehadiran
                </p>

                <div
                  v-if="activeTicket.checkinStatus === 'attended' && !hasUnattendedMembers"
                  class="mt-1 flex flex-wrap items-center gap-2 text-sage-700"
                >
                  <span class="inline-flex items-center gap-1 text-sm font-bold">
                    <UiIcon name="check" class="size-4 text-sage-600" />
                    {{
                      activeTicket.participantCount > 1
                        ? `Seluruh Rombongan Hadir (${activeTicket.participantCount} Peserta)`
                        : "Sudah Hadir"
                    }}
                  </span>
                  <span v-if="activeTicket.checkinAt" class="text-xs text-navy-500">
                    pada {{ formatJamMenit(activeTicket.checkinAt) }}
                    {{ activeTicket.checkedInByName ? ` (${activeTicket.checkedInByName})` : "" }}
                  </span>
                </div>

                <p
                  v-else-if="activeTicket.participants.length > 0 && attendedMembersCount > 0"
                  class="mt-1 text-sm font-semibold text-amber-800 tabular-nums"
                >
                  Hadir Sebagian ({{ attendedMembersCount }}/{{ activeTicket.participants.length }} Peserta)
                </p>

                <p v-else class="mt-1 text-sm font-semibold text-amber-700">
                  Belum Terdaftar Hadir
                </p>
              </div>

              <UiButton
                v-if="activeTicket.checkinStatus === 'unattended' || hasUnattendedMembers"
                type="button"
                :disabled="pending"
                class="shrink-0"
                @click="handleCheckin"
              >
                <UiIcon name="check" class="size-4" />
                {{
                  activeTicket.participants.length > 1
                    ? "Hadir Semua Rombongan"
                    : "Konfirmasi Hadir (Presensi)"
                }}
              </UiButton>
              <span
                v-else
                class="rounded-full bg-sage-200/80 px-3 py-1 text-xs font-bold text-sage-700"
              >
                Telah Dikonfirmasi
              </span>
            </div>

            <!-- Daftar Anggota Rombongan untuk Presensi Per Orang -->
            <div
              v-if="activeTicket.participants.length > 0"
              class="mt-4 space-y-2 border-t border-navy-200/80 pt-3.5"
            >
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-navy-800">
                  Daftar Anggota Peserta ({{ attendedMembersCount }}/{{ activeTicket.participants.length }} Hadir)
                </span>
                <span class="text-[11px] text-navy-500">
                  Klik Hadir per anggota bila datang terpisah
                </span>
              </div>
              <ul class="divide-y divide-navy-100 rounded-xl border border-navy-200/80 bg-white px-3.5">
                <li
                  v-for="(member, idx) in activeTicket.participants"
                  :key="member.id"
                  class="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div class="min-w-0">
                    <p class="font-semibold text-navy-950">
                      <span class="mr-1.5 font-mono text-navy-500 tabular-nums">
                        {{ idx + 1 }}.
                      </span>
                      {{ member.name }}
                      <span v-if="member.note" class="ml-1.5 font-normal text-navy-500">
                        ({{ member.note }})
                      </span>
                    </p>
                    <p
                      v-if="member.checkinStatus === 'attended' && member.checkinAt"
                      class="text-[11px] text-sage-700 tabular-nums"
                    >
                      Hadir pukul {{ formatJamMenit(member.checkinAt) }}
                    </p>
                  </div>

                  <span
                    v-if="member.checkinStatus === 'attended'"
                    class="shrink-0 rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-bold text-sage-700"
                  >
                    Sudah Hadir
                  </span>
                  <UiButton
                    v-else
                    type="button"
                    size="sm"
                    variant="secondary"
                    :disabled="pending"
                    class="shrink-0 text-xs"
                    @click="handleMemberCheckin(member.id)"
                  >
                    Hadir
                  </UiButton>
                </li>
              </ul>
            </div>
          </div>

          <!-- Penukaran Kupon / Manfaat -->
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <h4 class="text-sm font-bold text-navy-950">Kupon &amp; Manfaat Tiket</h4>
              <button
                v-if="hasPendingActions"
                type="button"
                :disabled="pending"
                class="text-xs font-bold text-navy-950 underline underline-offset-4 hover:text-navy-700 disabled:opacity-50"
                @click="handleClaimAll"
              >
                Konfirmasi Semua Sekaligus
              </button>
            </div>

            <p v-if="activeTicket.benefits.length === 0" class="text-xs text-navy-500">
              Tidak ada kupon yang dikonfigurasikan pada tiket ini.
            </p>
            <div v-else class="grid gap-2.5 sm:grid-cols-2">
              <div
                v-for="b in activeTicket.benefits"
                :key="b.id"
                :class="
                  cn(
                    'flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition-colors',
                    b.status === 'claimed' || b.claimedQty >= b.totalQty
                      ? 'border-sage-200 bg-sage-100/70'
                      : 'border-navy-200 bg-white shadow-sm',
                  )
                "
              >
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <p class="text-sm font-semibold text-navy-950">{{ b.name }}</p>
                    <p class="text-[11px] text-navy-500 tabular-nums">
                      <span
                        v-if="b.status === 'claimed' || b.claimedQty >= b.totalQty"
                        class="font-medium text-sage-700"
                      >
                        Sudah Ditukar Semua
                      </span>
                      <span v-else-if="b.totalQty > 1">
                        Sisa {{ Math.max(0, b.totalQty - b.claimedQty) }} dari {{ b.totalQty }} kupon
                      </span>
                      <span v-else>Belum Ditukar</span>
                      {{ b.claimedAt ? ` (${formatJamMenit(b.claimedAt)})` : "" }}
                    </p>
                  </div>
                  <span
                    v-if="b.totalQty > 1"
                    :class="
                      cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                        b.status === 'claimed' || b.claimedQty >= b.totalQty
                          ? 'bg-sage-200/80 text-sage-700'
                          : 'border border-navy-950 bg-gold-200 text-navy-950',
                      )
                    "
                  >
                    {{ b.claimedQty }}/{{ b.totalQty }}
                  </span>
                </div>

                <div class="flex flex-wrap items-center justify-end gap-2">
                  <UiButton
                    v-if="b.status === 'claimed' || b.claimedQty >= b.totalQty"
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled
                    class="text-xs"
                  >
                    Selesai
                  </UiButton>
                  <template v-else-if="b.totalQty > 1">
                    <UiButton
                      type="button"
                      size="sm"
                      variant="primary"
                      :disabled="pending"
                      class="text-xs"
                      @click="handleClaimBenefit(b.key, 1)"
                    >
                      +1 Tukar
                    </UiButton>
                    <UiButton
                      v-if="Math.max(0, b.totalQty - b.claimedQty) > 1"
                      type="button"
                      size="sm"
                      variant="secondary"
                      :disabled="pending"
                      class="text-xs"
                      @click="handleClaimBenefit(b.key, 'all')"
                    >
                      Tukar Semua ({{ Math.max(0, b.totalQty - b.claimedQty) }})
                    </UiButton>
                  </template>
                  <UiButton
                    v-else
                    type="button"
                    size="sm"
                    variant="primary"
                    :disabled="pending"
                    class="text-xs"
                    @click="handleClaimBenefit(b.key, 1)"
                  >
                    Tukar Kupon
                  </UiButton>
                </div>
              </div>
            </div>
          </div>

          <!-- Tombol Pindai Berikutnya -->
          <div class="flex items-center justify-between border-t border-navy-100 pt-4">
            <NuxtLink
              :to="`/admin/kegiatan/${props.eventId}/tiket`"
              class="inline-flex items-center gap-1.5 text-xs font-medium text-navy-600 hover:text-navy-950"
            >
              <UiIcon name="eye" class="size-3.5" />
              Lihat Seluruh Tiket
            </NuxtLink>

            <UiButton type="button" class="px-6" @click="resetPemindai">
              Pindai Tiket Berikutnya
              <UiIcon name="chevron-right" class="size-4" />
            </UiButton>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
