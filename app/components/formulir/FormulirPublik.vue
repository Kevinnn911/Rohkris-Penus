<!-- File: app/components/formulir/FormulirPublik.vue -->
<script setup lang="ts">
import { computed, nextTick, ref } from "vue";

import {
  allQuestions,
  type Answers,
  type AnswerValue,
  type CollectiveSubmissionData,
  type CollectiveTicketMode,
  type FormDefinition,
} from "#shared/types/forms";
import type {
  BerkasLama,
  FormTicketPayload,
  KirimFn,
} from "#shared/types/formulir-publik";
import { nextSectionIndex } from "#shared/utils/forms/branching";
import {
  COLLECTIVE_DEFAULT_MAX_PARTICIPANTS,
  COLLECTIVE_NAME_MAX_LENGTH,
  COLLECTIVE_NOTE_MAX_LENGTH,
  COLLECTIVE_PHONE_MAX_LENGTH,
  validateCollectivePayload,
} from "#shared/utils/forms/collective";
import { isValidEmail, validateSection } from "#shared/utils/forms/validate-answers";
import type { WhatsappInvite } from "#shared/utils/forms/whatsapp";

type DraftParticipantRow = {
  name: string;
  note: string;
};

type SelesaiState = {
  message: string;
  editPath: string | null;
  emailQueued: boolean;
  ticket?: FormTicketPayload | null;
  tickets?: FormTicketPayload[];
  publicTicketUrl?: string | null;
  whatsappInvite?: WhatsappInvite | null;
};

const props = withDefaults(
  defineProps<{
    definition: FormDefinition;
    /** Token anti-spam bertanda tangan dari server (kosong pada pratinjau). */
    token: string;
    collectEmail: boolean;
    consentText: string | null;
    collectiveEnabled?: boolean;
    collectiveTicketMode?: CollectiveTicketMode;
    collectiveMaxParticipants?: number;
    initialCollective?: CollectiveSubmissionData | null;
    onSubmit?: KirimFn;
    initialAnswers?: Answers;
    initialEmail?: string;
    /** Email tidak bisa diubah pada halaman ubah jawaban. */
    emailLocked?: boolean;
    initialFiles?: Record<string, BerkasLama[]>;
    backHref?: string;
    /** Mode pratinjau builder: tanpa kirim sungguhan. */
    preview?: boolean;
    previewWhatsappInvite?: WhatsappInvite | null;
    submitLabel?: string;
  }>(),
  {
    collectiveEnabled: false,
    collectiveTicketMode: "group_single",
    collectiveMaxParticipants: COLLECTIVE_DEFAULT_MAX_PARTICIPANTS,
    initialCollective: null,
    onSubmit: undefined,
    initialAnswers: () => ({}),
    initialEmail: "",
    emailLocked: false,
    initialFiles: () => ({}),
    backHref: undefined,
    preview: false,
    previewWhatsappInvite: null,
    submitLabel: "Kirim",
  },
);

const maxParticipants = computed(() =>
  Math.min(
    100,
    Math.max(2, props.collectiveMaxParticipants || COLLECTIVE_DEFAULT_MAX_PARTICIPANTS),
  ),
);

const answers = ref<Answers>({ ...props.initialAnswers });
const files = ref<Record<string, File[]>>({});
const kept = ref<Record<string, BerkasLama[]>>(
  Object.fromEntries(
    Object.entries(props.initialFiles).map(([k, v]) => [k, v.map((item) => ({ ...item }))]),
  ),
);
const email = ref(props.initialEmail);
const consent = ref(false);
const honeypot = ref("");

// State Mode Perwakilan / Kolektif
const repName = ref<string>(props.initialCollective?.repName ?? "");
const repPhone = ref<string>(props.initialCollective?.repPhone ?? "");
const repOrg = ref<string>(props.initialCollective?.repOrg ?? "");
const repIncluded = ref<boolean>(props.initialCollective?.repIncluded ?? true);
const participantRows = ref<DraftParticipantRow[]>(
  props.initialCollective?.participants && props.initialCollective.participants.length > 0
    ? props.initialCollective.participants.map((p) => ({
        name: p.name,
        note: p.note ?? "",
      }))
    : [{ name: props.initialCollective?.repName ?? "", note: "" }],
);

