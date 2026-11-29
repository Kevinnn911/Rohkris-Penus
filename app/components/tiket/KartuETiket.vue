<!-- File: app/components/tiket/KartuETiket.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type {
  KartuETiketBenefit,
  KartuETiketParticipant,
} from "#shared/types/tiket";
import { normalizeTicketDesign, type TicketDesignId } from "#shared/utils/tickets/designs";
import { extractTicketDateParts, generateBarcodeBars } from "#shared/utils/tickets/visual";

const props = withDefaults(
  defineProps<{
    ticketCode: string;
    attendeeName: string;
    attendeeEmail?: string | null;
    attendeePhone?: string | null;
    attendeeOrg?: string | null;
    representativeName?: string | null;
    representativePhone?: string | null;
    participantCount?: number;
    participants?: KartuETiketParticipant[];
    eventTitle: string;
    eventSummary?: string | null;
    eventDate?: string | null;
    startAt?: string | null;
    endAt?: string | null;
    eventLocation?: string | null;
    contactInfo?: string | null;
    bannerUrl?: string | null;
    ticketImageUrl?: string | null;
    qrDataUrl: string;
    benefits?: KartuETiketBenefit[];
    checkinStatus?: "unattended" | "attended";
    ticketDesign?: TicketDesignId | string | null;
    id?: string;
  }>(),
  {
    attendeeEmail: null,
    attendeePhone: null,
    attendeeOrg: null,
    representativeName: null,
    representativePhone: null,
    participantCount: undefined,
    participants: () => [],
    eventSummary: null,
    eventDate: null,
    startAt: null,
    endAt: null,
    eventLocation: null,
    contactInfo: null,
    bannerUrl: null,
    ticketImageUrl: null,
    benefits: () => [],
    checkinStatus: undefined,
    ticketDesign: undefined,
    id: "e-tiket-card",
  },
);

const activeDesign = computed(() => normalizeTicketDesign(props.ticketDesign));
const isNatal = computed(() => activeDesign.value === "natal");
const cleanTicketImageUrl = computed(() => props.ticketImageUrl?.trim() || null);

const dateParts = computed(() =>
  extractTicketDateParts(props.startAt, props.endAt, props.eventDate),
);
const cleanBanner = computed(() => props.bannerUrl?.trim() || null);
const cleanContactInfo = computed(() => props.contactInfo?.trim() || null);
const cleanRepName = computed(() => props.representativeName?.trim() || null);
const cleanRepPhone = computed(
  () => props.representativePhone?.trim() || props.attendeePhone?.trim() || null,
);
const hasParticipantList = computed(() => props.participants.length > 0);
const effectiveCount = computed(() =>
  Math.max(
    1,
    props.participantCount ?? (hasParticipantList.value ? props.participants.length : 1),
  ),
);
const isGroupTicket = computed(
  () => hasParticipantList.value || effectiveCount.value > 1,
);
const isSeparateMemberTicket = computed(
  () =>
    cleanRepName.value !== null &&
    !isGroupTicket.value &&
    cleanRepName.value.toLowerCase() !== props.attendeeName.trim().toLowerCase(),
);

const orgOrContact = computed(
  () =>
    props.attendeeOrg?.trim() ||
    cleanRepPhone.value ||
    props.attendeeEmail?.trim() ||
    "Peserta Terdaftar",
);
const lokasiTampil = computed(
  () => props.eventLocation?.trim() || "SMK Plus Pelita Nusantara",
);
const sudahHadir = computed(() => props.checkinStatus === "attended");
const attendedMemberCount = computed(
  () => props.participants.filter((p) => p.checkinStatus === "attended").length,
);

const badgeText = computed(() =>
  isGroupTicket.value
    ? `E-Tiket Rombongan (${effectiveCount.value} Peserta)`
    : "E-Tiket Resmi",
);

