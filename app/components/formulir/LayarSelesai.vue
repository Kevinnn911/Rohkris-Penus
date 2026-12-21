<!-- File: app/components/formulir/LayarSelesai.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import type { FormTicketPayload } from "#shared/types/formulir-publik";
import type { CalendarEventInput } from "#shared/utils/calendar";
import type { WhatsappInvite } from "#shared/utils/forms/whatsapp";

type CalendarEventProp = CalendarEventInput & { slug?: string };

const props = withDefaults(
  defineProps<{
    message: string;
    editPath: string | null;
    emailQueued: boolean;
    ticket?: FormTicketPayload | null;
    tickets?: FormTicketPayload[];
    publicTicketUrl?: string | null;
    whatsappInvite?: WhatsappInvite | null;
    calendarEvent?: CalendarEventProp | null;
    backHref?: string;
  }>(),
  {
    ticket: null,
    tickets: () => [],
    publicTicketUrl: null,
    whatsappInvite: null,
    calendarEvent: null,
    backHref: undefined,
  },
);

const requestUrl = useRequestURL();
const tersalin = ref(false);
const gagalSalinEdit = ref(false);
const tersalinTiketUrl = ref(false);
const gagalSalinTiketUrl = ref(false);

const editUrl = computed(() => {
  if (!props.editPath) return null;
  const origin = typeof window !== "undefined" ? window.location.origin : requestUrl.origin;
  return `${origin}${props.editPath}`;
});

const ticketList = computed(() =>
  props.tickets && props.tickets.length > 0
    ? props.tickets
    : props.ticket
      ? [props.ticket]
      : [],
);

function selectInputText(event: FocusEvent) {
  const target = event.currentTarget as HTMLInputElement | null;
  target?.select();
}

