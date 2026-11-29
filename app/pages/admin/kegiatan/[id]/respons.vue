<!-- File: app/pages/admin/kegiatan/[id]/respons.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type {
  AdminEventResponseItem,
  AdminEventResponsesResponse,
} from "#shared/types/admin";
import type { UiIconName } from "#shared/types/ui";
import { cn } from "#shared/utils/cn";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => String(route.params.id),
});

const emit = defineEmits<{
  eventUpdated: [];
}>();

const route = useRoute();
const eventId = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminEventResponsesResponse>(
  () => `admin-event-responses-${eventId.value}`,
  () =>
    $fetch<AdminEventResponsesResponse>(
      `/api/admin/events/${encodeURIComponent(eventId.value)}/responses`,
      { headers },
    ),
  {
    watch: [eventId],
  },
);

if (error.value || !data.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Kegiatan tidak ditemukan",
    fatal: true,
  });
}

useHead({
  title: computed(() =>
    data.value
      ? `Respons: ${data.value.event.title} \u2014 Panel Admin`
      : "Respons Formulir \u2014 Panel Admin",
  ),
});

const activeTab = computed<"ringkasan" | "individu">(() =>
  route.query.tab === "individu" ? "individu" : "ringkasan",
);

const dasar = computed(() => `/admin/kegiatan/${eventId.value}/respons`);

const kuotaSuffix = computed(() => {
  const quota = data.value?.form?.quota;
  return quota !== null && quota !== undefined ? ` dari kuota ${quota} peserta` : "";
});

const judulHalaman = computed(() => {
  if (!data.value) return "Respons";
  const total = data.value.total;
  const totalPeserta = data.value.totalPeserta;
  const collectiveEnabled = Boolean(data.value.form?.collectiveEnabled);
  return collectiveEnabled || totalPeserta !== total
    ? `${total} kiriman (${totalPeserta} peserta)`
    : `${total} respons`;
});

const currentNomor = computed(() => {
  const total = data.value?.total ?? 0;
  if (total <= 0) return 1;
  const raw = Number.parseInt(String(route.query.n ?? "1"), 10) || 1;
  return Math.min(Math.max(1, raw), total);
});

const activeItem = computed<AdminEventResponseItem | null>(() => {
  if (!data.value || data.value.responses.length === 0) return null;
  return data.value.responses[currentNomor.value - 1] ?? null;
});

const activeVersionDefinition = computed(() => {
  if (!data.value || !activeItem.value) return null;
  return data.value.versions[String(activeItem.value.formVersion)] ?? null;
});

const tabsNav = computed<ReadonlyArray<{ id: "ringkasan" | "individu"; label: string; icon: UiIconName; href: string }>>(() => [
  { id: "ringkasan", label: "Ringkasan", icon: "chart", href: dasar.value },
  {
    id: "individu",
    label: "Per respons",
    icon: "list",
    href: `${dasar.value}?tab=individu`,
  },
]);

async function handleDeletedSingle(nextNomor?: number): Promise<void> {
  emit("eventUpdated");
  await refresh();
  await navigateTo(`${dasar.value}?tab=individu&n=${nextNomor ?? 1}`, { replace: true });
}

async function handleDeletedAll(): Promise<void> {
  emit("eventUpdated");
  await refresh();
  await navigateTo(dasar.value, { replace: true });
}
</script>

<template>
  <div v-if="data" class="space-y-8">
    <template v-if="!data.hasForm || !data.definition">
      <AdminKepalaHalamanAdmin eyebrow="Formulir internal" judul="Respons" />
      <AdminKosongAdmin
        ikon="users"
        judul="Belum ada formulir"
        deskripsi="Buat formulir di tab Formulir terlebih dahulu. Respons peserta akan tampil di sini."
      />
    </template>

    <template v-else>
      <AdminKepalaHalamanAdmin
        eyebrow="Formulir internal"
        :judul="judulHalaman"
        :deskripsi="`${data.event.title}${kuotaSuffix}.`"
      >
        <template v-if="data.total > 0" #aksi>
          <AdminResponsAksiRespons
            mode="csv"
            :event-id="eventId"
            :total="data.total"
          />
        </template>
      </AdminKepalaHalamanAdmin>

      <AdminKosongAdmin
        v-if="data.total === 0"
        ikon="users"
        judul="Belum ada respons"
        deskripsi="Respons akan tampil di sini segera setelah peserta mengirim formulir."
      />

      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Tampilan respons"
            class="inline-flex gap-1 rounded-full bg-white p-1 ring-1 ring-inset ring-navy-200/80"
          >
            <NuxtLink
              v-for="t in tabsNav"
              :key="t.id"
              :to="t.href"
              :aria-current="activeTab === t.id ? 'page' : undefined"
              :class="
                cn(
                  'pressable inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm',
                  activeTab === t.id
                    ? 'bg-navy-950 font-medium text-white'
                    : 'text-navy-700 hover:bg-navy-50 hover:text-navy-950',
                )
              "
            >
              <UiIcon :name="t.icon" class="size-4" />
              {{ t.label }}
            </NuxtLink>
          </nav>

          <AdminResponsAksiRespons
            mode="all"
            :event-id="eventId"
            :total="data.total"
            @deleted="handleDeletedAll"
          />
        </div>

        <AdminResponsRingkasanRespons
          v-if="activeTab === 'ringkasan'"
          :summaries="data.summaries"
          :total="data.total"
        />

        <AdminResponsResponsIndividu
          v-else-if="activeItem"
          :event-id="eventId"
          :nomor="currentNomor"
          :total="data.total"
          :href-sebelum="
            currentNomor > 1 ? `${dasar}?tab=individu&n=${currentNomor - 1}` : null
          "
          :href-sesudah="
            currentNomor < data.total
              ? `${dasar}?tab=individu&n=${currentNomor + 1}`
              : null
          "
          :definition="data.definition"
          :version-definition="activeVersionDefinition"
          :response="{
            id: activeItem.id,
            email: activeItem.email,
            submittedAt: activeItem.submittedAt,
            editedAt: activeItem.editedAt,
            editCount: activeItem.editCount,
            emailStatus: activeItem.emailStatus,
            answers: activeItem.answers,
          }"
          :files="activeItem.files"
        >
          <template #aksi>
            <AdminResponsAksiRespons
              mode="single"
              :event-id="eventId"
              :response-id="activeItem.id"
              :nomor="currentNomor"
              :total="data.total"
              @deleted="handleDeletedSingle"
            />
          </template>
        </AdminResponsResponsIndividu>
      </template>
    </template>
  </div>
</template>