const barcodeLayout = computed(() => {
  const segments = generateBarcodeBars(props.ticketCode);
  const totalUnits = segments.reduce((acc, s) => acc + s.weight, 0);

  let cursor = 0;
  const rects: Array<{ x: number; w: number }> = [];
  for (const seg of segments) {
    if (seg.dark) {
      rects.push({ x: cursor, w: seg.weight });
    }
    cursor += seg.weight;
  }

  return { totalUnits, rects };
});

function formatCouponChipLabel(benefit: KartuETiketBenefit): string {
  const total = Math.max(1, benefit.totalQty ?? 1);
  const claimed = Math.max(0, benefit.claimedQty ?? 0);
  if (total <= 1) return benefit.name;
  if (benefit.status === "claimed" || claimed >= total) {
    return `${total}x ${benefit.name}`;
  }
  if (claimed > 0) {
    return `${total - claimed}/${total} ${benefit.name}`;
  }
  return `${total}x ${benefit.name}`;
}

function isBenefitFullyClaimed(benefit: KartuETiketBenefit): boolean {
  const total = Math.max(1, benefit.totalQty ?? 1);
  const claimed = Math.max(0, benefit.claimedQty ?? 0);
  return benefit.status === "claimed" || claimed >= total;
}
</script>

<template>
  <div v-if="cleanTicketImageUrl" class="mx-auto w-full max-w-3xl">
    <article
      :id="props.id"
      :aria-label="`E-Tiket ${props.eventTitle} atas nama ${props.attendeeName}`"
      class="overflow-hidden rounded-[22px] bg-[#f3f3f1] shadow-lift [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
    >
      <img
        :src="cleanTicketImageUrl"
        :alt="`E-Tiket ${props.eventTitle} atas nama ${props.attendeeName} (${props.ticketCode})`"
        class="block h-auto w-full select-none"
      >
      <span class="sr-only">
        Kode Tiket: {{ props.ticketCode }}. Peserta: {{ props.attendeeName }}. Kegiatan: {{ props.eventTitle }}.
      </span>
    </article>

    <div v-if="$slots.aksiTambahan" class="mt-5 print:hidden">
      <slot name="aksiTambahan" />
    </div>
  </div>

  <div v-else class="mx-auto w-full max-w-3xl">
    <article
      :id="props.id"
      :aria-label="`E-Tiket ${props.eventTitle} atas nama ${props.attendeeName}`"
      :class="
        cn(
          'relative grid overflow-hidden rounded-[26px] border-2 shadow-lift md:grid-cols-[1fr_256px] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]',
          isNatal
            ? 'border-[#113e32] bg-[#f4efe4] text-[#102a22]'
            : 'border-navy-950 bg-white text-navy-950',
        )
      "
    >
      <!-- BAGIAN UTAMA TIKET (KIRI DI DESKTOP, ATAS DI MOBILE) -->
      <div
        :class="
          cn(
            'relative flex min-h-[296px] flex-col justify-between overflow-hidden',
            isNatal ? 'bg-[#f4efe4]' : 'bg-white',
          )
        "
      >
        <!-- Strip Visual Pop-Editorial / Poster (Desktop: Sisi Kanan Bagian Utama) -->
        <div
          v-if="!isNatal"
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 right-0 hidden w-[138px] overflow-hidden select-none md:block"
        >
          <img
            v-if="cleanBanner"
            :src="cleanBanner"
            alt=""
            class="size-full object-cover object-center"
          >
          <svg
            v-else
            aria-hidden="true"
            viewBox="0 0 180 420"
            preserveAspectRatio="xMidYMid slice"
            class="size-full"
          >
            <rect width="180" height="420" fill="#c4b5fd" />
            <circle cx="136" cy="54" r="52" fill="#7dd3fc" stroke="#0d0d0f" stroke-width="3.2" />
            <polygon
              points="92,68 106,98 138,92 118,118 140,144 106,142 94,172 78,142 46,146 68,118 48,92 80,98"
              fill="#f6f06a"
              stroke="#0d0d0f"
              stroke-width="3.2"
              stroke-linejoin="round"
            />
            <circle cx="138" cy="196" r="56" fill="#4ade80" stroke="#0d0d0f" stroke-width="3.2" />
            <g transform="rotate(24 114 268)">
              <rect
                x="56"
                y="236"
                width="118"
                height="64"
                rx="10"
                fill="#ffffff"
                stroke="#0d0d0f"
                stroke-width="3.2"
              />
              <rect x="70" y="236" width="11" height="38" fill="#0d0d0f" />
              <rect x="90" y="236" width="11" height="38" fill="#0d0d0f" />
              <rect x="118" y="236" width="11" height="38" fill="#0d0d0f" />
              <rect x="138" y="236" width="11" height="38" fill="#0d0d0f" />
            </g>
            <circle cx="78" cy="336" r="54" fill="#fb923c" stroke="#0d0d0f" stroke-width="3.2" />
            <circle cx="148" cy="382" r="46" fill="#f472b6" stroke="#0d0d0f" stroke-width="3.2" />
            <circle cx="118" cy="212" r="16" fill="#ffffff" stroke="#0d0d0f" stroke-width="3.2" />
            <path
              d="M118 202v20M108 212h20"
              stroke="#0d0d0f"
              stroke-width="3.2"
              stroke-linecap="round"
            />
          </svg>
          <!-- Tepi Awan Organik Putih Bergaris Hitam Tegas (Kiri Strip) -->
          <svg
            viewBox="0 0 64 420"
            preserveAspectRatio="none"
            class="absolute inset-y-0 -left-px h-full w-14"
          >
            <path
              d="M0,0 L26,0 C48,18 46,56 22,72 C52,86 56,134 26,154 C58,172 58,224 24,244 C54,262 56,312 24,332 C52,350 48,396 22,420 L0,420 Z"
              fill="#ffffff"
            />
            <path
              d="M26,0 C48,18 46,56 22,72 C52,86 56,134 26,154 C58,172 58,224 24,244 C54,262 56,312 24,332 C52,350 48,396 22,420"
              fill="none"
              stroke="#0d0d0f"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </div>

        <!-- Konten Tipografi Utama -->
        <div
          :class="
            cn(
              'relative z-10 flex flex-1 flex-col justify-between p-5 sm:p-7',
              !isNatal && 'md:pr-[148px]',
            )
          "
        >
          <div>
            <!-- Baris Atas: Judul Besar Kiri + Info Perwakilan/Peserta & Lokasi Kanan -->
            <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0">
                <div class="flex items-center gap-2.5">
                  <template v-if="isNatal">
                    <img
                      src="/tickets/logo-smk-pnb-clean.png"
                      alt="Logo SMK Plus Pelita Nusantara"
                      class="size-10 shrink-0 object-contain"
                    >
                    <img
                      src="/tickets/logo-rohkris-clean.png"
                      alt="Logo Rohkris SMK Plus Pelita Nusantara"
                      class="size-10 shrink-0 object-contain"
                    >
                  </template>
                  <span
                    :class="
                      cn(
                        'inline-block text-[10px] tracking-[0.16em] uppercase',
                        isNatal
                          ? 'font-bold text-[#6f1415]'
                          : 'rounded-full border-[1.5px] border-navy-950 bg-gold-300 px-3 py-0.5 font-bold text-navy-950',
                      )
                    "
                  >
                    {{ isNatal ? `ROHKRIS SMK PLUS PELITA NUSANTARA | ${badgeText}` : badgeText }}
                  </span>
                </div>
                <h2
                  :class="
                    cn(
                      'mt-2.5 max-w-[16ch] text-2xl leading-[1.08] sm:text-[31px] [overflow-wrap:anywhere]',
                      isNatal
                        ? 'font-serif font-bold tracking-tight text-[#0b221b]'
                        : 'font-black tracking-display uppercase text-navy-950',
                    )
                  "
                >
                  {{ props.eventTitle }}
                </h2>
              </div>

              <div class="shrink-0 space-y-0.5 text-xs leading-snug text-navy-800 sm:max-w-[208px] sm:text-right">
                <template v-if="isGroupTicket || cleanRepName">
                  <p class="text-[10px] font-bold tracking-wider text-navy-500 uppercase">
                    {{ isSeparateMemberTicket ? "Nama Peserta" : "Perwakilan Pendaftar" }}
                  </p>
                  <p class="font-extrabold text-navy-950 [overflow-wrap:anywhere]">
                    {{ isSeparateMemberTicket ? props.attendeeName : cleanRepName || props.attendeeName }}
                  </p>
                  <p
                    v-if="isSeparateMemberTicket && cleanRepName"
                    class="text-[11px] font-semibold text-navy-700 [overflow-wrap:anywhere]"
                  >
                    Perwakilan: {{ cleanRepName }}
                  </p>
                  <p
                    v-if="cleanRepPhone"
                    class="font-mono text-[11px] font-semibold text-navy-700 [overflow-wrap:anywhere]"
                  >
                    WA: {{ cleanRepPhone }}
                  </p>
                  <p
                    v-else
                    class="text-[11px] font-medium text-navy-600 [overflow-wrap:anywhere]"
                  >
                    {{ orgOrContact }}
                  </p>
                  <p
                    v-if="props.attendeeOrg?.trim() && cleanRepPhone"
                    class="text-[11px] font-medium text-navy-600 [overflow-wrap:anywhere]"
                  >
                    {{ props.attendeeOrg.trim() }}
                  </p>
                </template>
                <template v-else>
                  <p class="font-extrabold text-navy-950 [overflow-wrap:anywhere]">
                    {{ props.attendeeName }}
                  </p>
                  <p class="text-[11px] font-medium text-navy-600 [overflow-wrap:anywhere]">
                    {{ orgOrContact }}
                  </p>
                </template>
                <p class="pt-0.5 text-[11px] font-semibold text-navy-800 [overflow-wrap:anywhere]">
                  {{ lokasiTampil }}
                </p>
              </div>
            </div>

            <!-- Kotak Daftar Anggota Peserta (Hanya muncul bila Mode Perwakilan Rombongan aktif) -->
            <div
              v-if="hasParticipantList"
              class="mt-5 rounded-2xl border-[1.5px] border-navy-950 bg-ivory-50 px-3.5 py-2.5"
            >
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-navy-200 pb-1.5">
                <span class="text-[10px] font-extrabold tracking-[0.12em] text-navy-700 uppercase">
                  Daftar Peserta ({{ props.participants.length }} Orang)
                </span>
                <span
                  v-if="attendedMemberCount > 0"
                  class="text-[10px] font-bold text-sage-700 tabular-nums"
                >
                  Hadir {{ attendedMemberCount }}/{{ props.participants.length }}
                </span>
              </div>
              <ol class="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                <li
                  v-for="(member, idx) in props.participants"
                  :key="`${member.name}-${idx}`"
                  class="flex items-baseline justify-between gap-2 text-xs leading-snug text-navy-950"
                >
                  <span class="min-w-0 [overflow-wrap:anywhere]">
                    <span class="mr-1 font-mono text-[11px] font-bold text-navy-500 tabular-nums">
                      {{ idx + 1 }}.
                    </span>
                    <span class="font-bold">{{ member.name }}</span>
                    <span v-if="member.note" class="ml-1 text-[11px] font-medium text-navy-600">
                      ({{ member.note }})
                    </span>
                  </span>
                  <span
                    v-if="member.checkinStatus === 'attended'"
                    class="shrink-0 rounded bg-sage-100 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-sage-700 uppercase"
                  >
                    Hadir
                  </span>
                </li>
              </ol>
            </div>
          </div>

          <!-- Baris Bawah: Tahun & Tanggal + Kupon & Domain Resmi -->
          <div class="mt-6 flex flex-wrap items-end justify-between gap-4 pt-2">
            <div>
              <template v-if="isNatal">
                <p class="text-[11px] font-bold tracking-wider text-[#1e3f33] uppercase">
                  Tanggal &amp; Waktu
                </p>
                <p class="mt-1 text-base font-extrabold text-[#0b221b] sm:text-lg">
                  {{ dateParts.fullDateLabel }}
                </p>
                <p class="mt-0.5 text-xs font-bold text-[#1e3f33]">
                  {{ dateParts.consistentTimeLabel }}
                </p>
              </template>
              <template v-else>
                <p class="text-xs font-extrabold tracking-tight text-navy-950 tabular-nums">
                  {{ dateParts.year }}
                </p>
                <div class="mt-0.5 flex flex-col text-[40px] font-black leading-[0.86] tracking-[-0.05em] text-navy-950 tabular-nums sm:text-[48px]">
                  <span v-for="(d, idx) in dateParts.bigDates" :key="idx">{{ d }}</span>
                </div>
                <p class="mt-1.5 text-[11px] font-bold tracking-wider text-navy-600 uppercase">
                  {{ dateParts.timeLabel }}
                </p>
              </template>
            </div>

            <div class="flex flex-col items-start gap-2 sm:items-end">
              <div v-if="props.benefits.length > 0" class="flex flex-wrap gap-1.5 sm:justify-end">
                <span
                  v-for="b in props.benefits"
                  :key="b.key"
                  :class="
                    cn(
                      'inline-flex items-center px-2.5 py-0.5 text-[11px] tabular-nums transition-colors',
                      isNatal ? 'rounded-xl' : 'rounded-full',
                      isBenefitFullyClaimed(b)
                        ? 'border border-navy-300 bg-navy-50 font-semibold text-navy-500 line-through'
                        : isNatal
                          ? 'border border-[#1e3f33] bg-white font-semibold text-[#0b221b]'
                          : 'border-[1.5px] border-navy-950 bg-gold-300 font-extrabold text-navy-950',
                    )
                  "
                >
                  {{ formatCouponChipLabel(b) }}
                </span>
              </div>
              <p v-if="isNatal" class="font-mono text-xs font-extrabold tracking-wide text-[#0b221b]">
                ID TIKET: {{ props.ticketCode }}
              </p>
              <p v-if="cleanContactInfo" class="text-[11px] font-semibold text-[#1e3f33]">
                Kontak Panitia: {{ cleanContactInfo }}
              </p>
              <div v-if="isNatal" class="pt-1 text-center sm:text-right">
                <p class="text-[11px] font-semibold text-[#1e3f33]">Hormat kami,</p>
                <p class="mt-1 font-serif text-base italic text-[#0b221b]">
                  Benedicta Aurellia
                </p>
                <p class="mt-0.5 border-b border-[#1e3f33]/40 pb-0.5 text-xs font-bold text-[#0b221b]">
                  Benedicta Aurellia Ferdian
                </p>
                <p class="mt-0.5 text-[10px] font-semibold tracking-wide text-[#1e3f33]">
                  Ketua Pelaksana
                </p>
              </div>
              <p v-else class="text-xs font-extrabold tracking-tight text-navy-950">
                rohkrissmkpluspnb.biz.id
              </p>
            </div>
          </div>
        </div>

        <!-- Strip Visual Horizontal Khusus Layar Ponsel Sempit (< md) -->
        <div
          v-if="!isNatal"
          aria-hidden="true"
          class="relative h-20 w-full overflow-hidden select-none md:hidden"
        >
          <img
            v-if="cleanBanner"
            :src="cleanBanner"
            alt=""
            class="size-full object-cover object-center"
          >
          <svg
            v-else
            aria-hidden="true"
            viewBox="0 0 600 120"
            preserveAspectRatio="xMidYMid slice"
            class="size-full"
          >
            <rect width="600" height="120" fill="#c4b5fd" />
            <circle cx="88" cy="78" r="52" fill="#fb923c" stroke="#0d0d0f" stroke-width="3.5" />
            <circle cx="195" cy="48" r="44" fill="#4ade80" stroke="#0d0d0f" stroke-width="3.5" />
            <rect
              x="252"
              y="26"
              width="110"
              height="84"
              rx="14"
              transform="rotate(-12 307 68)"
              fill="#ffffff"
              stroke="#0d0d0f"
              stroke-width="3.5"
            />
            <g transform="rotate(-12 307 68)">
              <rect x="266" y="26" width="12" height="50" fill="#0d0d0f" />
              <rect x="290" y="26" width="12" height="50" fill="#0d0d0f" />
              <rect x="322" y="26" width="12" height="50" fill="#0d0d0f" />
              <rect x="342" y="26" width="10" height="50" fill="#0d0d0f" />
            </g>
            <circle cx="426" cy="84" r="50" fill="#7dd3fc" stroke="#0d0d0f" stroke-width="3.5" />
            <polygon
              points="495,18 510,48 544,44 522,68 546,94 512,92 498,118 482,90 450,94 472,68 452,42 484,48"
              fill="#f6f06a"
              stroke="#0d0d0f"
              stroke-width="3.5"
              stroke-linejoin="round"
            />
            <circle cx="568" cy="36" r="28" fill="#f472b6" stroke="#0d0d0f" stroke-width="3.5" />
          </svg>
          <svg
            viewBox="0 0 600 36"
            preserveAspectRatio="none"
            class="absolute inset-x-0 -top-px h-7 w-full"
          >
            <path
              d="M0,0 L600,0 L600,14 C560,34 500,32 468,12 C432,34 366,34 330,12 C292,34 226,34 190,12 C152,34 86,32 52,14 C28,28 10,24 0,16 Z"
              fill="#ffffff"
            />
            <path
              d="M600,14 C560,34 500,32 468,12 C432,34 366,34 330,12 C292,34 226,34 190,12 C152,34 86,32 52,14 C28,28 10,24 0,16"
              fill="none"
              stroke="#0d0d0f"
              stroke-width="3"
              stroke-linecap="round"
            />
          </svg>
        </div>
      </div>

      <!-- STUB SOBEKAN KANAN (QR CODE + METADATA KOMPAK + BARCODE 1D CODE-128B) -->
      <div
        :class="
          cn(
            'relative flex flex-col justify-between border-t-[2.5px] border-dashed p-5 md:border-t-0 md:border-l-[2.5px]',
            isNatal
              ? 'border-[#c7a456] bg-[#6f1415] text-[#fcf9f2]'
              : 'border-navy-950 bg-white text-navy-950',
          )
        "
      >
        <!-- Lekukan Punch Notch Setengah Lingkaran pada Garis Sobekan -->
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -top-3 -left-3 hidden size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:block print:hidden"
        />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -bottom-3 -left-3 hidden size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:block print:hidden"
        />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -top-3 -left-3 size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:hidden print:hidden"
        />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -top-3 -right-3 size-6 rounded-full border-2 border-navy-950 bg-ivory-100 md:hidden print:hidden"
        />

        <!-- QR Code Tajam Bersudut Melengkung di Atas Stub -->
        <div class="flex flex-col items-center">
          <div
            :class="
              cn(
                'rounded-3xl bg-white p-2.5',
                !isNatal && 'border-[1.5px] border-navy-950',
              )
            "
          >
            <img
              :src="props.qrDataUrl"
              :alt="`QR Code Tiket ${props.ticketCode}`"
              class="size-40 object-contain md:size-44"
            >
          </div>
          <p
            v-if="isNatal"
            class="mt-2 text-[10px] font-bold tracking-wider text-[#f5deb3] uppercase"
          >
            Tunjukkan QR saat registrasi
          </p>
        </div>

        <!-- Ringkasan Stub Kompak -->
        <dl
          :class="
            cn(
              'my-3.5 space-y-1 border-y py-2.5 text-[11px] leading-tight tabular-nums',
              isNatal ? 'border-[#b91c1c]' : 'border-navy-200',
            )
          "
        >
          <div class="flex items-baseline justify-between gap-2">
            <dt
              :class="
                cn(
                  'font-semibold tracking-wider uppercase',
                  isNatal ? 'text-[#f5deb3]' : 'text-navy-500',
                )
              "
            >
              Tanggal
            </dt>
            <dd
              :class="
                cn(
                  'text-right font-bold',
                  isNatal ? 'text-[#ffffff]' : 'text-navy-950',
                )
              "
            >
              {{ isNatal ? dateParts.longDateOnlyLabel : dateParts.shortDateLabel }}
            </dd>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <dt
              :class="
                cn(
                  'font-semibold tracking-wider uppercase',
                  isNatal ? 'text-[#f5deb3]' : 'text-navy-500',
                )
              "
            >
              Waktu
            </dt>
            <dd
              :class="
                cn(
                  'text-right font-bold',
                  isNatal ? 'text-[#ffffff]' : 'text-navy-950',
                )
              "
            >
              {{ isNatal ? dateParts.consistentTimeLabel : dateParts.timeLabel }}
            </dd>
          </div>
          <div v-if="isGroupTicket" class="flex items-baseline justify-between gap-2">
            <dt
              :class="
                cn(
                  'font-semibold tracking-wider uppercase',
                  isNatal ? 'text-[#f5deb3]' : 'text-navy-500',
                )
              "
            >
              Peserta
            </dt>
            <dd
              :class="
                cn(
                  'text-right font-extrabold',
                  isNatal ? 'text-[#ffffff]' : 'text-navy-950',
                )
              "
            >
              {{ effectiveCount }} Orang
            </dd>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <dt
              :class="
                cn(
                  'font-semibold tracking-wider uppercase',
                  isNatal ? 'text-[#f5deb3]' : 'text-navy-500',
                )
              "
            >
              Status
            </dt>
            <dd
              :class="
                cn(
                  'text-right font-extrabold uppercase',
                  isNatal
                    ? sudahHadir
                      ? 'text-[#bbf7d0]'
                      : 'text-[#ffffff]'
                    : sudahHadir
                      ? 'text-sage-700'
                      : 'text-navy-950',
                )
              "
            >
              {{ sudahHadir ? "Sudah Hadir" : "Terdaftar" }}
            </dd>
          </div>
        </dl>

        <!-- Barcode 1D Code-128B + Kode Tiket Monospasi -->
        <div>
          <svg
            aria-hidden="true"
            :viewBox="`0 0 ${barcodeLayout.totalUnits} 44`"
            preserveAspectRatio="none"
            shape-rendering="crispEdges"
            class="h-11 w-full bg-white"
          >
            <rect :x="0" :y="0" :width="barcodeLayout.totalUnits" :height="44" fill="#ffffff" />
            <rect
              v-for="(r, idx) in barcodeLayout.rects"
              :key="idx"
              :x="r.x"
              :y="0"
              :width="r.w"
              :height="44"
              fill="#0d0d0f"
            />
          </svg>
          <div class="mt-1.5 flex items-center justify-between gap-2">
            <span
              :class="
                cn(
                  'font-mono text-[11px] font-extrabold tracking-wider',
                  isNatal ? 'text-[#ffffff]' : 'text-navy-950',
                )
              "
            >
              {{ props.ticketCode }}
            </span>
            <span
              :class="
                cn(
                  'text-[9px] font-bold tracking-[0.14em] uppercase',
                  isNatal ? 'text-[#f5deb3]' : 'text-navy-500',
                )
              "
            >
              {{ isNatal ? "ID Tiket" : "Control" }}
            </span>
          </div>
        </div>
      </div>
    </article>

    <div v-if="$slots.aksiTambahan" class="mt-5 print:hidden">
      <slot name="aksiTambahan" />
    </div>
  </div>
</template>
