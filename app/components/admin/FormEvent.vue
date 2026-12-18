<!-- File: app/components/admin/FormEvent.vue -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import { EVENT_CATEGORIES, type EventRow, type RegistrationMode } from "#shared/types/db";
import { parseCoverImageLayout } from "#shared/utils/cover-layout";
import { TICKET_DESIGNS, normalizeTicketDesign, type TicketDesignId } from "#shared/utils/tickets/designs";

const props = defineProps<{
  event?: EventRow;
}>();

const emit = defineEmits<{
  saved: [result: AdminActionResult];
}>();

const KATEGORI_OPTIONS = EVENT_CATEGORIES.map((k) => ({ value: k, label: k }));

const MODE_OPTIONS = [
  { value: "tbd", label: "Belum ditentukan" },
  { value: "offline", label: "Tatap muka" },
  { value: "online", label: "Daring" },
  { value: "hybrid", label: "Hibrida" },
] as const;

const STATUS_PENDAFTARAN_OPTIONS = [
  { value: "not_open", label: "Belum dibuka" },
  { value: "open", label: "Dibuka" },
  { value: "closed", label: "Ditutup" },
  { value: "external_only", label: "Tanpa pendaftaran / langsung hadir" },
] as const;

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft (belum tampil publik)" },
  { value: "published", label: "Terbit" },
  { value: "archived", label: "Arsip" },
  { value: "cancelled", label: "Dibatalkan" },
] as const;

function buildInitialState(ev?: EventRow) {
  return {
    title: ev?.title ?? "",
    slug: ev?.slug ?? "",
    category: ev?.category ?? "Lainnya",
    summary: ev?.summary ?? "",
    description: ev?.description ?? "",
    cover_image_url: ev?.cover_image_url ?? "",
    cover_image_layout: parseCoverImageLayout(ev?.cover_image_layout),
    start_at: toDatetimeLocalValue(ev?.start_at),
    end_at: toDatetimeLocalValue(ev?.end_at),
    event_mode: ev?.event_mode ?? "tbd",
    location: ev?.location ?? "",
    registration_mode: (ev?.registration_mode ?? "external") as RegistrationMode,
    ticket_design: normalizeTicketDesign(ev?.ticket_design) as TicketDesignId,
    registration_status: ev?.registration_status ?? "not_open",
    registration_url: ev?.registration_url ?? "",
    registration_open_at: toDatetimeLocalValue(ev?.registration_open_at),
    registration_close_at: toDatetimeLocalValue(ev?.registration_close_at),
    resource_url: ev?.resource_url ?? "",
    cost_info: ev?.cost_info ?? "",
    dress_code: ev?.dress_code ?? "",
    participant_rules: ev?.participant_rules ?? "",
    contact_info: ev?.contact_info ?? "",
    status: ev?.status ?? "draft",
    is_featured: Boolean(ev?.is_featured),
  };
}

const form = reactive(buildInitialState(props.event));
const slugDisentuh = ref(Boolean(props.event?.slug));
const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

watch(
  () => props.event,
  (ev) => {
    Object.assign(form, buildInitialState(ev));
    slugDisentuh.value = Boolean(ev?.slug);
  },
);

const BANTUAN_MARKDOWN =
  "Mendukung Markdown: **tebal**, *miring*, - daftar, ## subjudul, dan [tautan](https://...).";
const DESKRIPSI_PENDAFTARAN =
  "Tombol \u201CDaftar Sekarang\u201D hanya muncul bila status Dibuka dan formulirnya siap: tautan https:// untuk formulir luar, atau formulir internal yang sudah berisi pertanyaan.";
const BANTUAN_TAUTAN_PENDAFTARAN =
  "Tautan tujuan tombol Daftar. Wajib diawali https://. Jangan diisi tautan poster.";

const registrationStatusOptions = computed(() =>
  form.registration_mode === "internal"
    ? STATUS_PENDAFTARAN_OPTIONS.filter((o) => o.value !== "external_only")
    : [...STATUS_PENDAFTARAN_OPTIONS],
);

watch(
  () => form.registration_mode,
  (mode) => {
    if (mode === "internal" && form.registration_status === "external_only") {
      form.registration_status = "not_open";
    }
  },
);

const err = computed(() => (result.value && !result.value.ok ? result.value.fieldErrors : undefined));