const riwayat = ref<number[]>([0]);
const errors = ref<Record<string, string>>({});
const pesan = ref<{ tone: "danger" | "info"; text: string; reload?: boolean } | null>(null);
const selesai = ref<SelesaiState | null>(null);
const pending = ref(false);
const atasRef = ref<HTMLDivElement | null>(null);

const indeks = computed(() => riwayat.value[riwayat.value.length - 1] ?? 0);
const section = computed(() => props.definition.sections[indeks.value]);
const tujuan = computed(() =>
  section.value ? nextSectionIndex(props.definition, indeks.value, answers.value) : null,
);
const terakhir = computed(() => tujuan.value === null);
const banyakBagian = computed(() => props.definition.sections.length > 1);

function omitRecordKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

function hapusGalat(id: string) {
  if (!(id in errors.value)) return;
  errors.value = omitRecordKey(errors.value, id);
}

function susunPayloadKolektif(): CollectiveSubmissionData {
  const syncedRows = participantRows.value.map((row, idx) => {
    const effectiveName = idx === 0 && repIncluded.value ? repName.value.trim() : row.name.trim();
    const cleanNote = row.note.trim();
    return cleanNote ? { name: effectiveName, note: cleanNote } : { name: effectiveName };
  });
  return {
    repName: repName.value.trim(),
    repPhone: repPhone.value.trim(),
    repOrg: repOrg.value.trim() || undefined,
    repIncluded: repIncluded.value,
    participants: syncedRows,
  };
}

function handleRepNameChange(nextVal: string) {
  repName.value = nextVal;
  hapusGalat("_rep_name");
  if (repIncluded.value) {
    hapusGalat("_participant_0");
    if (participantRows.value.length === 0) {
      participantRows.value = [{ name: nextVal, note: "" }];
      return;
    }
    const copy = [...participantRows.value];
    copy[0] = { ...copy[0]!, name: nextVal };
    participantRows.value = copy;
  }
}

function handleToggleRepIncluded(checked: boolean) {
  repIncluded.value = checked;
  hapusGalat("_participants");
  hapusGalat("_participant_0");

  const prev = participantRows.value;
  if (checked) {
    if (prev.length === 0) {
      participantRows.value = [{ name: repName.value, note: "" }];
      return;
    }
    const first = prev[0]!;
    if (!first.name.trim() || first.name.trim().toLowerCase() === repName.value.trim().toLowerCase()) {
      const copy = [...prev];
      copy[0] = { ...first, name: repName.value };
      participantRows.value = copy;
      return;
    }
    if (prev.length < maxParticipants.value) {
      participantRows.value = [{ name: repName.value, note: "" }, ...prev];
      return;
    }
    const copy = [...prev];
    copy[0] = { ...first, name: repName.value };
    participantRows.value = copy;
    return;
  }

  // Saat perwakilan tidak ikut hadir sebagai peserta:
  if (prev.length > 1 && prev[0]?.name.trim().toLowerCase() === repName.value.trim().toLowerCase()) {
    participantRows.value = prev.slice(1);
    return;
  }
  if (prev.length === 1 && prev[0]?.name.trim().toLowerCase() === repName.value.trim().toLowerCase()) {
    participantRows.value = [{ name: "", note: prev[0].note }];
  }
}

function tambahBarisPeserta() {
  if (participantRows.value.length >= maxParticipants.value) return;
  hapusGalat("_participants");
  participantRows.value = [...participantRows.value, { name: "", note: "" }];
}

function hapusBarisPeserta(index: number) {
  if (participantRows.value.length <= 1) return;
  if (index === 0 && repIncluded.value) return;
  hapusGalat(`_participant_${index}`);
  participantRows.value = participantRows.value.filter((_, i) => i !== index);
}