async function salinTeksKeClipboard(teks: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(teks);
      return true;
    } catch {
      // Lanjut ke fallback execCommand untuk WebView/HTTP.
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = teks;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

async function copyPublicTicketUrl() {
  if (!props.publicTicketUrl) return;
  const ok = await salinTeksKeClipboard(props.publicTicketUrl);
  tersalinTiketUrl.value = ok;
  gagalSalinTiketUrl.value = !ok;
}

async function copyEditUrl() {
  if (!editUrl.value) return;
  const ok = await salinTeksKeClipboard(editUrl.value);
  tersalin.value = ok;
  gagalSalinEdit.value = !ok;
}
</script>

<template>
  <div
    role="status"
    class="rounded-panel border border-navy-200/80 bg-white px-5 py-9 text-center sm:px-10 sm:py-11"
  >
    <div class="print:hidden">
      <span
        class="mx-auto grid size-14 place-items-center rounded-full bg-sage-100 text-sage-700 ring-1 ring-inset ring-sage-300"
      >
        <UiIcon name="check" class="size-6" />
      </span>
      <h2 class="mt-5 text-2xl font-bold tracking-heading text-navy-950 sm:text-3xl">
        Pendaftaran Berhasil
      </h2>
      <p class="mx-auto mt-2 max-w-lg whitespace-pre-line leading-relaxed text-navy-600">
        {{ message }}
      </p>
      <p v-if="emailQueued" class="mx-auto mt-2 max-w-md text-sm text-navy-500">
        {{
          ticketList.length > 0
            ? "E-Tiket resmi Anda sedang dikirim ke alamat email yang didaftarkan (cek kotak masuk/spam beberapa saat lagi)."
            : "Salinan jawaban Anda sedang dikirim ke alamat email yang didaftarkan."
        }}
      </p>
    </div>

    <!-- Render E-Tiket Stub Fisik (Mendukung Tiket Rombongan Terpadu maupun Tiket Terpisah per Peserta) -->
    <div v-if="ticketList.length > 0" class="my-8 space-y-10 text-left">
      <div
        v-if="ticketList.length > 1"
        class="mx-auto max-w-3xl rounded-2xl border border-navy-200 bg-ivory-50 px-4 py-3 text-xs font-medium text-navy-800 print:hidden"
      >
        Diterbitkan <strong>{{ ticketList.length }} E-Tiket terpisah</strong> untuk rombongan Anda.
        Silakan unduh masing-masing tiket PNG di bawah atau bagikan tautan halaman tiket resmi.
      </div>

      <div v-for="(item, idx) in ticketList" :key="item.ticketCode" class="space-y-2">
        <p
          v-if="ticketList.length > 1"
          class="mx-auto max-w-3xl text-xs font-bold tracking-wider text-navy-600 uppercase"
        >
          Tiket {{ idx + 1 }} dari {{ ticketList.length }}: {{ item.attendeeName }}
        </p>
        <TiketKartuETiket
          :id="`e-tiket-card-${item.ticketCode}`"
          :ticket-code="item.ticketCode"
          :ticket-design="item.ticketDesign"
          :attendee-name="item.attendeeName"
          :attendee-email="item.attendeeEmail"
          :attendee-phone="item.attendeePhone"
          :attendee-org="item.attendeeOrg"
          :representative-name="item.representativeName"
          :representative-phone="item.representativePhone"
          :participant-count="item.participantCount"
          :participants="item.participants"
          :event-title="item.eventTitle"
          :event-summary="item.eventSummary"
          :event-date="item.eventDate"
          :start-at="item.startAt"
          :end-at="item.endAt"
          :event-location="item.eventLocation"
          :banner-url="item.bannerUrl"
          :ticket-image-url="item.ticketImageUrl"
          :qr-data-url="item.qrDataUrl"
          :benefits="item.benefits"
        >
          <template #aksiTambahan>
            <TiketAksiUnduhTiket
              :ticket-code="item.ticketCode"
              :ticket-design="item.ticketDesign"
              :attendee-name="item.attendeeName"
              :attendee-email="item.attendeeEmail"
              :attendee-phone="item.attendeePhone"
              :attendee-org="item.attendeeOrg"
              :representative-name="item.representativeName"
              :representative-phone="item.representativePhone"
              :participant-count="item.participantCount"
              :participants="item.participants"
              :event-title="item.eventTitle"
              :event-summary="item.eventSummary"
              :event-date="item.eventDate"
              :start-at="item.startAt"
              :end-at="item.endAt"
              :event-location="item.eventLocation"
              :banner-url="item.bannerUrl"
              :ticket-download-url="item.ticketDownloadUrl"
              :qr-data-url="item.qrDataUrl"
              :benefits="item.benefits"
            />
          </template>
        </TiketKartuETiket>
      </div>
    </div>

    <!-- Tautan Permanen Halaman E-Tiket Resmi -->
    <div
      v-if="publicTicketUrl"
      class="mx-auto mt-6 max-w-2xl rounded-card border border-navy-200/80 bg-ivory-50 p-4 text-left print:hidden"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm font-semibold text-navy-950">Tautan Halaman E-Tiket Resmi</p>
        <a
          :href="publicTicketUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1 text-xs font-bold text-navy-800 underline underline-offset-4 hover:text-navy-950"
        >
          Buka di Tab Baru
          <UiIcon name="external" class="size-3.5" />
        </a>
      </div>
      <p class="mt-1 text-xs leading-relaxed text-navy-600">
        Simpan atau bagikan tautan ini kepada anggota rombongan untuk membuka dan mengunduh E-Tiket PNG kapan saja.
      </p>
      <div class="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          readonly
          :value="publicTicketUrl"
          aria-label="Tautan E-Tiket Resmi"
          class="min-h-11 min-w-0 flex-1 rounded-full border border-navy-200 bg-white px-4 text-sm text-navy-800"
          @focus="selectInputText"
        >
        <UiButton type="button" variant="secondary" @click="copyPublicTicketUrl">
          <UiIcon name="copy" class="size-4" />
          {{ tersalinTiketUrl ? "Tersalin" : "Salin Tautan" }}
        </UiButton>
      </div>
      <p v-if="gagalSalinTiketUrl" class="mt-2 text-xs text-danger-700">
        Salin otomatis diblokir browser. Ketuk kotak tautan di atas lalu pilih Salin manual.
      </p>
    </div>

    <!-- Kartu CTA Undangan Grup / Saluran WhatsApp (Aktif Mandiri ON/OFF) -->
    <div
      v-if="whatsappInvite"
      class="mx-auto mt-7 max-w-2xl rounded-card border-2 border-sage-600/35 bg-sage-100/75 p-5 text-left sm:p-6 print:hidden"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0">
          <p class="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-sage-700 uppercase">
            <UiIcon name="chat" class="size-4 shrink-0" />
            {{ whatsappInvite.title }}
          </p>
          <p class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-navy-800">
            {{ whatsappInvite.message }}
          </p>
        </div>
        <a
          :href="whatsappInvite.url"
          target="_blank"
          rel="noopener noreferrer"
          class="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-sage-700 px-5 py-2.5 text-sm font-bold text-white shadow-button hover:bg-sage-600"
        >
          {{ whatsappInvite.buttonLabel }}
          <UiIcon name="arrow-up-right" class="size-4" />
        </a>
      </div>
    </div>

    <div
      v-if="editUrl"
      class="mx-auto mt-7 max-w-2xl rounded-card bg-navy-50 p-4 text-left ring-1 ring-inset ring-navy-200/80 print:hidden"
    >
      <p class="text-sm font-semibold text-navy-950">Tautan untuk mengubah jawaban</p>
      <p class="mt-1 text-xs leading-relaxed text-navy-600">
        Simpan tautan ini secara pribadi. Siapa pun yang memilikinya dapat mengubah jawaban Anda.
      </p>
      <div class="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          readonly
          :value="editUrl"
          aria-label="Tautan ubah jawaban"
          class="min-h-11 min-w-0 flex-1 rounded-full border border-navy-200 bg-white px-4 text-sm text-navy-800"
          @focus="selectInputText"
        >
        <UiButton type="button" variant="secondary" @click="copyEditUrl">
          <UiIcon name="copy" class="size-4" />
          {{ tersalin ? "Tersalin" : "Salin" }}
        </UiButton>
      </div>
      <p v-if="gagalSalinEdit" class="mt-2 text-xs text-danger-700">
        Salin otomatis diblokir browser. Ketuk kotak tautan di atas lalu pilih Salin manual.
      </p>
    </div>

    <div
      v-if="calendarEvent"
      class="mx-auto mt-7 max-w-2xl rounded-card border border-navy-200/80 bg-ivory-50 p-4 text-left print:hidden"
    >
      <SiteEventCalendarShare
        :title="calendarEvent.title"
        :slug="calendarEvent.slug"
        :start-at="calendarEvent.startAt"
        :end-at="calendarEvent.endAt"
        :location="calendarEvent.location"
        :description="calendarEvent.description"
        :share-url="calendarEvent.url"
        heading="Simpan jadwal & bagikan ke teman"
      />
    </div>

    <div v-if="backHref" class="mt-8 print:hidden">
      <UiButtonLink :href="backHref" variant="secondary">
        <UiIcon name="arrow-left" class="size-4" />
        Kembali ke halaman kegiatan
      </UiButtonLink>
    </div>
    <NuxtLink
      v-else-if="!editPath"
      to="/"
      class="mt-6 inline-block text-sm text-navy-600 underline underline-offset-4 print:hidden"
    >
      Ke beranda
    </NuxtLink>
  </div>
</template>
