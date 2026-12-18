<!-- File: app/components/admin/formulir/PembangunFormulir.vue -->
<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { onBeforeRouteLeave } from "vue-router";

import type { AdminFormSaveResult } from "#shared/types/admin";
import {
  allQuestions,
  type CollectiveTicketMode,
  type FormDefinition,
  type FormSettings,
  type QuestionKind,
} from "#shared/types/forms";
import type { UiIconName } from "#shared/types/ui";
import { cn } from "#shared/utils/cn";
import {
  kelasInputBuilder,
  kelasTombolIkonBuilder,
} from "#shared/utils/forms/builder-classes";
import { parseDefinition, unreachableSections } from "#shared/utils/forms/definition-schema";
import { QUESTION_KIND_LABEL } from "#shared/utils/forms/display";
import {
  SCHOOL_DEFAULT_QUOTA,
  SCHOOL_MAX_ITEMS,
  SCHOOL_NAME_MAX_LENGTH,
  SCHOOL_QUOTA_MAX,
  computeSchoolOptions,
  isSchoolQuotaEnforced,
  makeSchoolId,
  resolveRegistrationType,
  type FormRegistrationType,
} from "#shared/utils/forms/school-quota";
import {
  detectWhatsappInviteKind,
  isValidWhatsappInviteUrl,
  resolveWhatsappInvite,
  WHATSAPP_MESSAGE_MAX_LENGTH,
  WHATSAPP_URL_MAX_LENGTH,
} from "#shared/utils/forms/whatsapp";
import { MAX_BENEFIT_NAME_LENGTH } from "#shared/utils/tickets/constants";
import { normalizeTicketDesign, TICKET_DESIGNS } from "#shared/utils/tickets/designs";
import { slugifyBenefitKey } from "#shared/utils/tickets/visual";

type Tab = "pertanyaan" | "pengaturan" | "pratinjau";

const props = withDefaults(
  defineProps<{
    eventId: string;
    eventSlug: string;
    initialDefinition: FormDefinition | null;
    initialSettings: FormSettings | null;
    revision: number;
    responseCount: number;
    lockedIds: string[];
    schoolUsage?: Record<string, number>;
    emailConfigured: boolean;
    modeInternal: boolean;
  }>(),
  {
    schoolUsage: () => ({}),
  },
);

const emit = defineEmits<{
  saved: [];
}>();

const WA_URL_PLACEHOLDER =
  "https://chat.whatsapp.com/... atau https://whatsapp.com/channel/...";
const WA_URL_ERROR_HINT =
  "Gunakan tautan HTTPS resmi WhatsApp (mis. https://chat.whatsapp.com/... atau https://whatsapp.com/channel/...).";
const CONSENT_PLACEHOLDER = "Jawaban Anda sudah kami terima. Terima kasih!";
const WA_MESSAGE_PLACEHOLDER =
  "Contoh: Silakan bergabung ke grup koordinasi peserta untuk info pakaian dan jadwal registrasi ulang.";

const TABS: ReadonlyArray<{ id: Tab; label: string; icon: UiIconName }> = [
  { id: "pertanyaan", label: "Pertanyaan", icon: "list" },
  { id: "pengaturan", label: "Pengaturan", icon: "settings" },
  { id: "pratinjau", label: "Pratinjau", icon: "eye" },
];

const TIPE_TAMBAH: ReadonlyArray<QuestionKind | "text"> = [
  "short_text",
  "paragraph",
  "multiple_choice",
  "checkboxes",
  "dropdown",
  "linear_scale",
  "mc_grid",
  "checkbox_grid",
  "date",
  "time",
  "file_upload",
  "text",
];

const { state, dispatch: rawDispatch } = useFormBuilder(
  props.initialDefinition,
  props.initialSettings,
);

const revision = ref(props.revision);
const userTouched = ref(false);
const collectiveMaxText = ref(String(state.value.settings.collectiveMaxParticipants ?? 20));
const quotaText = ref(state.value.settings.quota !== null ? String(state.value.settings.quota) : "");
const tab = ref<Tab>("pertanyaan");
const pending = ref(false);
const hasil = ref<{ ok: boolean; message: string; conflict?: boolean } | null>(null);
const masalahServer = ref<Array<{ message: string; path: Array<string | number> }>>([]);
const openAddMenu = reactive<Record<number, boolean>>({});
const bulkSchoolOpen = ref(false);
const bulkSchoolText = ref("");
const bulkDefaultQuotaText = ref(String(SCHOOL_DEFAULT_QUOTA));

const REGISTRATION_TYPE_OPTIONS: ReadonlyArray<{
  value: FormRegistrationType;
  judul: string;
  keterangan: string;
}> = [
  {
    value: "individual",
    judul: "Perorangan (Daftar Sendiri)",
    keterangan:
      "Setiap peserta mengisi formulir untuk dirinya sendiri. Cocok dipadukan dengan Kuota Per Sekolah.",
  },
  {
    value: "collective",
    judul: "Perwakilan / PJ (Rombongan)",
    keterangan:
      "1 perwakilan mendaftarkan hingga N peserta sekaligus. Dropdown sekolah tampil tanpa batas kuota per sekolah.",
  },
  {
    value: "both",
    judul: "Keduanya (Perorangan & PJ)",
    keterangan:
      "Pendaftar memilih sendiri apakah daftar perorangan atau sebagai PJ. Keduanya memotong sisa kuota sekolah yang sama.",
  },
];

const terkunci = computed(() => new Set(props.lockedIds));

const definition = computed(() => state.value.definition);
const settings = computed(() => state.value.settings);
const dirty = computed(() => state.value.dirty);

const registrationType = computed<FormRegistrationType>(() =>
  resolveRegistrationType(settings.value.registrationType, settings.value.collectiveEnabled),
);
const schoolQuotaEnforced = computed(() =>
  isSchoolQuotaEnforced(registrationType.value, settings.value.schoolQuotaEnabled),
);
const daftarSekolah = computed(() => settings.value.schoolQuotasConfig ?? []);
const previewSchools = computed(() =>
  computeSchoolOptions(daftarSekolah.value, props.schoolUsage ?? {}, schoolQuotaEnforced.value),
);

function dispatch(action: Parameters<typeof rawDispatch>[0]): void {
  if (action.type !== "saved" && action.type !== "load") {
    userTouched.value = true;
  } else {
    userTouched.value = false;
  }
  rawDispatch(action);
}

const validasi = computed(() => parseDefinition(definition.value));
const masalah = computed(() =>
  validasi.value.ok
    ? masalahServer.value.filter((m) => m.path[0] === "settings")
    : validasi.value.issues,
);
const tidakTerjangkau = computed(() =>
  validasi.value.ok ? unreachableSections(definition.value) : [],
);

function masalahItem(si: number, ii: number): string[] {
  return masalah.value
    .filter(
      (m) =>
        m.path[0] === "sections" &&
        m.path[1] === si &&
        m.path[2] === "items" &&
        m.path[3] === ii,
    )
    .map((m) => m.message);
}

function masalahBagian(si: number): string[] {
  return masalah.value
    .filter((m) => m.path[0] === "sections" && m.path[1] === si && m.path[2] !== "items")
    .map((m) => m.message);
}

const masalahUmum = computed(() =>
  masalah.value
    .filter((m) => m.path[0] !== "sections" && m.path[0] !== "settings")
    .map((m) => m.message),
);

const masalahPengaturan = computed(() =>
  masalah.value.filter((m) => m.path[0] === "settings").map((m) => m.message),
);

const nomorPertanyaan = computed(() => {
  const peta = new Map<string, number>();
  let n = 0;
  for (const s of definition.value.sections) {
    for (const it of s.items) {
      if (it.kind !== "text") {
        n += 1;
        peta.set(it.id, n);
      }
    }
  }
  return peta;
});

const daftarPertanyaan = computed(() => allQuestions(definition.value));

