<!-- File: app/components/admin/FormBerita.vue -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";

import type { AdminActionResult, AdminEventOption } from "#shared/types/admin";
import type { NewsPostRow } from "#shared/types/db";
import { parseCoverImageLayout } from "#shared/utils/cover-layout";

const props = defineProps<{
  post?: NewsPostRow;
  pilihanEvent: AdminEventOption[];
}>();

const emit = defineEmits<{
  saved: [result: AdminActionResult];
}>();

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft (belum tampil publik)" },
  { value: "published", label: "Terbit" },
  { value: "archived", label: "Arsip" },
] as const;

function buildInitialState(post?: NewsPostRow) {
  return {
    title: post?.title ?? "",
    slug: post?.slug ?? "",
    excerpt: post?.excerpt ?? "",
    body: post?.body ?? "",
    cover_image_url: post?.cover_image_url ?? "",
    cover_image_layout: parseCoverImageLayout(post?.cover_image_layout),
    event_id: post?.event_id ?? "",
    status: post?.status ?? "draft",
  };
}

const form = reactive(buildInitialState(props.post));
const slugDisentuh = ref(Boolean(props.post?.slug));
const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

watch(
  () => props.post,
  (post) => {
    Object.assign(form, buildInitialState(post));
    slugDisentuh.value = Boolean(post?.slug);
  },
);

const BANTUAN_MARKDOWN =
  "Mendukung Markdown: **tebal**, *miring*, ## subjudul, - daftar, [tautan](https://...).";

const err = computed(() => (result.value && !result.value.ok ? result.value.fieldErrors : undefined));

const opsiEvent = computed(() => [
  { value: "", label: "\u2014 Tidak terkait kegiatan \u2014" },
  ...props.pilihanEvent.map((e) => ({ value: e.id, label: e.title })),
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
    const endpoint = props.post
      ? `/api/admin/news/${encodeURIComponent(props.post.id)}`
      : "/api/admin/news";
    const method = props.post ? "PATCH" : "POST";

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
    <AdminFieldGroup
      judul="Isi Berita"
      deskripsi="Judul, ringkasan, dan isi lengkap berita."
      ikon="newspaper"
    >
      <AdminTextField
        id="title"
        name="title"
        label="Judul berita"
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
        bantuan="Alamat halaman publik, contoh: recap-natal-2026."
        :error="err?.slug"
        @update:model-value="onSlugUpdate"
      />

      <AdminTextArea
        id="excerpt"
        v-model="form.excerpt"
        name="excerpt"
        label="Ringkasan"
        :rows="2"
        bantuan="Tampil di daftar berita. Maksimal 300 karakter."
        :error="err?.excerpt"
      />

      <AdminTextArea
        id="body"
        v-model="form.body"
        name="body"
        label="Isi berita"
        :rows="14"
        :bantuan="BANTUAN_MARKDOWN"
        :error="err?.body"
      />
    </AdminFieldGroup>

    <AdminFieldGroup judul="Gambar Sampul" ikon="image">
      <AdminUnggahGambar
        id="cover_image_url"
        v-model="form.cover_image_url"
        name="cover_image_url"
        label="Sampul berita"
        :error="err?.cover_image_url"
      />
      <AdminAturTataLetakFoto
        v-if="form.cover_image_url"
        v-model="form.cover_image_layout"
        :image-url="form.cover_image_url"
        card-label="Kartu Berita (4:3)"
        detail-label="Halaman Berita (16:9)"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Publikasi"
      deskripsi="Tautkan ke kegiatan dan atur status tayang."
      ikon="eye"
    >
      <AdminSelectField
        id="event_id"
        v-model="form.event_id"
        name="event_id"
        label="Kegiatan terkait"
        :options="opsiEvent"
        bantuan="Opsional. Menautkan berita ini ke halaman detail kegiatan."
        :error="err?.event_id"
      />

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
      <UiButtonLink
        v-if="props.post?.status === 'published'"
        :href="`/berita/${props.post.slug}`"
        variant="ghost"
        target="_blank"
        rel="noopener noreferrer"
      >
        Lihat halaman publik
        <UiIcon name="arrow-up-right" class="size-4" />
        <span class="sr-only">(tab baru)</span>
      </UiButtonLink>
      <UiButtonLink href="/admin/berita" variant="secondary">
        Batal
      </UiButtonLink>
      <AdminSubmitButton :pending="pending">
        <UiIcon name="check" class="size-4" />
        {{ props.post ? "Simpan Perubahan" : "Simpan Berita" }}
      </AdminSubmitButton>
    </AdminBilahAksiForm>
  </form>
</template>