function ubahBarisPeserta(index: number, patch: Partial<DraftParticipantRow>) {
  hapusGalat(`_participant_${index}`);
  hapusGalat("_participants");
  participantRows.value = participantRows.value.map((row, i) =>
    i === index ? { ...row, ...patch } : row,
  );
}

function hitungBerkas(): Record<string, number> {
  const n: Record<string, number> = {};
  for (const q of allQuestions(props.definition)) {
    if (q.kind === "file_upload") {
      n[q.id] = (files.value[q.id]?.length ?? 0) + (kept.value[q.id]?.length ?? 0);
    }
  }
  return n;
}

function gulirKeAtas() {
  nextTick(() => {
    atasRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
    atasRef.value?.focus({ preventScroll: true });
  });
}

function fokusGalat(ids: string[]) {
  if (ids.length === 0) return;
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(
      `[data-q="${ids[0]}"] input, [data-q="${ids[0]}"] textarea, [data-q="${ids[0]}"] select`,
    );
    el?.focus();
  });
}

function cekBagian(): Record<string, string> {
  if (!section.value) return {};
  const e: Record<string, string> = {};
  if (indeks.value === 0 && props.collectEmail) {
    if (!email.value.trim()) e._email = "Alamat email wajib diisi.";
    else if (!isValidEmail(email.value)) e._email = "Masukkan alamat email yang valid.";
  }
  if (indeks.value === 0 && props.collectiveEnabled) {
    const checkCol = validateCollectivePayload(susunPayloadKolektif(), maxParticipants.value);
    if (!checkCol.ok) {
      Object.assign(e, checkCol.errors);
    }
  }
  Object.assign(e, validateSection(section.value, answers.value, hitungBerkas()));
  if (terakhir.value && props.consentText && !consent.value) {
    e._consent = "Centang persetujuan untuk melanjutkan.";
  }
  return e;
}

function lanjut() {
  const e = cekBagian();
  if (Object.keys(e).length > 0) {
    errors.value = e;
    fokusGalat(Object.keys(e));
    return;
  }
  if (tujuan.value !== null) {
    errors.value = {};
    riwayat.value = [...riwayat.value, tujuan.value];
    gulirKeAtas();
  }
}

function kembali() {
  if (riwayat.value.length <= 1) return;
  errors.value = {};
  pesan.value = null;
  riwayat.value = riwayat.value.slice(0, -1);
  gulirKeAtas();
}

function bangunPayload(): FormData {
  const fd = new FormData();
  if (honeypot.value) fd.append("website", honeypot.value);
  fd.append("answers", JSON.stringify(answers.value));
  fd.append("token", props.token);
  if (props.collectEmail) fd.append("email", email.value.trim());
  if (consent.value) fd.append("consent", "on");
  if (props.collectiveEnabled) {
    fd.append("collective", JSON.stringify(susunPayloadKolektif()));
  }

  for (const [qid, list] of Object.entries(files.value)) {
    for (const f of list) fd.append(`file:${qid}`, f);
  }
  for (const [qid, list] of Object.entries(kept.value)) {
    for (const f of list) fd.append(`keep:${qid}`, f.id);
  }
  return fd;
}