const shortTextQuestions = computed(() =>
  daftarPertanyaan.value.filter((q) => q.kind === "short_text"),
);

const participantListQuestions = computed(() =>
  daftarPertanyaan.value.filter((q) => q.kind === "paragraph" || q.kind === "short_text"),
);

const previewWhatsappInvite = computed(() =>
  resolveWhatsappInvite({
    enabled: settings.value.whatsappEnabled,
    url: settings.value.whatsappUrl,
    message: settings.value.whatsappMessage,
  }),
);

const previewKey = computed(
  () =>
    `${JSON.stringify(definition.value).length}-${registrationType.value}-${settings.value.collectiveTicketMode}-${String(settings.value.schoolQuotaEnabled)}-${daftarSekolah.value.length}`,
);

const daftarKupon = computed(() => settings.value.ticketBenefitsConfig ?? []);
const rawUrlWa = computed(() => (settings.value.whatsappUrl ?? "").trim());
const waUrlValid = computed(
  () => rawUrlWa.value.length > 0 && isValidWhatsappInviteUrl(rawUrlWa.value),
);
const waKind = computed(() =>
  waUrlValid.value ? detectWhatsappInviteKind(rawUrlWa.value) : null,
);

function handleBeforeUnload(e: BeforeUnloadEvent): void {
  e.preventDefault();
}

