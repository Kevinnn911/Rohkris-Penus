<!-- File: app/pages/kegiatan/[slug]/daftar/index.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";

import type { PublicFormResponse, PublicFormSubmitResult } from "#shared/types/formulir-publik";

definePageMeta({
  key: (route) => route.fullPath,
});

const route = useRoute();
const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");
const slug = computed(() => String(route.params.slug ?? ""));

const { data, error } = await useAsyncData<PublicFormResponse>(
  () => `public-form-${slug.value}`,
  () => $fetch<PublicFormResponse>(`/api/public/forms/${encodeURIComponent(slug.value)}`),
  {
    watch: [slug],
  },
);

if (error.value || !data.value) {
  const errObj = error.value as { statusCode?: number; status?: number } | null;
  const errCode = errObj?.statusCode ?? errObj?.status ?? 404;
  throw createError({
    statusCode: errCode === 404 ? 404 : 503,
    statusMessage:
      errCode === 404
        ? "Kegiatan tidak ditemukan"
        : "Gagal memuat formulir pendaftaran. Silakan coba lagi.",
    fatal: true,
  });
}

if (!data.value.isInternal) {
  await navigateTo(`/kegiatan/${encodeURIComponent(data.value.event.slug)}`, {
    redirectCode: 302,
    replace: true,
  });
}

useHead(() => ({
  title: data.value?.event ? `Daftar: ${data.value.event.title}` : "Formulir pendaftaran",
  meta: [{ key: "robots", name: "robots", content: "noindex, nofollow" }],
}));

const formData = computed(() => data.value!);
const kembali = computed(() => `/kegiatan/${formData.value.event.slug}`);
const calendarEvent = computed(() => ({
  title: formData.value.event.title,
  slug: formData.value.event.slug,
  startAt: formData.value.event.start_at,
  endAt: formData.value.event.end_at,
  location: formData.value.event.location,
  description: formData.value.event.summary,
  url: `${siteUrl}/kegiatan/${encodeURIComponent(formData.value.event.slug)}`,
}));
const sudahTerkirim = ref(false);

watch(slug, () => {
  sudahTerkirim.value = false;
});
const remainingQuota = computed<number | null>(() => {
  const f = formData.value.form;
  if (!f || f.quota === null || f.quota === undefined) return null;
  return Math.max(0, f.quota - f.responseCount);
});
const isFormReady = computed(
  () =>
    formData.value.open &&
    Boolean(formData.value.form) &&
    Boolean(formData.value.definition) &&
    Boolean(formData.value.token),
);

const closedHint = computed(() => {
  const payload = formData.value;
  if (payload.registrationState === "segera_dibuka" && payload.event.registration_open_at) {
    return `Pendaftaran dibuka ${formatTanggal(payload.event.registration_open_at)}.`;
  }
  return payload.registrationLabel.hint ?? "Formulir pendaftaran belum tersedia.";
});

async function submitForm(fd: FormData): Promise<PublicFormSubmitResult> {
  return $fetch<PublicFormSubmitResult>(
    `/api/public/forms/${encodeURIComponent(formData.value.event.id)}/submit`,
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
      eyebrow="Formulir pendaftaran"
      :title="formData.event.title"
    >
      <template v-if="formData.intro && !sudahTerkirim" #description>
        <span class="whitespace-pre-line">{{ formData.intro }}</span>
      </template>
    </SitePageHeader>

    <div v-if="!isFormReady" class="mx-auto max-w-2xl px-4 pt-12 pb-8 sm:px-6">
      <div class="rounded-panel border border-navy-200/80 bg-white px-6 py-10 text-center">
        <h2 class="text-xl font-semibold tracking-heading text-navy-950">
          {{ formData.registrationLabel.text }}
        </h2>
        <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-navy-600">
          {{ closedHint }}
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
      <p
        v-if="formData.event.registration_close_at && !sudahTerkirim"
        class="mx-auto mb-6 max-w-2xl text-sm text-navy-600"
      >
        Pendaftaran ditutup
        <span class="font-medium text-navy-950">{{
          formatTanggal(formData.event.registration_close_at)
        }}</span>.
      </p>

      <FormulirPublik
        :form-id="formData.form!.id"
        :definition="formData.definition!"
        :token="formData.token!"
        :collect-email="formData.form!.collectEmail"
        :consent-text="formData.form!.consentText"
        :collective-enabled="formData.form!.collectiveEnabled"
        :registration-type="formData.form!.registrationType"
        :collective-ticket-mode="formData.form!.collectiveTicketMode"
        :collective-max-participants="formData.form!.collectiveMaxParticipants"
        :school-quota-enabled="formData.form!.schoolQuotaEnabled"
        :school-quota-enforced="formData.form!.schoolQuotaEnforced"
        :schools="formData.form!.schools"
        :remaining-quota="remainingQuota"
        :on-submit="submitForm"
        :calendar-event="calendarEvent"
        :back-href="kembali"
        @submitted="sudahTerkirim = true"
      />
    </div>
  </div>
</template>