async function kirim() {
  if (pending.value) return;
  const e = cekBagian();
  if (Object.keys(e).length > 0) {
    errors.value = e;
    fokusGalat(Object.keys(e));
    return;
  }
  if (props.preview || !props.onSubmit) {
    selesai.value = {
      message: "Mode pratinjau: tanggapan tidak disimpan ke server.",
      editPath: null,
      emailQueued: false,
      ticket: null,
      tickets: [],
      publicTicketUrl: null,
      whatsappInvite: props.previewWhatsappInvite,
    };
    return;
  }

  pesan.value = null;
  pending.value = true;
  try {
    const hasil = await props.onSubmit(bangunPayload());
    if (!hasil.ok) {
      if (hasil.errors) errors.value = hasil.errors;
      pesan.value = { tone: "danger", text: hasil.message, reload: hasil.reload };
      gulirKeAtas();
      return;
    }
    selesai.value = {
      message: hasil.message,
      editPath: hasil.editPath,
      emailQueued: hasil.emailQueued,
      ticket: hasil.ticket,
      tickets: hasil.tickets,
      publicTicketUrl: hasil.publicTicketUrl,
      whatsappInvite: hasil.whatsappInvite,
    };
    gulirKeAtas();
  } catch (err) {
    const fetchErr = err as {
      data?: { statusMessage?: string; message?: string };
      statusMessage?: string;
      message?: string;
    };
    pesan.value = {
      tone: "danger",
      text:
        fetchErr?.data?.statusMessage ||
        fetchErr?.data?.message ||
        fetchErr?.statusMessage ||
        fetchErr?.message ||
        "Terjadi kesalahan koneksi. Periksa internet Anda lalu coba lagi.",
    };
    gulirKeAtas();
  } finally {
    pending.value = false;
  }
}

function handleFormSubmit() {
  if (terakhir.value) {
    void kirim();
  } else {
    lanjut();
  }
}

function setJawaban(id: string, v: AnswerValue | undefined) {
  answers.value =
    v === undefined ? omitRecordKey(answers.value, id) : { ...answers.value, [id]: v };
  if (errors.value[id]) hapusGalat(id);
}

function setFilesForQuestion(id: string, f: File[]) {
  files.value = { ...files.value, [id]: f };
  if (errors.value[id]) hapusGalat(id);
}

function setKeptForQuestion(id: string, f: BerkasLama[]) {
  kept.value = { ...kept.value, [id]: f };
}

function onEmailInput(event: Event) {
  const target = event.target as HTMLInputElement;
  email.value = target.value;
  if (errors.value._email) hapusGalat("_email");
}

function onConsentChange(event: Event) {
  const target = event.target as HTMLInputElement;
  consent.value = target.checked;
  if (errors.value._consent) hapusGalat("_consent");
}

function onRepNameInput(event: Event) {
  const target = event.target as HTMLInputElement;
  handleRepNameChange(target.value);
}

function onRepPhoneInput(event: Event) {
  const target = event.target as HTMLInputElement;
  repPhone.value = target.value;
  if (errors.value._rep_phone) hapusGalat("_rep_phone");
}

function onRepOrgInput(event: Event) {
  const target = event.target as HTMLInputElement;
  repOrg.value = target.value;
  if (errors.value._rep_org) hapusGalat("_rep_org");
}

function onRepIncludedChange(event: Event) {
  const target = event.target as HTMLInputElement;
  handleToggleRepIncluded(target.checked);
}

function onParticipantNameInput(index: number, event: Event) {
  const target = event.target as HTMLInputElement;
  ubahBarisPeserta(index, { name: target.value });
}

function onParticipantNoteInput(index: number, event: Event) {
  const target = event.target as HTMLInputElement;
  ubahBarisPeserta(index, { note: target.value });
}

function reloadPage() {
  window.location.reload();
}
</script>