watch(
  [dirty, userTouched],
  ([isDirty, touched]) => {
    if (!import.meta.client) return;
    if (isDirty && touched) {
      window.addEventListener("beforeunload", handleBeforeUnload);
    } else {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  window.removeEventListener("beforeunload", handleBeforeUnload);
});

onBeforeRouteLeave(() => {
  if (!dirty.value || !userTouched.value) return true;
  return window.confirm("Perubahan formulir belum disimpan. Tinggalkan halaman ini?");
});

function patchSettings(patch: Partial<FormSettings>): void {
  dispatch({ type: "setSettings", patch });
}

function setRegistrationType(nextType: FormRegistrationType): void {
  patchSettings({
    registrationType: nextType,
    collectiveEnabled: nextType !== "individual",
  });
}

function addSchoolRow(): void {
  if (daftarSekolah.value.length >= SCHOOL_MAX_ITEMS) return;
  const usedIds = new Set(daftarSekolah.value.map((s) => s.id));
  patchSettings({
    schoolQuotasConfig: [
      ...daftarSekolah.value,
      {
        id: makeSchoolId(usedIds),
        name: "",
        quota: SCHOOL_DEFAULT_QUOTA,
      },
    ],
  });
}

function updateSchoolName(idx: number, nextName: string): void {
  const copy = [...daftarSekolah.value];
  const current = copy[idx];
  if (!current) return;
  copy[idx] = { ...current, name: nextName };
  patchSettings({ schoolQuotasConfig: copy });
}

function updateSchoolQuota(idx: number, raw: string): void {
  const copy = [...daftarSekolah.value];
  const current = copy[idx];
  if (!current) return;
  const trimmed = raw.trim();
  if (!trimmed) {
    copy[idx] = { ...current, quota: null };
    patchSettings({ schoolQuotasConfig: copy });
    return;
  }
  const n = Math.floor(Number(trimmed));
  if (Number.isFinite(n) && n >= 1) {
    copy[idx] = { ...current, quota: Math.min(SCHOOL_QUOTA_MAX, n) };
    patchSettings({ schoolQuotasConfig: copy });
  }
}

function removeSchoolRow(idx: number): void {
  patchSettings({
    schoolQuotasConfig: daftarSekolah.value.filter((_, i) => i !== idx),
  });
}

function importBulkSchools(): void {
  const lines = bulkSchoolText.value
    .split(/\r?\n/)
    .map((line) => line.trim().slice(0, SCHOOL_NAME_MAX_LENGTH))
    .filter(Boolean);
  if (lines.length === 0) return;

  const trimmedDefault = bulkDefaultQuotaText.value.trim();
  const parsedDefault = trimmedDefault === "" ? null : Math.floor(Number(trimmedDefault));
  const defaultQuota =
    parsedDefault !== null && Number.isFinite(parsedDefault) && parsedDefault >= 1
      ? Math.min(SCHOOL_QUOTA_MAX, parsedDefault)
      : null;

  const nextList = [...daftarSekolah.value];
  const usedIds = new Set(nextList.map((s) => s.id));
  const existingNames = new Set(nextList.map((s) => s.name.trim().toLowerCase()));

  for (const name of lines) {
    if (nextList.length >= SCHOOL_MAX_ITEMS) break;
    const norm = name.toLowerCase();
    if (existingNames.has(norm)) continue;
    const newIdVal = makeSchoolId(usedIds);
    usedIds.add(newIdVal);
    existingNames.add(norm);
    nextList.push({ id: newIdVal, name, quota: defaultQuota });
  }

  patchSettings({ schoolQuotasConfig: nextList });
  bulkSchoolText.value = "";
  bulkSchoolOpen.value = false;
}

function handleRemoveSection(sectionIndex: number, itemCount: number): void {
  if (
    itemCount === 0 ||
    window.confirm(
      "Hapus bagian ini? Pertanyaannya dipindahkan ke bagian di sebelahnya.",
    )
  ) {
    dispatch({ type: "removeSection", section: sectionIndex });
  }
}

function addCoupon(): void {
  const baru = [...daftarKupon.value];
  const used = new Set(baru.map((b) => b.key.toLowerCase()));
  const nextNum = baru.length + 1;
  const defaultName = `Kupon ${nextNum}`;
  const uniqueSuffix = `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 5)}`;
  baru.push({
    key: slugifyBenefitKey(`kupon_${uniqueSuffix}`, nextNum, used),
    name: defaultName,
  });
  patchSettings({ ticketBenefitsConfig: baru });
}

function updateCouponName(idx: number, namaBaru: string): void {
  const copy = [...daftarKupon.value];
  const current = copy[idx];
  if (!current) return;
  copy[idx] = { key: current.key, name: namaBaru };
  patchSettings({ ticketBenefitsConfig: copy });
}

function removeCoupon(idx: number): void {
  patchSettings({
    ticketBenefitsConfig: daftarKupon.value.filter((_, i) => i !== idx),
  });
}

function handleCollectiveMaxInput(raw: string): void {
  collectiveMaxText.value = raw;
  const trimmed = raw.trim();
  if (!trimmed) return;
  const n = Math.floor(Number(trimmed));
  if (Number.isFinite(n) && n >= 2 && n <= 100) {
    patchSettings({ collectiveMaxParticipants: n });
  }
}

function commitCollectiveMaxBlur(): void {
  const n = Math.floor(Number(collectiveMaxText.value.trim()));
  const clamped = Number.isFinite(n) ? Math.min(100, Math.max(2, n)) : 20;
  collectiveMaxText.value = String(clamped);
  if (settings.value.collectiveMaxParticipants !== clamped) {
    patchSettings({ collectiveMaxParticipants: clamped });
  }
}

function handleQuotaInput(raw: string): void {
  quotaText.value = raw;
  const trimmed = raw.trim();
  if (trimmed === "") {
    patchSettings({ quota: null });
    return;
  }
  const n = Math.floor(Number(trimmed));
  if (Number.isFinite(n) && n >= 1 && n <= 100000) {
    patchSettings({ quota: n });
  }
}

function commitQuotaBlur(): void {
  const trimmed = quotaText.value.trim();
  if (trimmed === "") {
    quotaText.value = "";
    if (settings.value.quota !== null) patchSettings({ quota: null });
    return;
  }
  const n = Math.floor(Number(trimmed));
  const clamped = Number.isFinite(n) && n > 0 ? Math.min(100000, Math.max(1, n)) : null;
  quotaText.value = clamped !== null ? String(clamped) : "";
  if (settings.value.quota !== clamped) {
    patchSettings({ quota: clamped });
  }
}

function reloadPage(): void {
  if (import.meta.client) {
    window.location.reload();
  }
}

async function simpan(): Promise<void> {
  commitCollectiveMaxBlur();
  commitQuotaBlur();
  if (!validasi.value.ok) {
    tab.value = "pertanyaan";
    hasil.value = {
      ok: false,
      message: "Periksa kembali pertanyaan yang ditandai merah.",
    };
    return;
  }
  hasil.value = null;
  pending.value = true;
  try {
    const r = await $fetch<AdminFormSaveResult>(
      `/api/admin/events/${encodeURIComponent(props.eventId)}/form`,
      {
        method: "PUT",
        body: {
          definition: definition.value,
          settings: settings.value,
          revision: revision.value,
        },
      },
    );
    if (r.ok) {
      revision.value = r.revision;
      masalahServer.value = [];
      dispatch({ type: "saved" });
      hasil.value = { ok: true, message: r.message };
      emit("saved");
    } else {
      const daftarMasalah = r.issues ?? [];
      masalahServer.value = daftarMasalah;
      if (daftarMasalah.some((i) => i.path[0] === "settings")) {
        tab.value = "pengaturan";
      }
      hasil.value = { ok: false, message: r.message, conflict: r.conflict };
    }
  } catch (err) {
    hasil.value = {
      ok: false,
      message: parseAdminFetchError(
        err,
        "Gagal menyimpan formulir. Periksa koneksi lalu coba lagi.",
      ).message,
    };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="space-y-6">
    <div
      v-if="!props.modeInternal"
      class="flex items-start gap-3 rounded-2xl border border-warning-600/20 bg-warning-50 px-4 py-3.5 text-sm text-warning-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <p>
        Formulir ini belum aktif untuk publik. Buka tab
        <NuxtLink
          :to="`/admin/kegiatan/${props.eventId}`"
          class="font-semibold underline underline-offset-4"
        >
          Detail
        </NuxtLink>
        lalu pilih <strong>Formulir internal</strong> pada bagian Pendaftaran.
      </p>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label="Builder formulir"
        class="inline-flex gap-1 rounded-full bg-white p-1 ring-1 ring-inset ring-navy-200/80"
      >
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          role="tab"
          :aria-selected="tab === t.id"
          :class="
            cn(
              'pressable inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm',
              tab === t.id
                ? 'bg-navy-950 font-medium text-white'
                : 'text-navy-700 hover:bg-navy-50 hover:text-navy-950',
            )
          "
          @click="tab = t.id"
        >
          <UiIcon :name="t.icon" class="size-4" />
          {{ t.label }}
        </button>
      </div>

      <a
        v-if="props.modeInternal && !dirty && revision > 0"
        :href="`/kegiatan/${props.eventSlug}/daftar`"
        target="_blank"
        rel="noopener noreferrer"
        class="pressable inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-navy-700 hover:bg-navy-50 hover:text-navy-950"
      >
        Buka formulir publik
        <UiIcon name="external" class="size-4" />
      </a>
    </div>

    <p v-if="props.responseCount > 0" class="text-sm text-navy-600">
      Sudah ada <strong class="text-navy-950">{{ props.responseCount }} peserta terdaftar</strong>. Jenis pertanyaan yang
      sudah ada dikunci; perubahan teks, mode kolektif, kupon tiket, dan opsi baru tetap boleh serta otomatis
      disinkronkan.
    </p>

    <!-- Tab Pertanyaan -->
    <div v-if="tab === 'pertanyaan'" class="space-y-6">
      <div class="rounded-card border border-navy-200/80 bg-white p-4 sm:p-5">
        <label for="intro-formulir" class="block text-sm font-semibold text-navy-950">
          Teks pembuka
        </label>
        <textarea
          id="intro-formulir"
          rows="2"
          maxlength="2000"
          :value="definition.intro ?? ''"
          placeholder="Mis. ketentuan peserta, informasi biaya, atau kontak panitia (opsional)"
          :class="cn(kelasInputBuilder, 'mt-2 resize-y text-sm')"
          @input="dispatch({ type: 'setIntro', intro: ($event.target as HTMLTextAreaElement).value })"
        />
      </div>

      <p v-if="masalahUmum.length > 0" role="alert" class="text-sm font-medium text-danger-700">
        {{ masalahUmum.join(" ") }}
      </p>

      <section
        v-for="(section, si) in definition.sections"
        :key="section.id"
        :aria-label="`Bagian ${si + 1}`"
        class="space-y-3"
      >
        <div
          v-if="definition.sections.length > 1"
          class="rounded-card border border-navy-950/80 bg-navy-950 p-4 text-white sm:p-5"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs font-medium tracking-wide text-gold-300 uppercase">
              Bagian {{ si + 1 }} dari {{ definition.sections.length }}
            </p>
            <div class="flex items-center gap-0.5">
              <button
                type="button"
                :disabled="si === 0"
                :class="cn(kelasTombolIkonBuilder, 'text-white/70 hover:bg-white/10 hover:text-white')"
                @click="dispatch({ type: 'moveSection', section: si, dir: -1 })"
              >
                <UiIcon name="chevron-up" class="size-4" />
                <span class="sr-only">Pindah bagian ke atas</span>
              </button>
              <button
                type="button"
                :disabled="si === definition.sections.length - 1"
                :class="cn(kelasTombolIkonBuilder, 'text-white/70 hover:bg-white/10 hover:text-white')"
                @click="dispatch({ type: 'moveSection', section: si, dir: 1 })"
              >
                <UiIcon name="chevron-down" class="size-4" />
                <span class="sr-only">Pindah bagian ke bawah</span>
              </button>
              <button
                type="button"
                :class="cn(kelasTombolIkonBuilder, 'text-white/70 hover:bg-white/10 hover:text-white')"
                @click="handleRemoveSection(si, section.items.length)"
              >
                <UiIcon name="trash" class="size-4" />
                <span class="sr-only">Hapus bagian</span>
              </button>
            </div>
          </div>
          <input
            :value="section.title"
            maxlength="500"
            :aria-label="`Judul bagian ${si + 1}`"
            placeholder="Judul bagian (opsional)"
            class="mt-2 block min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-md font-medium text-white placeholder:text-white/40 focus:border-white/50 focus:ring-4 focus:ring-white/10 focus:outline-none"
            @input="
              dispatch({
                type: 'updateSection',
                section: si,
                patch: { title: ($event.target as HTMLInputElement).value },
              })
            "
          >
          <textarea
            :value="section.description ?? ''"
            maxlength="2000"
            rows="1"
            :aria-label="`Deskripsi bagian ${si + 1}`"
            placeholder="Deskripsi bagian (opsional)"
            class="mt-2 block min-h-11 w-full resize-y rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-white/50 focus:ring-4 focus:ring-white/10 focus:outline-none"
            @input="
              dispatch({
                type: 'updateSection',
                section: si,
                patch: { description: ($event.target as HTMLTextAreaElement).value || undefined },
              })
            "
          />
          <p
            v-if="tidakTerjangkau.includes(section.id)"
            class="mt-2 flex items-start gap-1.5 text-xs text-gold-200"
          >
            <UiIcon name="alert" class="mt-px size-3.5 shrink-0" />
            Bagian ini tidak pernah dicapai dengan aturan lompat saat ini.
          </p>
          <p
            v-if="masalahBagian(si).length > 0"
            role="alert"
            class="mt-2 text-xs font-medium text-danger-50"
          >
            {{ masalahBagian(si).join(" ") }}
          </p>
        </div>

        <template v-if="section.items.length === 0">
          <p
            v-if="si === 0 && settings.collectiveEnabled"
            class="rounded-card border border-dashed border-navy-300 bg-ivory-50 px-5 py-6 text-center text-sm text-navy-600"
          >
            Bagian ini belum berisi pertanyaan tambahan. Formulir tetap aktif karena Mode Pendaftaran
            Perwakilan / Kolektif menampilkan blok Data Perwakilan (PJ) &amp; Daftar Peserta.
          </p>
          <p
            v-else-if="daftarPertanyaan.length === 0 && !settings.collectiveEnabled"
            class="rounded-card border border-dashed border-warning-600/40 bg-warning-50 px-5 py-6 text-center text-sm text-warning-700"
          >
            Formulir belum berisi pertanyaan. Tambahkan minimal satu pertanyaan atau aktifkan Mode
            Pendaftaran Perwakilan / Kolektif di tab Pengaturan agar halaman pendaftaran dapat diisi.
          </p>
          <p
            v-else
            class="rounded-card border border-dashed border-navy-300 bg-white px-5 py-6 text-center text-sm text-navy-500"
          >
            Bagian ini belum berisi pertanyaan.
          </p>
        </template>

        <AdminFormulirEditorPertanyaan
          v-for="(item, ii) in section.items"
          :key="item.id"
          :item="item"
          :nomor="nomorPertanyaan.get(item.id) ?? 0"
          :sections="definition.sections"
          :section-index="si"
          :type-locked="terkunci.has(item.id)"
          :issues="masalahItem(si, ii)"
          :can-move-up="!(si === 0 && ii === 0)"
          :can-move-down="!(si === definition.sections.length - 1 && ii === section.items.length - 1)"
          @change="dispatch({ type: 'updateItem', at: { section: si, item: ii }, item: $event })"
          @change-kind="dispatch({ type: 'changeKind', at: { section: si, item: ii }, kind: $event })"
          @move="dispatch({ type: 'moveItem', at: { section: si, item: ii }, dir: $event })"
          @duplicate="dispatch({ type: 'duplicateItem', at: { section: si, item: ii } })"
          @remove="dispatch({ type: 'removeItem', at: { section: si, item: ii } })"
        />

        <!-- Tambah Item -->
        <div>
          <button
            type="button"
            :aria-expanded="Boolean(openAddMenu[si])"
            class="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50"
            @click="openAddMenu[si] = !openAddMenu[si]"
          >
            <UiIcon name="plus" class="size-4" />
            Tambah pertanyaan
          </button>
          <div
            v-if="openAddMenu[si]"
            class="mt-2 grid gap-1.5 rounded-card border border-navy-200/80 bg-white p-2 transition-[opacity,translate] duration-150 ease-out starting:-translate-y-1 starting:opacity-0 sm:grid-cols-3"
          >
            <button
              v-for="k in TIPE_TAMBAH"
              :key="k"
              type="button"
              class="pressable flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm text-navy-800 hover:bg-navy-50 hover:text-navy-950"
              @click="
                dispatch({ type: 'addItem', section: si, kind: k });
                openAddMenu[si] = false;
              "
            >
              <UiIcon v-if="k === 'text'" name="edit" class="size-4 text-navy-500" />
              {{ k === "text" ? "Judul & deskripsi" : QUESTION_KIND_LABEL[k] }}
            </button>
          </div>
        </div>

        <div
          v-if="definition.sections.length > 1"
          class="flex flex-wrap items-center gap-2 rounded-card bg-white px-4 py-3 ring-1 ring-inset ring-navy-200/80"
        >
          <span class="text-sm text-navy-600">Setelah bagian {{ si + 1 }}:</span>
          <div class="relative min-w-56">
            <select
              :aria-label="`Tujuan setelah bagian ${si + 1}`"
              :value="section.next ?? ''"
              :class="cn(kelasInputBuilder, 'min-h-10 cursor-pointer appearance-none py-2 pr-9 text-sm')"
              @change="
                dispatch({
                  type: 'updateSection',
                  section: si,
                  patch: { next: ($event.target as HTMLSelectElement).value || undefined },
                })
              "
            >
              <option value="">Lanjut ke bagian berikutnya</option>
              <template v-for="(s, idx) in definition.sections" :key="s.id">
                <option v-if="idx > si + 1" :value="s.id">
                  Ke bagian {{ idx + 1 }}{{ s.title ? `: ${s.title}` : "" }}
                </option>
              </template>
              <option value="submit">Kirim formulir</option>
            </select>
            <UiIcon
              name="chevron-down"
              class="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-navy-500"
            />
          </div>
        </div>

        <button
          type="button"
          :disabled="definition.sections.length >= 30"
          class="pressable inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-navy-700 hover:bg-navy-100 hover:text-navy-950"
          @click="dispatch({ type: 'addSection', after: si })"
        >
          <UiIcon name="plus" class="size-4" />
          Tambah bagian setelah ini
        </button>
      </section>
    </div>

    <!-- Tab Pengaturan -->
    <div v-else-if="tab === 'pengaturan'" class="space-y-6">
      <div class="divide-y divide-navy-100 rounded-card border border-navy-200/80 bg-white px-5 sm:px-6">
        <label class="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span>
            <span class="block text-md font-semibold text-navy-950">Kumpulkan alamat email</span>
            <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">
              Peserta wajib mengisi email. Dibutuhkan untuk salinan jawaban, pengiriman E-Tiket ke email, &amp; batas satu respons per email.
            </span>
          </span>
          <input
            type="checkbox"
            :checked="settings.collectEmail"
            class="mt-1 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="
              ($event.target as HTMLInputElement).checked
                ? patchSettings({ collectEmail: true })
                : patchSettings({
                    collectEmail: false,
                    limitOnePerEmail: false,
                    sendConfirmation: false,
                  })
            "
          >
        </label>

        <label
          :class="
            cn(
              'flex items-start justify-between gap-4 py-4',
              !settings.collectEmail ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
            )
          "
        >
          <span>
            <span class="block text-md font-semibold text-navy-950">Batasi satu respons per email</span>
            <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">
              Mencegah pendaftaran ganda tanpa sengaja. Karena tanpa login, ini bukan verifikasi identitas.
            </span>
          </span>
          <input
            type="checkbox"
            :checked="settings.limitOnePerEmail"
            :disabled="!settings.collectEmail"
            class="mt-1 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="patchSettings({ limitOnePerEmail: ($event.target as HTMLInputElement).checked })"
          >
        </label>

        <label class="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span>
            <span class="block text-md font-semibold text-navy-950">
              Izinkan peserta mengubah respons setelah dikirim (Opsional)
            </span>
            <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">
              Nonaktif secara bawaan agar peserta tidak dapat mengubah data setelah mendaftar. Aktifkan hanya bila peserta perlu diberi tautan khusus untuk mengedit jawaban selama pendaftaran masih dibuka.
            </span>
          </span>
          <input
            type="checkbox"
            :checked="settings.allowEdit"
            class="mt-1 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="patchSettings({ allowEdit: ($event.target as HTMLInputElement).checked })"
          >
        </label>

        <label
          :class="
            cn(
              'flex items-start justify-between gap-4 py-4',
              !settings.collectEmail || !props.emailConfigured
                ? 'cursor-not-allowed opacity-60'
                : 'cursor-pointer',
            )
          "
        >
          <span>
            <span class="block text-md font-semibold text-navy-950">
              Kirim konfirmasi &amp; E-Tiket otomatis ke email peserta
            </span>
            <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">
              {{
                props.emailConfigured
                  ? "Email langsung terkirim begitu peserta selesai mendaftar, memuat kartu E-Tiket PNG asli beresolusi penuh yang seragam di Desktop maupun Handphone."
                  : "Belum tersedia: pengiriman email belum dikonfigurasi di server (lihat README, bagian Email)."
              }}
            </span>
          </span>
          <input
            type="checkbox"
            :checked="settings.sendConfirmation && props.emailConfigured"
            :disabled="!settings.collectEmail || !props.emailConfigured"
            class="mt-1 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="patchSettings({ sendConfirmation: ($event.target as HTMLInputElement).checked })"
          >
        </label>
      </div>

      <!-- Mode Pendaftaran: Perorangan / Perwakilan (PJ) / Keduanya -->
      <div class="divide-y divide-navy-100 rounded-card border border-navy-200/80 bg-white px-5 sm:px-6">
        <fieldset class="py-5">
          <legend class="block text-md font-semibold text-navy-950">
            Mode Pendaftaran Peserta
          </legend>
          <p class="mt-0.5 text-sm leading-relaxed text-navy-600">
            Tentukan apakah peserta mendaftar sendiri-sendiri, melalui perwakilan rombongan (PJ), atau bebas memilih keduanya di formulir yang sama.
          </p>
          <div class="mt-3 grid gap-3 sm:grid-cols-3">
            <label
              v-for="opsi in REGISTRATION_TYPE_OPTIONS"
              :key="opsi.value"
              :class="
                cn(
                  'relative flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-[border-color,background-color] duration-150 ease-out',
                  registrationType === opsi.value
                    ? 'border-navy-950 bg-gold-50'
                    : 'border-navy-200 bg-white hover:border-navy-300',
                )
              "
            >
              <input
                type="radio"
                name="form_registration_type"
                :value="opsi.value"
                :checked="registrationType === opsi.value"
                class="mt-1 size-4 shrink-0 accent-navy-950"
                @change="setRegistrationType(opsi.value)"
              >
              <span class="min-w-0">
                <span class="block text-sm font-semibold text-navy-950">{{ opsi.judul }}</span>
                <span class="mt-1 block text-xs leading-relaxed text-navy-600">
                  {{ opsi.keterangan }}
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        <div v-if="registrationType !== 'individual'" class="space-y-5 py-5">
          <div>
            <label for="collective-ticket-mode" class="block text-md font-semibold text-navy-950">
              Model penerbitan E-Tiket rombongan
            </label>
            <p class="mt-0.5 text-sm text-navy-600">
              Pilih apakah satu rombongan menerima satu E-Tiket terpadu atau tiket terpisah per peserta.
            </p>
            <select
              id="collective-ticket-mode"
              :value="settings.collectiveTicketMode ?? 'group_single'"
              :class="cn(kelasInputBuilder, 'mt-2 max-w-2xl')"
              @change="
                patchSettings({
                  collectiveTicketMode: ($event.target as HTMLSelectElement)
                    .value as CollectiveTicketMode,
                })
              "
            >
              <option value="group_single">
                1 Tiket Rombongan Terpadu (1 QR/Barcode memuat Nama Perwakilan, Daftar Peserta, &amp; kupon dikalikan jumlah orang)
              </option>
              <option value="per_participant">
                Tiket Terpisah per Peserta (Setiap anggota mendapat E-Tiket &amp; QR/Barcode sendiri dengan info Perwakilan)
              </option>
            </select>
          </div>

          <div>
            <label for="collective-max-p" class="block text-md font-semibold text-navy-950">
              Maksimal peserta per 1 perwakilan
            </label>
            <p class="mt-0.5 text-sm text-navy-600">
              Jumlah anggota maksimal yang boleh didaftarkan dalam satu kiriman perwakilan (2 sampai 100 orang).
            </p>
            <input
              id="collective-max-p"
              type="number"
              inputmode="numeric"
              min="2"
              max="100"
              :value="collectiveMaxText"
              :class="cn(kelasInputBuilder, 'mt-2 max-w-40')"
              @input="handleCollectiveMaxInput(($event.target as HTMLInputElement).value)"
              @blur="commitCollectiveMaxBlur"
            >
          </div>

          <div class="rounded-2xl border border-navy-200/80 bg-ivory-50 p-4">
            <div class="flex items-start gap-2.5">
              <UiIcon name="users" class="mt-0.5 size-4 shrink-0 text-navy-700" />
              <div>
                <p class="text-sm font-semibold text-navy-950">
                  Pemetaan Jawaban Formulir Lama (Opsional)
                </p>
                <p class="mt-0.5 text-xs leading-relaxed text-navy-600">
                  Untuk pendaftar baru, formulir otomatis menampilkan kolom Perwakilan &amp; Daftar Peserta dinamis.
                  Jika sebelumnya sudah ada pendaftar yang menuliskan daftar nama teman pada salah satu pertanyaan
                  teks formulir, pilih pertanyaan tersebut di bawah agar E-Tiket lama ikut terisi otomatis saat disimpan.
                </p>
              </div>
            </div>

            <div class="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label for="collective-phone-q" class="block text-xs font-semibold text-navy-800">
                  Pertanyaan Nomor WA Perwakilan (Data Lama)
                </label>
                <select
                  id="collective-phone-q"
                  :value="settings.collectiveRepPhoneQuestionId ?? ''"
                  :class="cn(kelasInputBuilder, 'mt-1.5 text-sm')"
                  @change="
                    patchSettings({
                      collectiveRepPhoneQuestionId:
                        ($event.target as HTMLSelectElement).value || null,
                    })
                  "
                >
                  <option value="">Otomatis deteksi pertanyaan WhatsApp / Telepon</option>
                  <option v-for="q in shortTextQuestions" :key="q.id" :value="q.id">
                    {{ q.title || `Pertanyaan #${q.id}` }}
                  </option>
                </select>
              </div>

              <div>
                <label for="collective-list-q" class="block text-xs font-semibold text-navy-800">
                  Pertanyaan Daftar Nama Teman / Peserta (Data Lama)
                </label>
                <select
                  id="collective-list-q"
                  :value="settings.collectiveParticipantsQuestionId ?? ''"
                  :class="cn(kelasInputBuilder, 'mt-1.5 text-sm')"
                  @change="
                    patchSettings({
                      collectiveParticipantsQuestionId:
                        ($event.target as HTMLSelectElement).value || null,
                    })
                  "
                >
                  <option value="">Otomatis deteksi pertanyaan Daftar Peserta / Anggota</option>
                  <option v-for="q in participantListQuestions" :key="q.id" :value="q.id">
                    {{ q.title || `Pertanyaan #${q.id}` }} ({{ QUESTION_KIND_LABEL[q.kind] || q.kind }})
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Daftar & Kuota Per Sekolah -->
      <div class="divide-y divide-navy-100 rounded-card border border-navy-200/80 bg-white px-5 sm:px-6">
        <label class="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span>
            <span class="block text-md font-semibold text-navy-950">
              Daftar &amp; Kuota Per Sekolah
            </span>
            <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">
              Tampilkan menu dropdown pilihan asal sekolah di formulir pendaftaran. Ideal untuk kegiatan antar-sekolah (mis. 10 sekolah undangan dengan jatah masing-masing 5 peserta).
            </span>
          </span>
          <input
            type="checkbox"
            :checked="settings.schoolQuotaEnabled"
            class="mt-1 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="
              patchSettings({
                schoolQuotaEnabled: ($event.target as HTMLInputElement).checked,
              })
            "
          >
        </label>

        <div v-if="settings.schoolQuotaEnabled" class="space-y-4 py-5">
          <div
            :class="
              cn(
                'flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs leading-relaxed',
                schoolQuotaEnforced
                  ? 'border-info-600/20 bg-info-50 text-info-700'
                  : 'border-navy-200 bg-ivory-50 text-navy-700',
              )
            "
          >
            <UiIcon name="info" class="mt-0.5 size-4 shrink-0" />
            <p v-if="registrationType === 'collective'">
              <strong>Mode Perwakilan (PJ) saja aktif:</strong> dropdown di formulir publik menampilkan pilihan asal sekolah
              <strong>tanpa batas kuota per sekolah</strong> (batas anggota mengikuti Maksimal Peserta per PJ di atas).
            </p>
            <p v-else-if="registrationType === 'both'">
              <strong>Mode Keduanya aktif:</strong> dropdown menampilkan sisa kuota per sekolah. Baik pendaftar Perorangan
              maupun kiriman PJ sama-sama memotong sisa kuota sekolah yang dipilih secara real-time.
            </p>
            <p v-else>
              <strong>Mode Perorangan aktif:</strong> dropdown menampilkan sisa kuota per sekolah (mis. <em>SMA MW (sisa 5)</em>).
              Setiap kiriman mengurangi kuota 1 kursi, dan sekolah bersisa 0 otomatis berstatus <em>Penuh</em>.
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="block text-sm font-semibold text-navy-950">
                Daftar Sekolah ({{ daftarSekolah.length }}/{{ SCHOOL_MAX_ITEMS }})
              </span>
              <span class="mt-0.5 block text-xs text-navy-600">
                Isi nama sekolah dan kuotanya (kosongkan kuota bila sekolah tersebut tanpa batas).
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-navy-800 ring-1 ring-inset ring-navy-300 hover:bg-navy-50"
                @click="bulkSchoolOpen = !bulkSchoolOpen"
              >
                <UiIcon name="list" class="size-3.5" />
                {{ bulkSchoolOpen ? "Tutup tempel massal" : "Tambah banyak sekaligus" }}
              </button>
              <button
                type="button"
                :disabled="daftarSekolah.length >= SCHOOL_MAX_ITEMS"
                class="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-navy-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                @click="addSchoolRow"
              >
                <UiIcon name="plus" class="size-3.5" />
                Tambah Sekolah
              </button>
            </div>
          </div>

          <!-- Panel tempel daftar sekolah massal (1 nama per baris) -->
          <div
            v-if="bulkSchoolOpen"
            class="space-y-3 rounded-2xl border border-navy-200 bg-ivory-50 p-4"
          >
            <label for="bulk-school-names" class="block text-xs font-semibold text-navy-950">
              Tempel daftar nama sekolah (satu sekolah per baris)
            </label>
            <textarea
              id="bulk-school-names"
              v-model="bulkSchoolText"
              rows="4"
              placeholder="SMA Mardi Waluya&#10;SMA Negeri 1 Cibinong&#10;SMK Plus Pelita Nusantara"
              :class="cn(kelasInputBuilder, 'resize-y text-sm')"
            />
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div>
                <label for="bulk-school-quota" class="block text-xs font-semibold text-navy-800">
                  Kuota bawaan per sekolah (kosongkan = tanpa batas)
                </label>
                <input
                  id="bulk-school-quota"
                  v-model="bulkDefaultQuotaText"
                  type="number"
                  inputmode="numeric"
                  min="1"
                  :max="SCHOOL_QUOTA_MAX"
                  placeholder="Tanpa batas"
                  :class="cn(kelasInputBuilder, 'mt-1 w-40 text-sm')"
                >
              </div>
              <UiButton
                type="button"
                size="sm"
                :disabled="!bulkSchoolText.trim()"
                @click="importBulkSchools"
              >
                <UiIcon name="plus" class="size-4" />
                Masukkan ke Daftar
              </UiButton>
            </div>
          </div>

          <div
            v-if="daftarSekolah.length === 0"
            class="rounded-2xl border border-dashed border-warning-600/40 bg-warning-50 px-4 py-4 text-center text-sm text-warning-700"
          >
            Belum ada sekolah ditambahkan. Klik <strong>Tambah Sekolah</strong> atau <strong>Tambah banyak sekaligus</strong>.
          </div>

          <div v-else class="space-y-2.5">
            <div
              v-for="(school, idx) in daftarSekolah"
              :key="school.id"
              class="flex flex-col gap-2 rounded-2xl border border-navy-200/80 bg-ivory-50/50 p-3 sm:flex-row sm:items-center"
            >
              <span
                aria-hidden="true"
                class="hidden size-7 shrink-0 place-items-center rounded-full bg-navy-950 font-mono text-xs font-bold text-white tabular-nums sm:grid"
              >
                {{ idx + 1 }}
              </span>
              <div class="min-w-0 flex-1">
                <label :for="`school-name-${school.id}`" class="sr-only">
                  Nama sekolah {{ idx + 1 }}
                </label>
                <input
                  :id="`school-name-${school.id}`"
                  type="text"
                  :value="school.name"
                  :maxlength="SCHOOL_NAME_MAX_LENGTH"
                  placeholder="Contoh: SMA Mardi Waluya"
                  :class="cn(kelasInputBuilder, 'text-sm font-medium')"
                  @input="updateSchoolName(idx, ($event.target as HTMLInputElement).value)"
                >
              </div>
              <div class="flex items-center gap-2">
                <div class="w-36 shrink-0">
                  <label :for="`school-quota-${school.id}`" class="sr-only">
                    Kuota {{ school.name || `sekolah ${idx + 1}` }}
                  </label>
                  <input
                    :id="`school-quota-${school.id}`"
                    type="number"
                    inputmode="numeric"
                    min="1"
                    :max="SCHOOL_QUOTA_MAX"
                    :value="school.quota ?? ''"
                    :disabled="registrationType === 'collective'"
                    :placeholder="
                      registrationType === 'collective' ? 'Tidak dibatasi' : 'Tanpa batas'
                    "
                    :class="
                      cn(
                        kelasInputBuilder,
                        'text-sm tabular-nums',
                        registrationType === 'collective' && 'bg-navy-50 text-navy-400',
                      )
                    "
                    @input="updateSchoolQuota(idx, ($event.target as HTMLInputElement).value)"
                  >
                </div>
                <span
                  v-if="(props.schoolUsage[school.id] ?? 0) > 0"
                  class="shrink-0 rounded-full bg-navy-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-navy-700"
                >
                  Terpakai: {{ props.schoolUsage[school.id] }}
                </span>
                <button
                  type="button"
                  :class="
                    cn(
                      kelasTombolIkonBuilder,
                      'text-navy-400 hover:bg-danger-50 hover:text-danger-600',
                    )
                  "
                  :title="`Hapus ${school.name || `sekolah ${idx + 1}`}`"
                  @click="removeSchoolRow(idx)"
                >
                  <UiIcon name="trash" class="size-4" />
                  <span class="sr-only">Hapus {{ school.name || `sekolah ${idx + 1}` }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Konfigurasi E-Tiket & Kode QR -->
      <div class="divide-y divide-navy-100 rounded-card border border-navy-200/80 bg-white px-5 sm:px-6">
        <label class="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span>
            <span class="block text-md font-semibold text-navy-950">
              Terbitkan E-Tiket &amp; Kode QR / Barcode
            </span>
            <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">
              Peserta otomatis mendapatkan E-Tiket bergaya stub fisik dengan QR Code &amp; Barcode 1D unik setelah mengisi formulir (dapat diunduh PNG/PDF dan dikirim ke email peserta).
            </span>
          </span>
          <input
            type="checkbox"
            :checked="settings.ticketEnabled"
            class="mt-1 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="patchSettings({ ticketEnabled: ($event.target as HTMLInputElement).checked })"
          >
        </label>

        <div v-if="settings.ticketEnabled" class="space-y-5 py-5">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="block text-md font-semibold text-navy-950">Pilih Desain Tiket</span>
                <span class="mt-0.5 block text-sm text-navy-600">
                  Pilih tampilan visual E-Tiket yang diterima peserta di layar, unduhan PNG/PDF, dan email konfirmasi.
                </span>
              </div>
              <NuxtLink
                to="/admin/desain-tiket"
                class="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
              >
                Buka Panel Desain Tiket
                <UiIcon name="external" class="size-3.5" />
              </NuxtLink>
            </div>

            <div class="mt-3 grid gap-3 sm:grid-cols-2">
              <label
                v-for="desain in TICKET_DESIGNS"
                :key="desain.id"
                :class="
                  cn(
                    'relative flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border p-4 transition-[border-color,background-color] duration-150 ease-out',
                    normalizeTicketDesign(settings.ticketDesign) === desain.id
                      ? 'border-navy-950 bg-gold-50'
                      : 'border-navy-200 bg-white hover:border-navy-300',
                  )
                "
              >
                <div class="flex items-start gap-3">
                  <input
                    type="radio"
                    name="form_ticket_design"
                    :value="desain.id"
                    :checked="normalizeTicketDesign(settings.ticketDesign) === desain.id"
                    class="mt-1 size-4 shrink-0 accent-navy-950"
                    @change="patchSettings({ ticketDesign: desain.id })"
                  >
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-sm font-semibold text-navy-950">{{ desain.name }}</span>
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
                      class="size-3.5 rounded-full ring-1 ring-navy-950/20"
                      :style="{ backgroundColor: desain.swatches.primary }"
                    />
                    <span
                      aria-hidden="true"
                      class="size-3.5 rounded-full ring-1 ring-navy-950/20"
                      :style="{ backgroundColor: desain.swatches.accent }"
                    />
                    <span
                      aria-hidden="true"
                      class="size-3.5 rounded-full ring-1 ring-navy-950/20"
                      :style="{ backgroundColor: desain.swatches.stub }"
                    />
                    <span class="ml-1 text-[11px] font-medium text-navy-500">
                      {{ desain.shortLabel }}
                    </span>
                  </div>
                  <span
                    v-if="normalizeTicketDesign(settings.ticketDesign) === desain.id"
                    class="inline-flex items-center gap-1 text-xs font-semibold text-navy-950"
                  >
                    <UiIcon name="check" class="size-3.5" />
                    Dipilih
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div>
            <label for="ticket-name-q" class="block text-md font-semibold text-navy-950">
              Pertanyaan penentu nama peserta / perwakilan
            </label>
            <p class="mt-0.5 text-sm text-navy-600">
              {{
                settings.collectiveEnabled
                  ? "Pada mode perwakilan, nama diambil otomatis dari kolom Perwakilan Pendaftar (atau dari pertanyaan ini untuk menyinkronkan data lama)."
                  : "Pilih pertanyaan yang jawabannya digunakan sebagai nama peserta yang tercetak di tiket."
              }}
            </p>
            <select
              id="ticket-name-q"
              :value="settings.ticketNameQuestionId ?? ''"
              :class="cn(kelasInputBuilder, 'mt-2 max-w-md')"
              @change="
                patchSettings({
                  ticketNameQuestionId: ($event.target as HTMLSelectElement).value || null,
                })
              "
            >
              <option value="">
                Otomatis deteksi (pertanyaan bernama &quot;Nama / Nama Lengkap&quot;)
              </option>
              <option v-for="q in shortTextQuestions" :key="q.id" :value="q.id">
                {{ q.title || `Pertanyaan #${q.id}` }} ({{ QUESTION_KIND_LABEL[q.kind] || q.kind }})
              </option>
            </select>
          </div>

          <div>
            <label for="ticket-mode" class="block text-md font-semibold text-navy-950">
              Mode penukaran di meja panitia (Scanner)
            </label>
            <p class="mt-0.5 text-sm text-navy-600">
              Tentukan bagaimana panitia memproses check-in dan kupon saat memindai tiket di lokasi acara.
            </p>
            <select
              id="ticket-mode"
              :value="settings.ticketRedemptionMode ?? 'flexible'"
              :class="cn(kelasInputBuilder, 'mt-2 max-w-md')"
              @change="
                patchSettings({
                  ticketRedemptionMode: ($event.target as HTMLSelectElement).value as
                    | 'flexible'
                    | 'all_in_one',
                })
              "
            >
              <option value="flexible">
                Fleksibel (Presensi &amp; penukaran kupon dapat dilakukan bertahap per stan / anggota)
              </option>
              <option value="all_in_one">
                Semua Sekaligus (Sekali pindai langsung mengonfirmasi presensi &amp; seluruh kupon)
              </option>
            </select>
          </div>

          <div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="block text-md font-semibold text-navy-950">
                  Daftar Kupon / Manfaat Tiket
                </span>
                <span class="mt-0.5 block text-sm text-navy-600">
                  Nama kupon yang tercetak di tiket &amp; meja pindai (misal Kupon Konsumsi, Photobooth, Souvenir).
                  Kosongkan semua bila tiket hanya untuk presensi.
                </span>
              </div>
              <button
                type="button"
                class="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-navy-900 ring-1 ring-inset ring-navy-300 hover:bg-navy-50"
                @click="addCoupon"
              >
                <UiIcon name="plus" class="size-3.5" />
                Tambah Kupon
              </button>
            </div>

            <div
              v-if="daftarKupon.length === 0"
              class="mt-3 flex items-center gap-2.5 rounded-2xl border border-dashed border-navy-300 bg-navy-50/40 px-4 py-3.5 text-sm text-navy-600"
            >
              <UiIcon name="ticket" class="size-4 shrink-0 text-navy-500" />
              <span>
                Tanpa kupon tambahan - tiket digunakan khusus untuk presensi kehadiran peserta.
              </span>
            </div>
            <div v-else class="mt-3 space-y-2.5">
              <div
                v-for="(benefit, idx) in daftarKupon"
                :key="benefit.key"
                class="flex items-center gap-2.5"
              >
                <span
                  aria-hidden="true"
                  class="grid size-8 shrink-0 place-items-center rounded-full bg-gold-200/80 text-xs font-bold text-navy-950 ring-1 ring-inset ring-navy-950/15"
                >
                  {{ idx + 1 }}
                </span>
                <div class="min-w-0 flex-1">
                  <input
                    type="text"
                    :value="benefit.name"
                    :maxlength="MAX_BENEFIT_NAME_LENGTH"
                    :aria-label="`Nama kupon ${idx + 1}`"
                    placeholder="Contoh: Kupon Konsumsi atau Photobooth"
                    :class="cn(kelasInputBuilder, 'text-sm font-medium')"
                    @input="updateCouponName(idx, ($event.target as HTMLInputElement).value)"
                  >
                </div>
                <button
                  type="button"
                  :class="
                    cn(
                      kelasTombolIkonBuilder,
                      'text-navy-400 hover:bg-danger-50 hover:text-danger-600',
                    )
                  "
                  :title="`Hapus kupon ${benefit.name || idx + 1}`"
                  @click="removeCoupon(idx)"
                >
                  <UiIcon name="trash" class="size-4" />
                  <span class="sr-only">Hapus kupon {{ benefit.name || idx + 1 }}</span>
                </button>
              </div>
            </div>

            <p v-if="props.responseCount > 0" class="mt-2.5 text-xs text-navy-500">
              Perubahan nama kupon, penambahan kupon, atau perubahan mode kolektif akan otomatis disinkronkan pada
              {{ props.responseCount }} peserta yang sudah terdaftar saat formulir disimpan.
            </p>
          </div>
        </div>
      </div>

      <!-- Undangan Grup / Saluran WhatsApp Fleksibel -->
      <div class="divide-y divide-navy-100 rounded-card border border-navy-200/80 bg-white px-5 sm:px-6">
        <label class="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span>
            <span class="block text-md font-semibold text-navy-950">
              Tampilkan undangan Grup / Saluran WhatsApp
            </span>
            <span class="mt-0.5 block text-sm leading-relaxed text-navy-600">
              Setelah selesai mengirim formulir, peserta melihat tombol untuk bergabung ke Grup atau Saluran WhatsApp resmi kegiatan (juga disertakan di email konfirmasi).
            </span>
          </span>
          <input
            type="checkbox"
            :checked="settings.whatsappEnabled"
            class="mt-1 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="patchSettings({ whatsappEnabled: ($event.target as HTMLInputElement).checked })"
          >
        </label>

        <div v-if="settings.whatsappEnabled" class="space-y-4 py-5">
          <div>
            <label for="whatsapp-url" class="block text-md font-semibold text-navy-950">
              Tautan Grup atau Saluran WhatsApp
            </label>
            <p class="mt-0.5 text-sm text-navy-600">
              Tempelkan tautan undangan resmi WhatsApp (Grup
              <code class="rounded bg-navy-100 px-1.5 py-0.5 text-xs">chat.whatsapp.com/...</code>
              atau Saluran
              <code class="rounded bg-navy-100 px-1.5 py-0.5 text-xs">whatsapp.com/channel/...</code>).
            </p>
            <input
              id="whatsapp-url"
              type="url"
              inputmode="url"
              :maxlength="WHATSAPP_URL_MAX_LENGTH"
              :value="settings.whatsappUrl ?? ''"
              :placeholder="WA_URL_PLACEHOLDER"
              :class="cn(kelasInputBuilder, 'mt-2 text-sm')"
              @input="patchSettings({ whatsappUrl: ($event.target as HTMLInputElement).value || null })"
            >
            <template v-if="rawUrlWa.length > 0">
              <p
                v-if="waUrlValid"
                class="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-sage-700 ring-1 ring-inset ring-sage-300"
              >
                <UiIcon name="chat" class="size-3.5" />
                {{
                  waKind === "channel"
                    ? 'Terdeteksi otomatis: Saluran WhatsApp (Tombol: "Ikuti Saluran WhatsApp")'
                    : 'Terdeteksi otomatis: Grup WhatsApp (Tombol: "Gabung Grup WhatsApp")'
                }}
              </p>
              <p v-else class="mt-2 flex items-center gap-1.5 text-xs font-medium text-danger-700">
                <UiIcon name="alert" class="size-3.5 shrink-0" />
                {{ WA_URL_ERROR_HINT }}
              </p>
            </template>
          </div>

          <div>
            <label for="whatsapp-message" class="block text-md font-semibold text-navy-950">
              Pesan ajakan (opsional)
            </label>
            <p class="mt-0.5 text-sm text-navy-600">
              Kosongkan bila ingin menggunakan kalimat ajakan standar sesuai jenis Grup atau Saluran.
            </p>
            <textarea
              id="whatsapp-message"
              rows="2"
              :maxlength="WHATSAPP_MESSAGE_MAX_LENGTH"
              :value="settings.whatsappMessage ?? ''"
              :placeholder="WA_MESSAGE_PLACEHOLDER"
              :class="cn(kelasInputBuilder, 'mt-2 resize-y text-sm')"
              @input="
                patchSettings({ whatsappMessage: ($event.target as HTMLTextAreaElement).value || null })
              "
            />
          </div>
        </div>
      </div>

      <div class="grid gap-5 rounded-card border border-navy-200/80 bg-white p-5 sm:p-6">
        <div>
          <label for="kuota-formulir" class="block text-md font-semibold text-navy-950">
            Kuota peserta
          </label>
          <p class="mt-0.5 text-sm text-navy-600">
            Kosongkan bila tanpa batas. Dihitung berdasarkan total kepala peserta terdaftar; saat kuota tercapai,
            tombol Daftar berubah menjadi &quot;Kuota Penuh&quot;.
            {{ props.responseCount > 0 ? ` Saat ini ${props.responseCount} peserta terdaftar.` : "" }}
          </p>
          <input
            id="kuota-formulir"
            type="number"
            inputmode="numeric"
            min="1"
            max="100000"
            :value="quotaText"
            :class="cn(kelasInputBuilder, 'mt-2 max-w-48')"
            @input="handleQuotaInput(($event.target as HTMLInputElement).value)"
            @blur="commitQuotaBlur"
          >
          <p class="mt-2 text-xs text-navy-500">
            Waktu buka &amp; tutup pendaftaran diatur di tab Detail (bagian Pendaftaran).
          </p>
        </div>

        <div>
          <label for="pesan-konfirmasi" class="block text-md font-semibold text-navy-950">
            Pesan setelah mengirim
          </label>
          <textarea
            id="pesan-konfirmasi"
            rows="3"
            maxlength="2000"
            :value="settings.confirmationMessage ?? ''"
            :placeholder="CONSENT_PLACEHOLDER"
            :class="cn(kelasInputBuilder, 'mt-2 resize-y text-sm')"
            @input="
              patchSettings({
                confirmationMessage: ($event.target as HTMLTextAreaElement).value || null,
              })
            "
          />
        </div>

        <div>
          <label for="teks-persetujuan" class="block text-md font-semibold text-navy-950">
            Persetujuan penggunaan data
          </label>
          <p class="mt-0.5 text-sm text-navy-600">
            Kotak centang wajib di akhir formulir. Disarankan tetap diisi karena peserta umumnya siswa di bawah umur.
          </p>
          <textarea
            id="teks-persetujuan"
            rows="3"
            maxlength="1000"
            :value="settings.consentText ?? ''"
            :class="cn(kelasInputBuilder, 'mt-2 resize-y text-sm')"
            @input="
              patchSettings({ consentText: ($event.target as HTMLTextAreaElement).value || null })
            "
          />
        </div>
      </div>

      <p
        v-if="masalahPengaturan.length > 0"
        role="alert"
        class="text-sm font-medium text-danger-700"
      >
        {{ masalahPengaturan.join(" ") }}
      </p>
    </div>

    <!-- Tab Pratinjau -->
    <div v-else class="mx-auto max-w-3xl">
      <p class="mb-4 rounded-2xl bg-info-50 px-4 py-3 text-sm text-info-700 ring-1 ring-inset ring-info-600/15">
        Pratinjau: coba isi untuk memeriksa urutan bagian, mode perwakilan/kolektif, dan validasi. Jawaban tidak
        dikirim ke server.
      </p>
      <FormulirPublik
        v-if="validasi.ok"
        :key="previewKey"
        :definition="definition"
        token=""
        :collect-email="settings.collectEmail"
        :consent-text="settings.consentText"
        :collective-enabled="registrationType !== 'individual'"
        :registration-type="registrationType"
        :collective-ticket-mode="settings.collectiveTicketMode"
        :collective-max-participants="settings.collectiveMaxParticipants"
        :school-quota-enabled="settings.schoolQuotaEnabled"
        :school-quota-enforced="schoolQuotaEnforced"
        :schools="previewSchools"
        :preview-whatsapp-invite="previewWhatsappInvite"
        preview
      />
      <p v-else class="text-sm font-medium text-danger-700">
        Perbaiki pertanyaan yang ditandai sebelum melihat pratinjau.
      </p>
    </div>

    <!-- Bilah simpan menempel di bawah layar -->
    <div class="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 space-y-2.5 sm:bottom-5">
      <div
        v-if="hasil"
        :role="hasil.ok ? 'status' : 'alert'"
        :class="
          cn(
            'flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-[opacity,translate] duration-200 ease-out starting:-translate-y-1 starting:opacity-0',
            hasil.ok
              ? 'border-sage-300 bg-sage-100 text-sage-700'
              : 'border-danger-600/20 bg-danger-50 text-danger-700',
          )
        "
      >
        <UiIcon :name="hasil.ok ? 'check' : 'alert'" class="mt-px size-4 shrink-0" />
        <span class="min-w-0">
          {{ hasil.message }}
          <button
            v-if="hasil.conflict"
            type="button"
            class="ml-2 underline underline-offset-4"
            @click="reloadPage"
          >
            Muat ulang
          </button>
        </span>
      </div>

      <div class="flex flex-col gap-3 rounded-bar border border-navy-200/60 bg-white p-2.5 shadow-float sm:flex-row sm:items-center sm:justify-between sm:pl-6">
        <p class="hidden text-sm text-navy-500 sm:block">
          {{
            dirty
              ? "Ada perubahan yang belum disimpan."
              : revision > 0
                ? "Semua perubahan tersimpan."
                : "Formulir belum pernah disimpan."
          }}
        </p>
        <UiButton
          type="button"
          :disabled="pending || (!dirty && revision > 0)"
          :aria-busy="pending"
          class="px-6"
          @click="simpan"
        >
          <UiIcon name="check" class="size-4" />
          {{ pending ? "Menyimpan\u2026" : "Simpan formulir" }}
        </UiButton>
      </div>
    </div>
  </div>
</template>