const registrationModeOptions = computed(() => [
  {
    value: "external" as const,
    judul: "Formulir luar",
    keterangan: "Tautan Google Form atau layanan lain. Data tersimpan di layanan tersebut.",
  },
  {
    value: "internal" as const,
    judul: "Formulir internal",
    keterangan: props.event
      ? "Dibuat di tab Formulir. Respons tersimpan di server dan bisa dilihat di tab Respons."
      : "Simpan kegiatan dulu, lalu buat pertanyaannya di tab Formulir.",
  },
]);

function onTitleUpdate(nilai: string) {
  form.title = nilai;
  if (!slugDisentuh.value) {
    form.slug = slugify(nilai);
  }
}

function onSlugUpdate(nilai: string) {
  slugDisentuh.value = true;
  form.slug = nilai;
}

async function handleSubmit() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const endpoint = props.event
      ? `/api/admin/events/${encodeURIComponent(props.event.id)}`
      : "/api/admin/events";
    const method = props.event ? "PATCH" : "POST";

    const payload = {
      ...form,
      registration_url: form.registration_mode === "internal" ? "" : form.registration_url,
    };

    const res = await $fetch<AdminActionResult>(endpoint, {
      method,
      body: payload,
    });

    result.value = res;
    if (res.ok) {
      emit("saved", res);
    }
  } catch (err) {
    result.value = {
      ok: false,
      message: parseAdminFetchError(err, "Perubahan gagal disimpan. Silakan coba lagi.").message,
    };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form class="space-y-6" @submit.prevent="handleSubmit">
    <AdminFieldGroup
      judul="Informasi Utama"
      deskripsi="Judul, alamat halaman, dan cerita lengkap kegiatan."
      ikon="file"
    >
      <AdminTextField
        id="title"
        name="title"
        label="Judul kegiatan"
        wajib
        :model-value="form.title"
        :error="err?.title"
        @update:model-value="onTitleUpdate"
      />

      <AdminTextField
        id="slug"
        name="slug"
        label="Slug URL"
        wajib
        :model-value="form.slug"
        bantuan="Alamat halaman publik, contoh: ibadah-natal-2026. Hanya huruf kecil, angka, dan tanda hubung."
        :error="err?.slug"
        @update:model-value="onSlugUpdate"
      />

      <AdminSelectField
        id="category"
        v-model="form.category"
        name="category"
        label="Kategori"
        :options="KATEGORI_OPTIONS"
        wajib
        :error="err?.category"
      />

      <AdminTextArea
        id="summary"
        v-model="form.summary"
        name="summary"
        label="Ringkasan singkat"
        :rows="2"
        bantuan="Satu sampai dua kalimat yang tampil di kartu kegiatan. Maksimal 300 karakter."
        :error="err?.summary"
      />

      <AdminTextArea
        id="description"
        v-model="form.description"
        name="description"
        label="Deskripsi lengkap"
        :rows="10"
        :bantuan="BANTUAN_MARKDOWN"
        :error="err?.description"
      />
    </AdminFieldGroup>

    <AdminFieldGroup judul="Poster / Gambar Sampul" ikon="image">
      <AdminUnggahGambar
        id="cover_image_url"
        v-model="form.cover_image_url"
        name="cover_image_url"
        label="Poster kegiatan"
        :error="err?.cover_image_url"
      />
      <AdminAturTataLetakFoto
        v-if="form.cover_image_url"
        v-model="form.cover_image_layout"
        :image-url="form.cover_image_url"
        card-label="Kartu Kegiatan (4:3)"
        detail-label="Halaman Detail (16:9)"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Waktu dan Tempat"
      deskripsi="Semua waktu memakai zona WIB (Asia/Jakarta)."
      ikon="calendar"
    >
      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="start_at"
          v-model="form.start_at"
          name="start_at"
          label="Mulai"
          type="datetime-local"
          :error="err?.start_at"
        />
        <AdminTextField
          id="end_at"
          v-model="form.end_at"
          name="end_at"
          label="Selesai"
          type="datetime-local"
          :error="err?.end_at"
        />
      </div>

      <AdminSelectField
        id="event_mode"
        v-model="form.event_mode"
        name="event_mode"
        label="Format kegiatan"
        :options="MODE_OPTIONS"
        :error="err?.event_mode"
      />

      <AdminTextField
        id="location"
        v-model="form.location"
        name="location"
        label="Lokasi"
        bantuan="Contoh: Aula sekolah, atau tautan ruang daring."
        :error="err?.location"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Pendaftaran"
      :deskripsi="DESKRIPSI_PENDAFTARAN"
      ikon="users"
    >
      <fieldset>
        <legend class="text-sm font-semibold text-navy-950">Jenis formulir pendaftaran</legend>
        <div class="mt-2 grid gap-3 sm:grid-cols-2">
          <label
            v-for="opsi in registrationModeOptions"
            :key="opsi.value"
            class="relative flex cursor-pointer gap-3 rounded-2xl border border-navy-200 bg-white p-4 transition-[border-color,background-color] duration-150 ease-out hover:border-navy-300 has-checked:border-navy-950 has-checked:bg-gold-50 has-focus-visible:ring-4 has-focus-visible:ring-gold-200"
          >
            <input
              v-model="form.registration_mode"
              type="radio"
              name="registration_mode"
              :value="opsi.value"
              class="mt-1 size-4 shrink-0 accent-navy-950"
            >
            <span>
              <span class="block text-md font-semibold text-navy-950">{{ opsi.judul }}</span>
              <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">{{ opsi.keterangan }}</span>
            </span>
          </label>
        </div>
      </fieldset>

      <div
        v-if="form.registration_mode === 'internal'"
        class="rounded-2xl border border-navy-200 bg-navy-50/70 p-4 sm:p-5"
      >
        <div
          v-if="props.event"
          class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="space-y-1">
            <p class="text-sm font-semibold text-navy-950">Atur Pertanyaan Formulir Internal</p>
            <p class="text-sm leading-relaxed text-navy-600">
              Jangan lupa klik <strong>Simpan Perubahan</strong> di bawah jika baru mengganti mode, lalu susun pertanyaan di halaman Formulir.
            </p>
          </div>
          <div class="flex shrink-0 flex-wrap gap-2">
            <UiButtonLink
              :href="`/admin/kegiatan/${props.event.id}/formulir`"
              variant="primary"
              size="sm"
            >
              Atur Pertanyaan Formulir
              <UiIcon name="arrow-right" class="size-4" />
            </UiButtonLink>
            <UiButtonLink
              :href="`/admin/kegiatan/${props.event.id}/respons`"
              variant="secondary"
              size="sm"
            >
              Lihat Respons
            </UiButtonLink>
          </div>
        </div>
        <p v-else class="text-sm leading-relaxed text-navy-700">
          <strong>Cara mengatur:</strong> Isi judul &amp; deskripsi kegiatan terlebih dahulu, lalu klik tombol
          {{ " " }}<strong>Simpan Kegiatan</strong> di bagian paling bawah. Setelah kegiatan tersimpan, klik tombol
          {{ " " }}<strong>Formulir</strong> pada kegiatan tersebut untuk menyusun daftar pertanyaan.
        </p>
      </div>

      <fieldset class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <legend class="flex items-center gap-2 text-sm font-semibold text-navy-950">
              <UiIcon name="ticket" class="size-4 text-navy-700" />
              Pilih Desain Tiket
            </legend>
            <p class="mt-0.5 text-xs text-navy-600">
              Desain ini dipakai untuk E-Tiket web, unduhan PNG/PDF, dan lampiran email peserta pada kegiatan ini.
            </p>
          </div>
          <NuxtLink
            to="/admin/desain-tiket"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
          >
            Lihat Katalog Desain Tiket
            <UiIcon name="arrow-up-right" class="size-3.5" />
          </NuxtLink>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <label
            v-for="desain in TICKET_DESIGNS"
            :key="desain.id"
            class="relative flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-navy-200 bg-white p-4 transition-[border-color,background-color] duration-150 ease-out hover:border-navy-300 has-checked:border-navy-950 has-checked:bg-gold-50 has-focus-visible:ring-4 has-focus-visible:ring-gold-200"
          >
            <div class="flex items-start gap-3">
              <input
                v-model="form.ticket_design"
                type="radio"
                name="ticket_design"
                :value="desain.id"
                class="mt-1 size-4 shrink-0 accent-navy-950"
              >
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-md font-semibold text-navy-950">
                    {{ desain.name }}
                  </span>
                  <span class="rounded-full bg-navy-950 px-2 py-0.5 text-[10px] font-bold tracking-wider text-gold-200 uppercase">
                    {{ desain.badge }}
                  </span>
                </div>
                <p class="mt-1 text-xs leading-relaxed text-navy-600">
                  {{ desain.description }}
                </p>
              </div>
            </div>

            <div class="flex items-center justify-between border-t border-navy-100 pt-2.5 pl-7">
              <div class="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  class="size-4 rounded-full ring-1 ring-navy-950/20"
                  :style="{ backgroundColor: desain.swatches.primary }"
                  title="Warna dasar kartu"
                />
                <span
                  aria-hidden="true"
                  class="size-4 rounded-full ring-1 ring-navy-950/20"
                  :style="{ backgroundColor: desain.swatches.accent }"
                  title="Warna aksen lencana"
                />
                <span
                  aria-hidden="true"
                  class="size-4 rounded-full ring-1 ring-navy-950/20"
                  :style="{ backgroundColor: desain.swatches.stub }"
                  title="Warna stub kanan"
                />
                <span class="ml-1 text-[11px] font-medium text-navy-500">
                  {{ desain.shortLabel }}
                </span>
              </div>
              <span
                v-if="form.ticket_design === desain.id"
                class="inline-flex items-center gap-1 text-xs font-semibold text-navy-950"
              >
                <UiIcon name="check" class="size-3.5" />
                Aktif
              </span>
            </div>
          </label>
        </div>
        <p v-if="err?.ticket_design" role="alert" class="text-xs font-medium text-danger-700">
          {{ err.ticket_design.join(" ") }}
        </p>
      </fieldset>

      <AdminSelectField
        id="registration_status"
        v-model="form.registration_status"
        name="registration_status"
        label="Status pendaftaran"
        :options="registrationStatusOptions"
        :error="err?.registration_status"
      />

      <div v-if="form.registration_mode !== 'internal'">
        <AdminTextField
          id="registration_url"
          v-model="form.registration_url"
          name="registration_url"
          label="Tautan PENDAFTARAN (Google Forms)"
          type="url"
          :bantuan="BANTUAN_TAUTAN_PENDAFTARAN"
          :error="err?.registration_url"
        />
      </div>

      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="registration_open_at"
          v-model="form.registration_open_at"
          name="registration_open_at"
          label="Pendaftaran dibuka"
          type="datetime-local"
          :error="err?.registration_open_at"
        />
        <AdminTextField
          id="registration_close_at"
          v-model="form.registration_close_at"
          name="registration_close_at"
          label="Pendaftaran ditutup"
          type="datetime-local"
          :error="err?.registration_close_at"
        />
      </div>

      <AdminTextField
        id="resource_url"
        v-model="form.resource_url"
        name="resource_url"
        label="Tautan DOKUMEN PENDUKUNG"
        type="url"
        bantuan="Berbeda dari tautan pendaftaran. Untuk rundown, booklet, atau surat izin."
        :error="err?.resource_url"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Informasi Tambahan"
      deskripsi="Semua bersifat opsional."
      ikon="info"
    >
      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="cost_info"
          v-model="form.cost_info"
          name="cost_info"
          label="Biaya"
          :error="err?.cost_info"
        />
        <AdminTextField
          id="dress_code"
          v-model="form.dress_code"
          name="dress_code"
          label="Dress code"
          :error="err?.dress_code"
        />
      </div>
      <AdminTextArea
        id="participant_rules"
        v-model="form.participant_rules"
        name="participant_rules"
        label="Ketentuan peserta"
        :rows="3"
        :error="err?.participant_rules"
      />
      <AdminTextField
        id="contact_info"
        v-model="form.contact_info"
        name="contact_info"
        label="Kontak panitia"
        :error="err?.contact_info"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Publikasi"
      deskripsi="Atur kapan kegiatan ini terlihat oleh pengunjung."
      ikon="eye"
    >
      <AdminSelectField
        id="status"
        v-model="form.status"
        name="status"
        label="Status publikasi"
        :options="STATUS_OPTIONS"
        wajib
        :error="err?.status"
      />

      <AdminCheckboxField
        id="is_featured"
        v-model="form.is_featured"
        name="is_featured"
        label="Tandai sebagai kegiatan unggulan"
        bantuan="Kegiatan unggulan tampil di bagian khusus pada beranda."
      />
    </AdminFieldGroup>

    <AdminBilahAksiForm :hasil="result" catatan="Kolom bertanda * wajib diisi.">
      <UiButtonLink
        v-if="props.event?.status === 'published'"
        :href="`/kegiatan/${props.event.slug}`"
        variant="ghost"
        target="_blank"
        rel="noopener noreferrer"
      >
        Lihat halaman publik
        <UiIcon name="arrow-up-right" class="size-4" />
        <span class="sr-only">(tab baru)</span>
      </UiButtonLink>
      <UiButtonLink href="/admin/kegiatan" variant="secondary">
        Batal
      </UiButtonLink>
      <AdminSubmitButton :pending="pending">
        <UiIcon name="check" class="size-4" />
        {{ props.event ? "Simpan Perubahan" : "Simpan Kegiatan" }}
      </AdminSubmitButton>
    </AdminBilahAksiForm>
  </form>
</template>
