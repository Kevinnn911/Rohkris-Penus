<!-- File: app/pages/kegiatan/[slug]/daftar/ubah/[token].vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { PublicEditFormResponse, PublicFormSubmitResult } from "#shared/types/formulir-publik";

definePageMeta({
  key: (route) => route.fullPath,
});

useHead({
  title: "Ubah jawaban",
  meta: [
    { key: "robots", name: "robots", content: "noindex, nofollow" },
    { key: "referrer", name: "referrer", content: "no-referrer" },
  ],
});

const route = useRoute();
const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");
const slug = computed(() => String(route.params.slug ?? ""));
const token = computed(() => String(route.params.token ?? ""));

const { data, error } = await useAsyncData<PublicEditFormResponse>(
  () => `public-form-edit-${slug.value}-${token.value}`,
  () =>
    $fetch<PublicEditFormResponse>(
      `/api/public/forms/edit/${encodeURIComponent(token.value)}`,
      {
        query: { slug: slug.value },
      },
    ),
  {
    watch: [slug, token],
  },
);

if (error.value || !data.value) {
  const errObj = error.value as { statusCode?: number; status?: number } | null;
  const errCode = errObj?.statusCode ?? errObj?.status ?? 404;
  throw createError({
    statusCode: errCode === 404 ? 404 : 503,
    statusMessage:
      errCode === 404
        ? "Tautan ubah jawaban tidak ditemukan"
        : "Gagal memuat data jawaban. Silakan coba lagi.",
    fatal: true,
  });
}

const editData = computed(() => data.value!);
const kembali = computed(() => `/kegiatan/${editData.value.event.slug}`);
const calendarEvent = computed(() => ({
  title: editData.value.event.title,
  slug: editData.value.event.slug,
  startAt: editData.value.event.start_at,
  endAt: editData.value.event.end_at,
  location: editData.value.event.location,
  description: editData.value.event.summary,
  url: `${siteUrl}/kegiatan/${encodeURIComponent(editData.value.event.slug)}`,
}));
const isEditable = computed(
  () =>
    editData.value.canEdit &&
    Boolean(editData.value.definition) &&
    Boolean(editData.value.token) &&
    Boolean(editData.value.response),
);

async function saveEdit(fd: FormData): Promise<PublicFormSubmitResult> {
  return $fetch<PublicFormSubmitResult>(
    `/api/public/forms/edit/${encodeURIComponent(token.value)}`,
    {
      method: "POST",
      body: fd,
    },
  );
}
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Ubah jawaban"
      :title="editData.event.title"
    />

    <div v-if="!isEditable" class="mx-auto max-w-2xl px-4 pt-12 pb-8 sm:px-6">
      <div class="rounded-panel border border-navy-200/80 bg-white px-6 py-10 text-center">
        <h2 class="text-xl font-semibold tracking-heading text-navy-950">
          Jawaban tidak dapat diubah lagi
        </h2>
        <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-navy-600">
          Masa pendaftaran sudah berakhir atau panitia menonaktifkan perubahan jawaban. Hubungi
          panitia bila ada data yang perlu dikoreksi.
        </p>
        <div class="mt-6">
          <UiButtonLink :href="kembali" variant="secondary">
            <UiIcon name="arrow-left" class="size-4" />
            Kembali ke halaman kegiatan
          </UiButtonLink>
        </div>
      </div>
    </div>

    <div v-else class="mx-auto max-w-4xl px-4 pt-10 pb-8 sm:px-6 sm:pt-12">
      <FormulirPublik
        :definition="editData.definition!"
        :token="editData.token!"
        :collect-email="editData.form.collectEmail"
        :consent-text="editData.form.consentText"
        :collective-enabled="editData.form.collectiveEnabled"
        :registration-type="editData.form.registrationType"
        :initial-submission-mode="editData.response!.submissionMode"
        mode-locked
        :collective-ticket-mode="editData.form.collectiveTicketMode"
        :collective-max-participants="editData.form.collectiveMaxParticipants"
        :school-quota-enabled="editData.form.schoolQuotaEnabled"
        :school-quota-enforced="editData.form.schoolQuotaEnforced"
        :schools="editData.form.schools"
        :initial-school-id="editData.response!.schoolId"
        :initial-collective="editData.response!.collective"
        :on-submit="saveEdit"
        :initial-answers="editData.response!.answers"
        :initial-email="editData.response!.email"
        email-locked
        :initial-files="editData.response!.files"
        :calendar-event="calendarEvent"
        :back-href="kembali"
        submit-label="Simpan perubahan"
      />
    </div>
  </div>
</template>
