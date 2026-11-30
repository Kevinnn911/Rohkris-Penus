<!-- File: app/pages/tiket/[code].vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { PublicTicketResponse } from "#shared/types/tiket";

definePageMeta({
  layout: "default",
  key: (route) => route.fullPath,
});

useHead({
  title: "E-Tiket Resmi Kegiatan",
  meta: [
    { key: "robots", name: "robots", content: "noindex, nofollow" },
    { key: "referrer", name: "referrer", content: "no-referrer" },
  ],
});

const route = useRoute();

const code = computed(() => String(route.params.code ?? ""));
const sig = computed(() => (typeof route.query.sig === "string" ? route.query.sig : ""));
const all = computed(() => (typeof route.query.all === "string" ? route.query.all : ""));
const rsig = computed(() => (typeof route.query.rsig === "string" ? route.query.rsig : ""));

const { data, error } = await useAsyncData<PublicTicketResponse>(
  () => `public-ticket-${code.value}-${sig.value}-${all.value}-${rsig.value}`,
  () =>
    $fetch<PublicTicketResponse>(`/api/public/tickets/${encodeURIComponent(code.value)}`, {
      query: {
        sig: sig.value,
        ...(all.value === "1" && rsig.value ? { all: "1", rsig: rsig.value } : {}),
      },
    }),
  {
    watch: [code, sig, all, rsig],
  },
);

if (error.value || !data.value) {
  const errObj = error.value as { statusCode?: number; status?: number } | null;
  const errCode = errObj?.statusCode ?? errObj?.status ?? 404;
  throw createError({
    statusCode: errCode === 404 ? 404 : 503,
    statusMessage:
      errCode === 404
        ? "Tiket tidak ditemukan"
        : "Gagal memuat E-Tiket. Silakan coba lagi beberapa saat.",
    fatal: true,
  });
}

const ticketBundle = computed(() => data.value!);
const event = computed(() => ticketBundle.value.event);
const tickets = computed(() => ticketBundle.value.tickets);
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="E-Tiket Resmi Terverifikasi"
      :title="event.title"
      description="Simpan gambar PNG beresolusi penuh atau tunjukkan halaman ini kepada panitia saat registrasi ulang di lokasi kegiatan."
      :breadcrumb="[
        { href: '/', label: 'Beranda' },
        { href: '/kegiatan', label: 'Kegiatan' },
        { href: `/kegiatan/${event.slug}`, label: event.title },
        { label: 'E-Tiket' },
      ]"
    />

    <div class="mx-auto max-w-4xl space-y-10 px-4 py-10 sm:px-6 sm:py-12">
      <div
        v-if="event.status === 'cancelled'"
        role="alert"
        class="mx-auto max-w-3xl rounded-2xl border-2 border-danger-600/30 bg-danger-50 px-5 py-4 text-sm text-danger-700"
      >
        <p class="font-bold">Kegiatan ini telah dibatalkan oleh panitia.</p>
        <p class="mt-1 text-xs leading-relaxed">
          E-Tiket ini tidak lagi berlaku untuk check-in di lokasi. Silakan hubungi panitia Rohkris untuk informasi penjadwalan ulang atau tindak lanjut.
        </p>
      </div>

      <div
        v-if="tickets.length > 1"
        class="mx-auto max-w-3xl rounded-2xl border border-navy-200 bg-ivory-50 px-5 py-3.5 text-sm text-navy-800"
      >
        Menampilkan <strong class="font-bold text-navy-950">{{ tickets.length }} E-Tiket</strong>
        {{ " " }}yang terdaftar pada kiriman rombongan ini. Anda dapat mengunduh masing-masing tiket sebagai gambar PNG.
      </div>

      <div class="space-y-12">
        <section v-for="(t, index) in tickets" :key="t.id" class="space-y-2">
          <p
            v-if="tickets.length > 1"
            class="mx-auto max-w-3xl text-xs font-bold tracking-wider text-navy-600 uppercase"
          >
            Tiket {{ index + 1 }} dari {{ tickets.length }}: {{ t.attendeeName }}
          </p>

          <TiketKartuETiket
            :id="`e-tiket-card-${t.ticketCode}`"
            :ticket-code="t.ticketCode"
            :ticket-design="event.ticketDesign"
            :attendee-name="t.attendeeName"
            :attendee-email="t.attendeeEmail"
            :attendee-phone="t.attendeePhone"
            :attendee-org="t.attendeeOrg"
            :representative-name="t.representativeName"
            :representative-phone="t.representativePhone"
            :participant-count="t.participantCount"
            :participants="t.participants"
            :event-title="event.title"
            :event-summary="event.summary"
            :event-date="event.eventDate"
            :start-at="event.startAt"
            :end-at="event.endAt"
            :event-location="event.location"
            :contact-info="event.contactInfo"
            :banner-url="event.bannerUrl"
            :ticket-image-url="t.ticketImageUrl"
            :qr-data-url="t.qrDataUrl"
            :benefits="t.benefits"
            :checkin-status="t.checkinStatus"
          >
            <template #aksiTambahan>
              <TiketAksiUnduhTiket
                :ticket-code="t.ticketCode"
                :ticket-design="event.ticketDesign"
                :attendee-name="t.attendeeName"
                :attendee-email="t.attendeeEmail"
                :attendee-phone="t.attendeePhone"
                :attendee-org="t.attendeeOrg"
                :representative-name="t.representativeName"
                :representative-phone="t.representativePhone"
                :participant-count="t.participantCount"
                :participants="t.participants"
                :event-title="event.title"
                :event-summary="event.summary"
                :event-date="event.eventDate"
                :start-at="event.startAt"
                :end-at="event.endAt"
                :event-location="event.location"
                :banner-url="event.bannerUrl"
                :ticket-download-url="t.ticketDownloadUrl"
                :qr-data-url="t.qrDataUrl"
                :benefits="t.benefits"
                :checkin-status="t.checkinStatus"
              />
            </template>
          </TiketKartuETiket>
        </section>
      </div>

      <div class="flex justify-center pt-2 print:hidden">
        <UiButtonLink :href="`/kegiatan/${event.slug}`" variant="secondary">
          <UiIcon name="arrow-left" class="size-4" />
          Lihat Halaman Kegiatan
        </UiButtonLink>
      </div>
    </div>
  </div>
</template>
