<!-- File: app/components/admin/FormMedia.vue -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";

import type { AdminActionResult, AdminEventOption } from "#shared/types/admin";
import type { MediaItemRow } from "#shared/types/db";

const props = defineProps<{
  media?: MediaItemRow;
  pilihanEvent: AdminEventOption[];
}>();

const emit = defineEmits<{
  saved: [result: AdminActionResult];
}>();

const TIPE_OPTIONS = [
  { value: "image", label: "Gambar" },
  { value: "video", label: "Video" },
  { value: "document", label: "Dokumen" },
] as const;

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft (belum tampil publik)" },
  { value: "published", label: "Terbit" },
  { value: "archived", label: "Arsip" },
] as const;

function buildInitialState(media?: MediaItemRow) {
  return {
    media_url: media?.media_url ?? "",
    media_type: media?.media_type ?? "image",
    alt_text: media?.alt_text ?? "",
    title: media?.title ?? "",
    caption: media?.caption ?? "",
    event_id: media?.event_id ?? "",
    taken_at: toDatetimeLocalValue(media?.taken_at),
    sort_order: String(media?.sort_order ?? 0),
    status: media?.status ?? "draft",
  };
}

const form = reactive(buildInitialState(props.media));
const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

watch(
  () => props.media,
  (media) => {
    Object.assign(form, buildInitialState(media));
  },
);

const err = computed(() => (result.value && !result.value.ok ? result.value.fieldErrors : undefined));

const opsiEvent = computed(() => [
  { value: "", label: "\u2014 Tidak terkait kegiatan \u2014" },
  ...props.pilihanEvent.map((e) => ({ value: e.id, label: e.title })),
]);

async function handleSubmit() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const endpoint = props.media
      ? `/api/admin/media/${encodeURIComponent(props.media.id)}`
      : "/api/admin/media";
    const method = props.media ? "PATCH" : "POST";

    const res = await $fetch<AdminActionResult>(endpoint, {
      method,
      body: { ...form },
    });

    result.value = res;
    if (res.ok) {
      emit("saved", res);
    }
  } catch {
    result.value = {
      ok: false,
      message: "Perubahan gagal disimpan. Silakan coba lagi.",
    };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form class="space-y-6" @submit.prevent="handleSubmit">
    <AdminFieldGroup judul="Berkas Media" ikon="image">
      <AdminUnggahGambar
        id="media_url"
        v-model="form.media_url"
        name="media_url"
        label="Gambar dokumentasi"
        :error="err?.media_url"
      />

      <AdminSelectField
        id="media_type"
        v-model="form.media_type"
        name="media_type"
        label="Jenis media"
        :options="TIPE_OPTIONS"
        :error="err?.media_type"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Keterangan"
      deskripsi="Teks alternatif wajib diisi agar dokumentasi dapat diakses pengguna pembaca layar."
      ikon="info"
    >
      <AdminTextField
        id="alt_text"
        v-model="form.alt_text"
        name="alt_text"
        label="Teks alternatif (alt text)"
        wajib
        bantuan="Jelaskan isi gambar secara singkat, contoh: &ldquo;Siswa menyanyikan pujian saat ibadah Natal&rdquo;."
        :error="err?.alt_text"
      />

      <AdminTextField
        id="title"
        v-model="form.title"
        name="title"
        label="Judul"
        :error="err?.title"
      />

      <AdminTextArea
        id="caption"
        v-model="form.caption"
        name="caption"
        label="Keterangan"
        :rows="2"
        :error="err?.caption"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Pengelompokan dan Publikasi"
      deskripsi="Kaitkan dengan kegiatan, atur urutan, dan status tayang."
      ikon="eye"
    >
      <AdminSelectField
        id="event_id"
        v-model="form.event_id"
        name="event_id"
        label="Kegiatan terkait"
        :options="opsiEvent"
        bantuan="Bila diisi, dokumentasi ini juga tampil di halaman detail kegiatan."
        :error="err?.event_id"
      />

      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="taken_at"
          v-model="form.taken_at"
          name="taken_at"
          label="Tanggal pengambilan"
          type="datetime-local"
          :error="err?.taken_at"
        />

        <AdminTextField
          id="sort_order"
          v-model="form.sort_order"
          name="sort_order"
          label="Urutan tampil"
          type="number"
          :min="0"
          :max="9999"
          bantuan="Angka lebih kecil tampil lebih dulu."
          :error="err?.sort_order"
        />
      </div>

      <AdminSelectField
        id="status"
        v-model="form.status"
        name="status"
        label="Status publikasi"
        :options="STATUS_OPTIONS"
        wajib
        :error="err?.status"
      />
    </AdminFieldGroup>

    <AdminBilahAksiForm :hasil="result" catatan="Kolom bertanda * wajib diisi.">
      <UiButtonLink href="/admin/galeri" variant="secondary">
        Batal
      </UiButtonLink>
      <AdminSubmitButton :pending="pending">
        <UiIcon name="check" class="size-4" />
        {{ props.media ? "Simpan Perubahan" : "Tambah Dokumentasi" }}
      </AdminSubmitButton>
    </AdminBilahAksiForm>
  </form>
</template>