<template>
  <div v-if="selesai" ref="atasRef" tabindex="-1" class="scroll-mt-28 focus:outline-none">
    <FormulirLayarSelesai
      :message="selesai.message"
      :edit-path="selesai.editPath"
      :email-queued="selesai.emailQueued"
      :ticket="selesai.ticket"
      :tickets="selesai.tickets"
      :public-ticket-url="selesai.publicTicketUrl"
      :whatsapp-invite="selesai.whatsappInvite"
      :back-href="backHref"
    />
  </div>

  <div
    v-else-if="!section"
    role="alert"
    class="mx-auto max-w-2xl rounded-card border border-navy-200/80 bg-white p-6 text-center text-navy-600"
  >
    Formulir belum memiliki pertanyaan.
  </div>

  <div
    v-else
    ref="atasRef"
    tabindex="-1"
    class="mx-auto max-w-2xl scroll-mt-28 focus:outline-none"
  >
    <p v-if="banyakBagian" class="mb-4 text-sm font-medium text-navy-600" aria-live="polite">
      Bagian {{ riwayat.length }}
      <span v-if="section.title" class="text-navy-950"> - {{ section.title }}</span>
    </p>

    <form novalidate class="space-y-5" @submit.prevent="handleFormSubmit">
      <!-- Honeypot: tidak terlihat & tidak bisa difokus pengguna sungguhan. -->
      <div aria-hidden="true" class="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Situs web
          <input
            v-model="honeypot"
            type="text"
            name="website"
            tabindex="-1"
            autocomplete="off"
          >
        </label>
      </div>

      <div
        v-for="(s, si) in definition.sections"
        :key="s.id"
        :hidden="si !== indeks"
        class="space-y-5"
      >
        <p
          v-if="s.description && si === indeks"
          class="whitespace-pre-line rounded-card bg-white px-5 py-4 text-sm leading-relaxed text-navy-700 ring-1 ring-inset ring-navy-200/80"
        >
          {{ s.description }}
        </p>

        <FormulirKartu v-if="si === 0 && collectEmail" :galat="Boolean(errors._email)" data-q="_email">
          <label for="formulir-email" class="block text-md font-semibold text-navy-950">
            Email
            <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
            <span class="sr-only"> (wajib)</span>
          </label>
          <p id="formulir-email-desk" class="mt-1 text-sm text-navy-600">
            {{
              emailLocked
                ? "Email tidak dapat diubah."
                : "Salinan jawaban & E-Tiket dikirim ke alamat ini bila diaktifkan panitia."
            }}
          </p>
          <input
            id="formulir-email"
            type="email"
            autocomplete="email"
            inputmode="email"
            :value="email"
            :readonly="emailLocked"
            :aria-invalid="errors._email ? true : undefined"
            :aria-describedby="
              errors._email ? 'formulir-email-desk formulir-email-err' : 'formulir-email-desk'
            "
            :class="
              cn(
                'mt-3 block min-h-12 w-full rounded-2xl border bg-white px-4 py-3 text-md text-navy-950 transition-[border-color,box-shadow] duration-150 ease-out focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none read-only:bg-navy-50 read-only:text-navy-600',
                errors._email ? 'border-danger-500 bg-danger-50' : 'border-navy-200 hover:border-navy-300',
              )
            "
            @input="onEmailInput"
          >
          <p
            v-if="errors._email"
            id="formulir-email-err"
            role="alert"
            class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
          >
            <UiIcon name="alert" class="mt-px size-4 shrink-0" />
            {{ errors._email }}
          </p>
        </FormulirKartu>

        <!-- BLOK PENDAFTARAN PERWAKILAN & DAFTAR PESERTA (Aktif bila collectiveEnabled = true) -->
        <template v-if="si === 0 && collectiveEnabled">
          <FormulirKartu
            :galat="Boolean(errors._rep_name || errors._rep_phone || errors._rep_org)"
            :data-q="errors._rep_name ? '_rep_name' : errors._rep_phone ? '_rep_phone' : '_rep_org'"
          >
            <div class="flex items-start gap-3 border-b border-navy-100 pb-4">
              <span
                class="grid size-9 shrink-0 place-items-center rounded-2xl bg-gold-200 text-navy-950 ring-1 ring-inset ring-navy-950/15"
              >
                <UiIcon name="users" class="size-4" />
              </span>
              <div>
                <h3 class="text-md font-bold text-navy-950">Data Perwakilan Pendaftar (PJ)</h3>
                <p class="mt-0.5 text-sm leading-relaxed text-navy-600">
                  Isi identitas dan nomor WhatsApp aktif Anda selaku perwakilan agar panitia mudah
                  menghubungi rombongan Anda.
                </p>
              </div>
            </div>

            <div class="mt-4 space-y-4">
              <div data-q="_rep_name">
                <label for="formulir-rep-name" class="block text-sm font-semibold text-navy-950">
                  Nama Lengkap Perwakilan
                  <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
                </label>
                <input
                  id="formulir-rep-name"
                  type="text"
                  :maxlength="COLLECTIVE_NAME_MAX_LENGTH"
                  :value="repName"
                  placeholder="Masukkan nama lengkap perwakilan"
                  :aria-invalid="errors._rep_name ? true : undefined"
                  :class="
                    cn(
                      'mt-1.5 block min-h-12 w-full rounded-2xl border bg-white px-4 py-2.5 text-sm text-navy-950 focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none',
                      errors._rep_name ? 'border-danger-500 bg-danger-50' : 'border-navy-200',
                    )
                  "
                  @input="onRepNameInput"
                >
                <p
                  v-if="errors._rep_name"
                  role="alert"
                  class="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-danger-700"
                >
                  <UiIcon name="alert" class="mt-px size-3.5 shrink-0" />
                  {{ errors._rep_name }}
                </p>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <div data-q="_rep_phone">
                  <label for="formulir-rep-phone" class="block text-sm font-semibold text-navy-950">
                    Nomor WhatsApp Perwakilan
                    <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
                  </label>
                  <input
                    id="formulir-rep-phone"
                    type="tel"
                    inputmode="tel"
                    :maxlength="COLLECTIVE_PHONE_MAX_LENGTH"
                    :value="repPhone"
                    placeholder="Contoh: 081234567890"
                    :aria-invalid="errors._rep_phone ? true : undefined"
                    :class="
                      cn(
                        'mt-1.5 block min-h-12 w-full rounded-2xl border bg-white px-4 py-2.5 text-sm text-navy-950 focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none',
                        errors._rep_phone ? 'border-danger-500 bg-danger-50' : 'border-navy-200',
                      )
                    "
                    @input="onRepPhoneInput"
                  >
                  <p
                    v-if="errors._rep_phone"
                    role="alert"
                    class="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-danger-700"
                  >
                    <UiIcon name="alert" class="mt-px size-3.5 shrink-0" />
                    {{ errors._rep_phone }}
                  </p>
                </div>

                <div data-q="_rep_org">
                  <label for="formulir-rep-org" class="block text-sm font-semibold text-navy-950">
                    Kelas / Sekolah / Instansi (Opsional)
                  </label>
                  <input
                    id="formulir-rep-org"
                    type="text"
                    :maxlength="COLLECTIVE_NOTE_MAX_LENGTH"
                    :value="repOrg"
                    placeholder="Contoh: XI RPL 1 / SMK Plus Pelita Nusantara"
                    class="mt-1.5 block min-h-12 w-full rounded-2xl border border-navy-200 bg-white px-4 py-2.5 text-sm text-navy-950 focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none"
                    @input="onRepOrgInput"
                  >
                </div>
              </div>

              <label
                class="flex cursor-pointer items-start gap-3 rounded-2xl border border-navy-200/80 bg-ivory-50 px-4 py-3"
              >
                <input
                  type="checkbox"
                  :checked="repIncluded"
                  class="mt-0.5 size-5 shrink-0 cursor-pointer accent-navy-950"
                  @change="onRepIncludedChange"
                >
                <span class="text-sm leading-snug text-navy-900">
                  <strong class="font-semibold text-navy-950">
                    Saya (Perwakilan) juga ikut hadir sebagai peserta
                  </strong>
                  <span class="mt-0.5 block text-xs text-navy-600">
                    Hapus centang bila Anda hanya bertugas mendaftarkan teman tanpa ikut menjadi peserta.
                  </span>
                </span>
              </label>
            </div>
          </FormulirKartu>

          <FormulirKartu :galat="Boolean(errors._participants)" data-q="_participants">
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-navy-100 pb-4">
              <div>
                <h3 class="text-md font-bold text-navy-950">
                  Daftar Peserta yang Didaftarkan ({{ participantRows.length }}/{{ maxParticipants }})
                </h3>
                <p class="mt-0.5 text-sm leading-relaxed text-navy-600">
                  {{
                    collectiveTicketMode === "per_participant"
                      ? "Setiap nama peserta di bawah akan mendapatkan E-Tiket & QR Code masing-masing."
                      : "Seluruh nama peserta di bawah akan tercantum resmi pada E-Tiket rombongan Anda."
                  }}
                </p>
              </div>
            </div>

            <div class="mt-4 space-y-3">
              <div
                v-for="(row, idx) in participantRows"
                :key="idx"
                :data-q="`_participant_${idx}`"
                :class="
                  cn(
                    'rounded-2xl border p-3.5 transition-colors',
                    errors[`_participant_${idx}`]
                      ? 'border-danger-500/70 bg-danger-50/40'
                      : 'border-navy-200/80 bg-ivory-50/60',
                  )
                "
              >
                <div class="flex items-center justify-between gap-2 pb-2">
                  <span class="inline-flex items-center gap-2 text-xs font-bold text-navy-900">
                    <span
                      class="grid size-6 place-items-center rounded-full bg-navy-950 font-mono text-[11px] text-white tabular-nums"
                    >
                      {{ idx + 1 }}
                    </span>
                    Peserta {{ idx + 1 }}
                    <span
                      v-if="idx === 0 && repIncluded"
                      class="rounded-full bg-gold-200 px-2 py-0.5 text-[10px] font-extrabold text-navy-950 uppercase"
                    >
                      Perwakilan
                    </span>
                  </span>

                  <button
                    v-if="!(idx === 0 && repIncluded) && participantRows.length > 1"
                    type="button"
                    class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-danger-700 hover:bg-danger-50"
                    @click="hapusBarisPeserta(idx)"
                  >
                    <UiIcon name="trash" class="size-3.5" />
                    Hapus
                  </button>
                </div>

                <div class="grid gap-2.5 sm:grid-cols-12">
                  <div class="sm:col-span-7">
                    <label :for="`peserta-nama-${idx}`" class="sr-only">
                      Nama Lengkap Peserta {{ idx + 1 }}
                    </label>
                    <input
                      :id="`peserta-nama-${idx}`"
                      type="text"
                      :maxlength="COLLECTIVE_NAME_MAX_LENGTH"
                      :value="idx === 0 && repIncluded ? repName : row.name"
                      :readonly="idx === 0 && repIncluded"
                      :placeholder="
                        idx === 0 && repIncluded
                          ? 'Otomatis mengikuti Nama Perwakilan di atas'
                          : `Nama lengkap peserta ${idx + 1}`
                      "
                      :class="
                        cn(
                          'block min-h-11 w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-navy-950 focus:border-navy-950 focus:ring-2 focus:ring-gold-200 focus:outline-none read-only:bg-navy-50 read-only:font-semibold read-only:text-navy-700',
                          errors[`_participant_${idx}`] ? 'border-danger-500' : 'border-navy-200',
                        )
                      "
                      @input="(e) => onParticipantNameInput(idx, e)"
                    >
                  </div>
                  <div class="sm:col-span-5">
                    <label :for="`peserta-ket-${idx}`" class="sr-only">
                      Kelas atau Keterangan Peserta {{ idx + 1 }}
                    </label>
                    <input
                      :id="`peserta-ket-${idx}`"
                      type="text"
                      :maxlength="COLLECTIVE_NOTE_MAX_LENGTH"
                      :value="row.note"
                      placeholder="Kelas / Keterangan (opsional)"
                      class="block min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2 text-sm text-navy-950 focus:border-navy-950 focus:ring-2 focus:ring-gold-200 focus:outline-none"
                      @input="(e) => onParticipantNoteInput(idx, e)"
                    >
                  </div>
                </div>

                <p
                  v-if="errors[`_participant_${idx}`]"
                  role="alert"
                  class="mt-2 flex items-start gap-1.5 text-xs font-medium text-danger-700"
                >
                  <UiIcon name="alert" class="mt-px size-3.5 shrink-0" />
                  {{ errors[`_participant_${idx}`] }}
                </p>
              </div>
            </div>

            <p
              v-if="errors._participants"
              role="alert"
              class="mt-3 flex items-start gap-1.5 text-xs font-medium text-danger-700"
            >
              <UiIcon name="alert" class="mt-px size-4 shrink-0" />
              {{ errors._participants }}
            </p>

            <div v-if="participantRows.length < maxParticipants" class="mt-4">
              <button
                type="button"
                class="pressable inline-flex min-h-11 items-center gap-2 rounded-full border border-navy-950 bg-gold-200 px-4 py-2 text-xs font-extrabold text-navy-950 hover:bg-gold-300"
                @click="tambahBarisPeserta"
              >
                <UiIcon name="plus" class="size-4" />
                Tambah Teman / Peserta
              </button>
            </div>
            <p v-else class="mt-3 text-xs text-navy-500">
              Batas maksimal {{ maxParticipants }} peserta per perwakilan telah tercapai.
            </p>
          </FormulirKartu>
        </template>

        <template v-for="it in s.items" :key="it.id">
          <FormulirBlokTeks v-if="it.kind === 'text'" :item="it" />
          <FormulirKartu v-else :galat="Boolean(errors[it.id])" :data-q="it.id">
            <FormulirInputPertanyaan
              :question="it"
              :model-value="answers[it.id]"
              :error="errors[it.id]"
              :files="files[it.id] ?? []"
              :kept-files="kept[it.id] ?? []"
              :disabled="pending"
              @update:model-value="(v) => setJawaban(it.id, v)"
              @update:files="(f) => setFilesForQuestion(it.id, f)"
              @update:kept-files="(f) => setKeptForQuestion(it.id, f)"
            />
          </FormulirKartu>
        </template>
      </div>

      <FormulirKartu
        v-if="terakhir && consentText"
        :galat="Boolean(errors._consent)"
        data-q="_consent"
      >
        <label class="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            :checked="consent"
            :aria-invalid="errors._consent ? true : undefined"
            class="mt-0.5 size-5 shrink-0 cursor-pointer accent-navy-950"
            @change="onConsentChange"
          >
          <span class="text-sm leading-relaxed text-navy-800">{{ consentText }}</span>
        </label>
        <p
          v-if="errors._consent"
          role="alert"
          class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
        >
          <UiIcon name="alert" class="mt-px size-4 shrink-0" />
          {{ errors._consent }}
        </p>
      </FormulirKartu>

      <div
        v-if="pesan"
        role="alert"
        class="flex items-start gap-3 rounded-2xl border border-danger-600/20 bg-danger-50 px-4 py-3.5 text-sm font-medium text-danger-700"
      >
        <UiIcon name="alert" class="mt-px size-4 shrink-0" />
        <div class="min-w-0">
          <p>{{ pesan.text }}</p>
          <button
            v-if="pesan.reload"
            type="button"
            class="mt-1 underline underline-offset-4 hover:no-underline"
            @click="reloadPage"
          >
            Muat ulang halaman
          </button>
        </div>
      </div>

      <div class="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <UiButton
          v-if="riwayat.length > 1"
          type="button"
          variant="secondary"
          :disabled="pending"
          @click="kembali"
        >
          <UiIcon name="arrow-left" class="size-4" />
          Kembali
        </UiButton>
        <span v-else aria-hidden="true" />

        <UiButton type="submit" size="lg" :disabled="pending" :aria-busy="pending" class="sm:min-w-44">
          {{ terakhir ? (pending ? "Mengirim..." : submitLabel) : "Berikutnya" }}
          <UiIcon v-if="!terakhir" name="arrow-right" class="size-4" />
        </UiButton>
      </div>
    </form>
  </div>
</template>
