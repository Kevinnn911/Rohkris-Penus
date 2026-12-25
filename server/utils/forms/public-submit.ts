// File: server/utils/forms/public-submit.ts

import type { H3Event } from "h3";

import type { EventFormRow, EventRow, TicketWithBenefits } from "#shared/types/db";
import {
  FORM_LIMITS,
  allQuestions,
  type FileUploadQuestion,
  type FormDefinition,
  type StoredAnswers,
} from "#shared/types/forms";
import { formatRentangKegiatan, formatTanggal } from "#shared/utils/date";
import { resolveSubmissionParticipants, validateCollectivePayload } from "#shared/utils/forms/collective";
import {
  isSchoolQuotaEnforced,
  parseSchoolQuotasConfig,
  readSchoolFromAnswers,
  resolveRegistrationType,
  validateSchoolSelection,
  type FormSubmissionMode,
  type SchoolQuotaItem,
} from "#shared/utils/forms/school-quota";
import { isValidEmail, normalizeEmail, validateSubmission } from "#shared/utils/forms/validate-answers";
import { resolveWhatsappInvite, type WhatsappInvite } from "#shared/utils/forms/whatsapp";
import { canEditResponse, getRegistrationState } from "#shared/utils/status";
import {
  cariResponsDariToken,
  getSchoolUsageCounts,
  readAnswers,
  readDefinition,
  summaryFromRow,
} from "~~/server/utils/data/forms";
import { getSiteSettings } from "~~/server/utils/data/public";
import { execute, newId, nowDb, queryOne, transaction } from "~~/server/utils/db";
import { ensureExtendedFormTicketSchema } from "~~/server/utils/db/ensure-collective-schema";
import { isEmailConfigured, sendEmail } from "~~/server/utils/email/mailer";
import { getFormTokenSecret, getSiteUrl, isDatabaseConfigured } from "~~/server/utils/env";
import { enqueueConfirmationEmailJob } from "~~/server/utils/forms/email-queue";
import { buildConfirmationEmail } from "~~/server/utils/forms/email-template";
import { detectFileType, sanitizeOriginalName } from "~~/server/utils/forms/files";
import {
  getFormClientIp,
  getUserAgent,
  isRateLimited,
  recordRateEvent,
} from "~~/server/utils/forms/rate-limit";
import { hapusBerkasFormulir, simpanBerkasFormulir, storageKey } from "~~/server/utils/forms/storage";
import {
  deriveFormSecret,
  hashEditToken,
  newEditToken,
  verifyFormToken,
} from "~~/server/utils/forms/token";
import {
  getTicketsByResponseId,
  issueTicketInTx,
  issueTicketsForSubmissionInTx,
} from "~~/server/utils/tickets/data";
import { buildTicketEmailAssets, type EmailCidAttachment } from "~~/server/utils/tickets/email-assets";
import { generateQrDataUrl } from "~~/server/utils/tickets/qr";
import {
  MAX_ATTENDEE_NAME_LENGTH,
  buildPublicTicketPngUrl,
  buildPublicTicketUrl,
  parseBenefitsConfig,
  resolveAttendeeEmail,
  resolveAttendeeOrg,
  resolveAttendeePhone,
} from "~~/server/utils/tickets/ticket-code";

export type TicketPayloadParticipant = {
  name: string;
  note?: string | null;
  checkinStatus?: "unattended" | "attended";
};

export type TicketPayloadBenefit = {
  key: string;
  name: string;
  totalQty?: number;
  claimedQty?: number;
  status?: "unclaimed" | "claimed";
};

export type TicketPayload = {
  ticketCode: string;
  ticketDesign?: string | null;
  attendeeName: string;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  attendeeOrg?: string | null;
  representativeName?: string | null;
  representativePhone?: string | null;
  participantCount?: number;
  participants?: TicketPayloadParticipant[];
  qrDataUrl: string;
  benefits: TicketPayloadBenefit[];
  eventTitle: string;
  eventSummary?: string | null;
  eventDate?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  eventLocation?: string | null;
  bannerUrl?: string | null;
  ticketImageUrl?: string | null;
  ticketDownloadUrl?: string | null;
};

export type KirimFormulirResult =
  | {
      ok: true;
      message: string;
      editPath: string | null;
      emailQueued: boolean;
      ticket?: TicketPayload | null;
      tickets?: TicketPayload[];
      publicTicketUrl?: string | null;
      whatsappInvite?: WhatsappInvite | null;
    }
  | {
      ok: false;
      message: string;
      errors?: Record<string, string>;
      reload?: boolean;
    };

type Konteks = {
  event: EventRow;
  form: EventFormRow;
  definition: FormDefinition;
};

async function muatKonteks(eventId: string): Promise<Konteks | null> {
  if (!isDatabaseConfigured()) return null;
  const event = await queryOne<EventRow>("SELECT * FROM events WHERE id = ? AND status = 'published'", [eventId]);
  if (!event || event.registration_mode !== "internal") return null;
  const form = await queryOne<EventFormRow>("SELECT * FROM event_forms WHERE event_id = ?", [eventId]);
  if (!form) return null;
  const definition = readDefinition(form.definition);
  if (!definition) return null;
  return { event, form, definition };
}

function pesanStatus(
  event: EventRow,
  form: EventFormRow,
  usedBySchoolId?: ReadonlyMap<string, number>,
): string | null {
  const state = getRegistrationState({ ...event, form: summaryFromRow(form, usedBySchoolId) });
  switch (state) {
    case "daftar_terbuka":
      return null;
    case "kuota_penuh":
      return "Maaf, kuota peserta sudah penuh.";
    case "segera_dibuka":
      return "Pendaftaran belum dibuka.";
    default:
      return "Pendaftaran untuk kegiatan ini sudah ditutup.";
  }
}

type BerkasMasuk = { questionId: string; name: string; bytes: Uint8Array; mime: string };

async function bacaBerkas(
  formData: FormData,
  definition: FormDefinition,
  existingBytes = 0,
): Promise<{ files: BerkasMasuk[]; counts: Record<string, number>; errors: Record<string, string> }> {
  const files: BerkasMasuk[] = [];
  const counts: Record<string, number> = {};
  const errors: Record<string, string> = {};
  let total = Math.max(0, existingBytes);

  const pertanyaanBerkas = allQuestions(definition).filter((q): q is FileUploadQuestion => q.kind === "file_upload");
  for (const q of pertanyaanBerkas) {
    const entri = formData.getAll(`file:${q.id}`).filter((v): v is File => typeof v !== "string" && v.size > 0);
    counts[q.id] = entri.length;
    if (entri.length > q.maxFiles) {
      errors[q.id] = `Maksimal ${q.maxFiles} berkas.`;
      continue;
    }
    for (const file of entri) {
      if (file.size > q.maxSizeMb * 1024 * 1024) {
        errors[q.id] = `Ukuran setiap berkas maksimal ${q.maxSizeMb} MB.`;
        break;
      }
      total += file.size;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const jenis = detectFileType(bytes, file.name);
      if (!jenis || !q.accept.includes(jenis.kind)) {
        errors[q.id] = "Jenis berkas tidak diizinkan untuk pertanyaan ini.";
        break;
      }
      files.push({ questionId: q.id, name: sanitizeOriginalName(file.name), bytes, mime: jenis.mime });
    }
  }
  if (total > FORM_LIMITS.submissionFilesMaxBytes) {
    const id = pertanyaanBerkas.find((q) => (counts[q.id] ?? 0) > 0)?.id ?? "_form";
    errors[id] = `Total ukuran berkas maksimal ${FORM_LIMITS.submissionFilesMaxBytes / (1024 * 1024)} MB per kiriman.`;
  }
  return { files, counts, errors };
}

function parseJsonField(formData: FormData, fieldName: string): unknown {
  const raw = formData.get(fieldName);
  if (typeof raw !== "string" || raw.length > 512 * 1024) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function buildTicketPayloadsFromDb(
  dbTickets: TicketWithBenefits[],
  event: EventRow,
  answers: StoredAnswers,
  definition: FormDefinition,
  email: string | null,
): Promise<TicketPayload[]> {
  const attendeePhone = resolveAttendeePhone(answers, definition);
  const eventDate = formatRentangKegiatan(event.start_at, event.end_at) ?? formatTanggal(event.start_at);

  const payloads: TicketPayload[] = [];
  for (const t of dbTickets) {
    const attendeeOrg = resolveAttendeeOrg(answers, definition, t.attendee_name);
    const qrDataUrl = await generateQrDataUrl(t.ticket_code);
    payloads.push({
      ticketCode: t.ticket_code,
      ticketDesign: event.ticket_design,
      attendeeName: t.attendee_name,
      attendeeEmail: t.attendee_email ?? email,
      attendeePhone: t.representative_phone ?? attendeePhone,
      attendeeOrg,
      representativeName: t.representative_name ?? null,
      representativePhone: t.representative_phone ?? null,
      participantCount: Math.max(1, Number(t.participant_count ?? 1)),
      participants: (t.participants ?? []).map((p) => ({
        name: p.participant_name,
        note: p.participant_note,
        checkinStatus: p.checkin_status,
      })),
      qrDataUrl,
      benefits: t.benefits.map((b) => ({
        key: b.benefit_key,
        name: b.benefit_name,
        totalQty: Math.max(1, Number(b.total_qty ?? 1)),
        claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
        status: b.status,
      })),
      eventTitle: event.title,
      eventSummary: event.summary,
      eventDate,
      startAt: event.start_at,
      endAt: event.end_at,
      eventLocation: event.location,
      bannerUrl: event.cover_image_url,
      ticketImageUrl: buildPublicTicketPngUrl("", t.ticket_code, { design: event.ticket_design }),
      ticketDownloadUrl: buildPublicTicketPngUrl("", t.ticket_code, {
        download: true,
        design: event.ticket_design,
      }),
    });
  }
  return payloads;
}

const EMAIL_SEND_TIMEOUT_MS = 18_000;
const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;

// Mutex serial per formId di memori proses agar lonjakan pendaftar serentak
// tidak menyita seluruh koneksi pool MySQL hanya untuk menunggu SELECT ... FOR UPDATE.
const formWriteLocks = new Map<string, Promise<unknown>>();

async function withFormWriteLock<T>(formId: string, fn: () => Promise<T>): Promise<T> {
  const previous = formWriteLocks.get(formId) ?? Promise.resolve();
  let releaseCurrent: () => void = () => undefined;
  const current = new Promise<void>((resolve) => {
    releaseCurrent = resolve;
  });
  const chained = previous.then(() => current);
  formWriteLocks.set(formId, chained);

  await previous;
  try {
    return await fn();
  } finally {
    releaseCurrent();
    if (formWriteLocks.get(formId) === chained) {
      formWriteLocks.delete(formId);
    }
  }
}

function sanitizeIdempotencyKey(raw: FormDataEntryValue | null): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return IDEMPOTENCY_KEY_RE.test(trimmed) ? trimmed : null;
}

async function buildIdempotentResult(params: {
  existing: {
    id: string;
    answers: string;
    respondent_email: string | null;
    email_status: string;
  };
  event: EventRow;
  form: EventFormRow;
  definition: FormDefinition;
}): Promise<KirimFormulirResult> {
  const { existing, event, form, definition } = params;
  let parsedAnswers: StoredAnswers = {};
  try {
    parsedAnswers = JSON.parse(existing.answers) as StoredAnswers;
  } catch {
    parsedAnswers = {};
  }

  const isTicketEnabled =
    form.ticket_enabled === undefined || form.ticket_enabled === null
      ? true
      : Boolean(form.ticket_enabled);

  let ticketPayloads: TicketPayload[] = [];
  if (isTicketEnabled) {
    try {
      const dbTickets = await getTicketsByResponseId(existing.id);
      ticketPayloads = await buildTicketPayloadsFromDb(
        dbTickets,
        event,
        parsedAnswers,
        definition,
        existing.respondent_email,
      );
    } catch (qrErr) {
      console.error("Gagal menyiapkan payload tiket idempoten:", (qrErr as Error).message);
    }
  }

  const primaryTicket = ticketPayloads[0] ?? null;
  const publicTicketUrl = primaryTicket
    ? buildPublicTicketUrl(getSiteUrl(), primaryTicket.ticketCode, {
        responseId: existing.id,
        includeGroupAll: ticketPayloads.length > 1,
      })
    : null;

  const whatsappInvite = resolveWhatsappInvite({
    enabled: form.whatsapp_enabled,
    url: form.whatsapp_url,
    message: form.whatsapp_message,
  });

  return {
    ok: true,
    message: form.confirmation_message || "Jawaban Anda sudah kami terima. Terima kasih!",
    editPath: null,
    emailQueued: existing.email_status === "pending" || existing.email_status === "sent",
    ticket: primaryTicket,
    tickets: ticketPayloads,
    publicTicketUrl,
    whatsappInvite,
  };
}

async function sendEmailWithTimeout(
  payload: Parameters<typeof sendEmail>[0],
  timeoutMs: number,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race<boolean>([
      sendEmail(payload),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => {
          console.error(`Pengiriman email melewati batas waktu ${timeoutMs}ms.`);
          resolve(false);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function kirimEmailKonfirmasiLangsung(opts: {
  responseId: string;
  formId: string;
  ip: string;
  to: string;
  emailNorm: string;
  event: EventRow;
  form: EventFormRow;
  definition: FormDefinition;
  answers: StoredAnswers;
  files: Map<string, { id: string; name: string }>;
  editPath: string | null;
  edited: boolean;
  tickets: TicketPayload[];
  whatsappInvite?: WhatsappInvite | null;
}): Promise<boolean> {
  let terkirim = false;
  try {
    if (await isRateLimited(opts.formId, "email", opts.ip)) {
      console.warn(`Batas laju email terlampaui untuk form ${opts.formId} dari IP ${opts.ip}.`);
      await execute("UPDATE form_responses SET email_status = 'failed' WHERE id = ?", [
        opts.responseId,
      ]).catch(() => undefined);
      return true;
    }

    const settings = await getSiteSettings();
    const siteUrl = getSiteUrl();
    const eventDate =
      formatRentangKegiatan(opts.event.start_at, opts.event.end_at) ??
      formatTanggal(opts.event.start_at);

    let ticketEmailData = null;
    let attachments: EmailCidAttachment[] = [];

    if (opts.tickets.length > 0) {
      const built = await buildTicketEmailAssets({
        siteUrl,
        responseId: opts.responseId,
        event: opts.event,
        eventDate,
        tickets: opts.tickets.map((t) => ({
          ticketCode: t.ticketCode,
          attendeeName: t.attendeeName,
          attendeeEmail: t.attendeeEmail ?? opts.to,
          attendeePhone: t.attendeePhone,
          attendeeOrg: t.attendeeOrg,
          representativeName: t.representativeName,
          representativePhone: t.representativePhone,
          participantCount: t.participantCount,
          participants: (t.participants ?? []).map((p) => ({
            name: p.name,
            note: p.note,
          })),
          benefits: t.benefits.map((b) => ({
            key: b.key,
            name: b.name,
            totalQty: b.totalQty,
          })),
          checkinStatus: "unattended",
        })),
      });
      ticketEmailData = built.ticketEmailData;
      attachments = built.attachments;
    }

    const isi = buildConfirmationEmail({
      siteName: settings.site_name ?? "Rohkris SMK Plus Pelita Nusantara",
      eventTitle: opts.event.title,
      eventDate,
      startAt: opts.event.start_at,
      endAt: opts.event.end_at,
      eventLocation: opts.event.location,
      definition: opts.definition,
      answers: opts.answers,
      files: opts.files,
      editUrl: opts.editPath ? `${siteUrl}${opts.editPath}` : null,
      confirmationMessage: opts.form.confirmation_message,
      edited: opts.edited,
      ticket: ticketEmailData,
      whatsappInvite: opts.whatsappInvite,
    });

    terkirim = await sendEmailWithTimeout(
      {
        to: opts.to,
        ...isi,
        replyTo: settings.contact_email ?? null,
        attachments: attachments.length > 0 ? attachments : undefined,
      },
      EMAIL_SEND_TIMEOUT_MS,
    );

    if (terkirim) {
      await recordRateEvent(opts.formId, "email", opts.ip, opts.emailNorm).catch(() => undefined);
    }
  } catch (error) {
    console.error("Email konfirmasi gagal:", (error as Error).message);
  }

  try {
    await execute(
      "UPDATE form_responses SET email_status = ?, email_sent_at = ? WHERE id = ?",
      [terkirim ? "sent" : "failed", terkirim ? nowDb() : null, opts.responseId],
    );
  } catch (error) {
    console.error("Gagal mencatat status email:", (error as Error).message);
  }

  return terkirim;
}

export async function submitPublicForm(
  eventObj: H3Event,
  eventId: string,
  formData: FormData,
): Promise<KirimFormulirResult> {
  if (String(formData.get("website") ?? "") !== "") {
    return { ok: false, message: "Kiriman ditolak." };
  }

  if (!isDatabaseConfigured()) {
    return { ok: false, message: "Formulir tidak ditemukan." };
  }

  await ensureExtendedFormTicketSchema();

  const ctx = await muatKonteks(eventId);
  if (!ctx) return { ok: false, message: "Formulir tidak ditemukan." };
  const { event, form, definition } = ctx;

  const secret = getFormTokenSecret();
  if (!secret) {
    console.error("FORM_TOKEN_SECRET / ADMIN_SECRET_KEY belum diisi - formulir internal tidak bisa menerima kiriman.");
    return { ok: false, message: "Formulir sedang tidak dapat menerima kiriman. Hubungi pengurus." };
  }

  const token = verifyFormToken(deriveFormSecret(secret), String(formData.get("token") ?? ""), form.id, Date.now());
  if (!token.ok) {
    if (token.reason === "too_fast") {
      return { ok: false, message: "Kiriman terlalu cepat. Tunggu sebentar lalu coba lagi." };
    }
    return { ok: false, reload: true, message: "Sesi formulir kedaluwarsa. Muat ulang halaman lalu kirim kembali." };
  }
  if (token.version !== form.version) {
    return {
      ok: false,
      reload: true,
      message: "Formulir baru saja diperbarui panitia. Muat ulang halaman lalu periksa jawaban Anda.",
    };
  }

  const ip = getFormClientIp(eventObj);
  const idempotencyKey = sanitizeIdempotencyKey(formData.get("idempotencyKey"));

  if (idempotencyKey) {
    const existingByIdem = await queryOne<{
      id: string;
      answers: string;
      respondent_email: string | null;
      email_status: string;
    }>(
      "SELECT id, answers, respondent_email, email_status FROM form_responses WHERE form_id = ? AND idempotency_key = ? LIMIT 1",
      [form.id, idempotencyKey],
    );
    if (existingByIdem) {
      return buildIdempotentResult({ existing: existingByIdem, event, form, definition });
    }
  }

  if (await isRateLimited(form.id, "submit", ip)) {
    return { ok: false, message: "Terlalu banyak kiriman dari jaringan ini. Coba lagi beberapa menit lagi." };
  }

  const registrationType = resolveRegistrationType(form.registration_type, form.collective_enabled);
  const schoolQuotaEnabled = Boolean(form.school_quota_enabled);
  const configuredSchools = schoolQuotaEnabled
    ? parseSchoolQuotasConfig(form.school_quotas_config)
    : [];
  const schoolQuotaEnforced = isSchoolQuotaEnforced(registrationType, schoolQuotaEnabled);
  const initialSchoolUsage =
    schoolQuotaEnforced && configuredSchools.length > 0
      ? await getSchoolUsageCounts(form.id)
      : new Map<string, number>();

  const tertutup = pesanStatus(event, form, initialSchoolUsage);
  if (tertutup) return { ok: false, message: tertutup };

  const errors: Record<string, string> = {};
  let email: string | null = null;
  if (form.collect_email) {
    const raw = String(formData.get("email") ?? "").trim();
    if (!raw) errors._email = "Alamat email wajib diisi.";
    else if (!isValidEmail(raw)) errors._email = "Masukkan alamat email yang valid.";
    else email = raw;
  }
  if (form.consent_text && formData.get("consent") !== "on") {
    errors._consent = "Centang persetujuan untuk melanjutkan.";
  }

  let submissionMode: FormSubmissionMode =
    registrationType === "collective" ? "collective" : "individual";
  if (registrationType === "both") {
    const rawMode = String(formData.get("submissionMode") ?? "").trim();
    if (rawMode === "collective" || rawMode === "individual") {
      submissionMode = rawMode;
    } else {
      errors._mode = "Pilih jenis pendaftaran (Perorangan atau Perwakilan / PJ).";
    }
  }

  let selectedSchool: SchoolQuotaItem | null = null;
  if (schoolQuotaEnabled && configuredSchools.length > 0) {
    const schoolCheck = validateSchoolSelection(formData.get("schoolId"), configuredSchools);
    if (!schoolCheck.ok) {
      errors._school = schoolCheck.message;
    } else {
      selectedSchool = schoolCheck.school;
    }
  }

  const isCollectiveSubmission = submissionMode === "collective";
  const rawCollective = isCollectiveSubmission ? parseJsonField(formData, "collective") : null;
  const collectiveCheck = isCollectiveSubmission
    ? validateCollectivePayload(rawCollective, form.collective_max_participants ?? 20)
    : null;
  if (collectiveCheck && !collectiveCheck.ok) {
    Object.assign(errors, collectiveCheck.errors);
  }

  const berkas = await bacaBerkas(formData, definition);
  Object.assign(errors, berkas.errors);

  const hasil = validateSubmission(definition, parseJsonField(formData, "answers"), berkas.counts);
  if (!hasil.ok) Object.assign(errors, hasil.errors);
  if (Object.keys(errors).length > 0 || !hasil.ok) {
    return { ok: false, message: "Periksa kembali isian yang ditandai.", errors };
  }

  const dipakai = new Set(hasil.fileQuestionIds);
  const berkasDisimpan = berkas.files.filter((f) => dipakai.has(f.questionId));

  const responseId = newId();
  const answers: StoredAnswers = { ...hasil.answers };
  if (selectedSchool) {
    answers._school = { id: selectedSchool.id, name: selectedSchool.name };
  }
  if (collectiveCheck && collectiveCheck.ok) {
    answers._collective = collectiveCheck.data;
  }

  const editToken = form.allow_edit ? newEditToken() : null;
  const recipientEmail = email ?? resolveAttendeeEmail(answers, definition);
  const emailNorm = recipientEmail ? normalizeEmail(recipientEmail) : null;

  const isTicketEnabled =
    form.ticket_enabled === undefined || form.ticket_enabled === null
      ? true
      : Boolean(form.ticket_enabled);
  const kirimEmail = Boolean(
    Boolean(form.send_confirmation) && recipientEmail && (await isEmailConfigured()),
  );
  const benefits = parseBenefitsConfig(form.ticket_benefits_config);

  const resolvedParticipants = resolveSubmissionParticipants({
    answers,
    definition,
    ticketNameQuestionId: form.ticket_name_question_id,
    collectiveEnabled: isCollectiveSubmission,
    collectiveRepPhoneQuestionId: form.collective_rep_phone_question_id,
    collectiveParticipantsQuestionId: form.collective_participants_question_id,
  });
  const headcount = Math.max(1, resolvedParticipants.participantCount);
  const userAgent = getUserAgent(eventObj);

  // Pra-cek cepat sebelum menulis berkas unggahan ke disk agar tidak boros I/O
  // ketika kuota sudah habis atau email jelas sudah terdaftar.
  if (form.quota !== null && form.response_count + headcount > form.quota) {
    const sisa = Math.max(0, form.quota - form.response_count);
    return {
      ok: false,
      message:
        sisa <= 0
          ? "Maaf, kuota peserta sudah penuh."
          : `Maaf, sisa kuota tinggal ${sisa} peserta, sedangkan Anda mendaftarkan ${headcount} peserta.`,
    };
  }
  if (schoolQuotaEnforced && selectedSchool && selectedSchool.quota !== null) {
    const usedSchool = initialSchoolUsage.get(selectedSchool.id) ?? 0;
    if (usedSchool + headcount > selectedSchool.quota) {
      const sisaSekolah = Math.max(0, selectedSchool.quota - usedSchool);
      const msg =
        sisaSekolah <= 0
          ? `Maaf, kuota untuk ${selectedSchool.name} sudah penuh.`
          : `Maaf, sisa kuota ${selectedSchool.name} tinggal ${sisaSekolah} kursi, sedangkan Anda mendaftarkan ${headcount} peserta.`;
      return {
        ok: false,
        reload: true,
        message: msg,
        errors: { _school: msg },
      };
    }
  }
  if (form.limit_one_per_email && emailNorm) {
    const dupPre = await queryOne<{ id: string }>(
      "SELECT id FROM form_responses WHERE form_id = ? AND email_norm = ? LIMIT 1",
      [form.id, emailNorm],
    );
    if (dupPre) {
      return {
        ok: false,
        message: "Email ini sudah mengirim jawaban untuk formulir ini.",
        errors: { _email: "Email ini sudah terdaftar." },
      };
    }
  }

  const fileRows = berkasDisimpan.map((f) => ({ ...f, id: newId() }));
  for (const f of fileRows) {
    const list = (answers[f.questionId] as string[] | undefined) ?? [];
    answers[f.questionId] = [...list, f.id];
  }

  const kunci = fileRows.map((f) => storageKey(form.id, responseId, f.id));
  try {
    for (const [i, f] of fileRows.entries()) await simpanBerkasFormulir(kunci[i]!, f.bytes);
  } catch (error) {
    console.error("Gagal menyimpan berkas formulir:", (error as Error).message);
    await hapusBerkasFormulir(kunci);
    return { ok: false, message: "Berkas gagal disimpan. Coba lagi beberapa saat lagi." };
  }

  type SubmitTxResult =
    | { ok: true }
    | {
        ok: true;
        idempotentReplay: {
          id: string;
          answers: string;
          respondent_email: string | null;
          email_status: string;
        };
      }
    | { ok: false; message: string; errors?: Record<string, string>; reload?: boolean };

  let hasilTx: SubmitTxResult;

  try {
    hasilTx = await withFormWriteLock(form.id, () =>
      transaction<SubmitTxResult>(async (tx): Promise<SubmitTxResult> => {
        if (idempotencyKey) {
          const [existingIdem] = await tx.query<{
            id: string;
            answers: string;
            respondent_email: string | null;
            email_status: string;
          }>(
            "SELECT id, answers, respondent_email, email_status FROM form_responses WHERE form_id = ? AND idempotency_key = ? LIMIT 1",
            [form.id, idempotencyKey],
          );
          if (existingIdem) {
            return { ok: true, idempotentReplay: existingIdem } as const;
          }
        }

        const [kunciForm] = await tx.query<EventFormRow>(
          "SELECT * FROM event_forms WHERE id = ? FOR UPDATE",
          [form.id],
        );
        if (!kunciForm) return { ok: false, message: "Formulir tidak ditemukan." } as const;
        if (kunciForm.version !== form.version) {
          return {
            ok: false,
            reload: true,
            message: "Formulir baru saja diperbarui panitia. Muat ulang halaman.",
          } as const;
        }

        const txRegType = resolveRegistrationType(
          kunciForm.registration_type,
          kunciForm.collective_enabled,
        );
        const txSchoolEnabled = Boolean(kunciForm.school_quota_enabled);
        const txSchoolEnforced = isSchoolQuotaEnforced(txRegType, txSchoolEnabled);
        const txSchools = txSchoolEnabled
          ? parseSchoolQuotasConfig(kunciForm.school_quotas_config)
          : [];
        const txSchoolUsage =
          txSchoolEnforced && txSchools.length > 0
            ? await getSchoolUsageCounts(form.id, tx)
            : new Map<string, number>();

        const ditutup = pesanStatus(event, kunciForm, txSchoolUsage);
        if (ditutup) return { ok: false, message: ditutup } as const;

        if (kunciForm.quota !== null && kunciForm.response_count + headcount > kunciForm.quota) {
          const sisa = Math.max(0, kunciForm.quota - kunciForm.response_count);
          return {
            ok: false,
            message:
              sisa <= 0
                ? "Maaf, kuota peserta sudah penuh."
                : `Maaf, sisa kuota tinggal ${sisa} peserta, sedangkan Anda mendaftarkan ${headcount} peserta.`,
          } as const;
        }

        if (txSchoolEnabled && txSchools.length > 0) {
          const matchedTxSchool = selectedSchool
            ? txSchools.find((s) => s.id === selectedSchool.id)
            : null;
          if (!matchedTxSchool) {
            return {
              ok: false,
              reload: true,
              message: "Daftar sekolah baru saja diperbarui panitia. Muat ulang halaman.",
              errors: { _school: "Pilihan sekolah tidak lagi tersedia." },
            } as const;
          }
          if (txSchoolEnforced && matchedTxSchool.quota !== null) {
            const usedSchool = txSchoolUsage.get(matchedTxSchool.id) ?? 0;
            if (usedSchool + headcount > matchedTxSchool.quota) {
              const sisaSekolah = Math.max(0, matchedTxSchool.quota - usedSchool);
              const msg =
                sisaSekolah <= 0
                  ? `Maaf, kuota untuk ${matchedTxSchool.name} sudah penuh.`
                  : `Maaf, sisa kuota ${matchedTxSchool.name} tinggal ${sisaSekolah} kursi, sedangkan Anda mendaftarkan ${headcount} peserta.`;
              return {
                ok: false,
                reload: true,
                message: msg,
                errors: { _school: msg },
              } as const;
            }
          }
        }

        if (kunciForm.limit_one_per_email && emailNorm) {
          const ada = await tx.query<{ id: string }>(
            "SELECT id FROM form_responses WHERE form_id = ? AND email_norm = ? LIMIT 1 FOR UPDATE",
            [form.id, emailNorm],
          );
          if (ada.length > 0) {
            return {
              ok: false,
              message: "Email ini sudah mengirim jawaban untuk formulir ini.",
              errors: { _email: "Email ini sudah terdaftar." },
            } as const;
          }
        }

        await tx.execute(
          `INSERT INTO form_responses
             (id, form_id, form_version, school_id, participant_count, respondent_email, email_norm, dedupe_key, idempotency_key, answers, edit_token_hash,
              email_status, ip, user_agent)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            responseId,
            form.id,
            kunciForm.version,
            selectedSchool?.id ?? null,
            headcount,
            recipientEmail,
            emailNorm,
            kunciForm.limit_one_per_email ? emailNorm : null,
            idempotencyKey,
            JSON.stringify(answers),
            editToken ? hashEditToken(editToken) : null,
            kirimEmail ? "pending" : "none",
            ip,
            userAgent,
          ],
        );

        for (const [i, f] of fileRows.entries()) {
          await tx.execute(
            `INSERT INTO form_response_files (id, response_id, question_id, storage_key, original_name, mime, size_bytes)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [f.id, responseId, f.questionId, kunci[i], f.name, f.mime, f.bytes.byteLength],
          );
        }

        if (isTicketEnabled) {
          await issueTicketsForSubmissionInTx(tx, {
            responseId,
            eventId: event.id,
            eventSlug: event.slug,
            attendeeEmail: recipientEmail,
            isCollective: resolvedParticipants.isCollective,
            collectiveTicketMode: kunciForm.collective_ticket_mode ?? "group_single",
            representativeName: resolvedParticipants.representativeName,
            representativePhone: resolvedParticipants.representativePhone,
            participants: resolvedParticipants.participants,
            benefits,
          });
        }

        await tx.execute("UPDATE event_forms SET response_count = response_count + ? WHERE id = ?", [
          headcount,
          form.id,
        ]);

        return { ok: true } as const;
      }),
    );
  } catch (error) {
    await hapusBerkasFormulir(kunci);
    const e = error as { code?: string; message?: string };
    if (e.code === "ER_DUP_ENTRY" && idempotencyKey && e.message?.includes("form_responses_idempotency_uq")) {
      const existingDup = await queryOne<{
        id: string;
        answers: string;
        respondent_email: string | null;
        email_status: string;
      }>(
        "SELECT id, answers, respondent_email, email_status FROM form_responses WHERE form_id = ? AND idempotency_key = ? LIMIT 1",
        [form.id, idempotencyKey],
      );
      if (existingDup) {
        return buildIdempotentResult({ existing: existingDup, event, form, definition });
      }
    }
    if (e.code === "ER_DUP_ENTRY" && (!e.message || e.message.includes("form_responses_dedupe_uq"))) {
      return {
        ok: false,
        message: "Email ini sudah mengirim jawaban untuk formulir ini.",
        errors: { _email: "Email ini sudah terdaftar." },
      };
    }
    console.error("Gagal menyimpan respons formulir:", e.code ?? "", e.message ?? "");
    return { ok: false, message: "Jawaban gagal disimpan. Coba lagi beberapa saat lagi." };
  }

  if (!hasilTx.ok) {
    await hapusBerkasFormulir(kunci);
    return { ok: false, message: hasilTx.message, errors: hasilTx.errors, reload: hasilTx.reload };
  }

  if ("idempotentReplay" in hasilTx && hasilTx.idempotentReplay) {
    await hapusBerkasFormulir(kunci);
    return buildIdempotentResult({ existing: hasilTx.idempotentReplay, event, form, definition });
  }

  await recordRateEvent(form.id, "submit", ip).catch(() => undefined);

  let ticketPayloads: TicketPayload[] = [];
  if (isTicketEnabled) {
    try {
      const dbTickets = await getTicketsByResponseId(responseId);
      ticketPayloads = await buildTicketPayloadsFromDb(
        dbTickets,
        event,
        answers,
        definition,
        recipientEmail,
      );
    } catch (qrErr) {
      console.error("Gagal menyiapkan payload tiket:", (qrErr as Error).message);
    }
  }

  const primaryTicket = ticketPayloads[0] ?? null;
  const publicTicketUrl = primaryTicket
    ? buildPublicTicketUrl(getSiteUrl(), primaryTicket.ticketCode, {
        responseId,
        includeGroupAll: ticketPayloads.length > 1,
      })
    : null;

  const whatsappInvite = resolveWhatsappInvite({
    enabled: form.whatsapp_enabled,
    url: form.whatsapp_url,
    message: form.whatsapp_message,
  });

  const editPath = editToken ? `/kegiatan/${event.slug}/daftar/ubah/${editToken}` : null;
  let emailDiantrekan = false;
  if (kirimEmail && recipientEmail && emailNorm) {
    const fileMap = new Map(fileRows.map((f) => [f.id, { id: f.id, name: f.name }]));
    emailDiantrekan = enqueueConfirmationEmailJob(responseId, () =>
      kirimEmailKonfirmasiLangsung({
        responseId,
        formId: form.id,
        ip,
        to: recipientEmail,
        emailNorm,
        event,
        form,
        definition,
        answers,
        files: fileMap,
        editPath,
        edited: false,
        tickets: ticketPayloads,
        whatsappInvite,
      }),
    );
  }

  return {
    ok: true,
    message: form.confirmation_message || "Jawaban Anda sudah kami terima. Terima kasih!",
    editPath,
    emailQueued: emailDiantrekan,
    ticket: primaryTicket,
    tickets: ticketPayloads,
    publicTicketUrl,
    whatsappInvite,
  };
}

export async function updatePublicFormResponse(
  eventObj: H3Event,
  token: string,
  formData: FormData,
): Promise<KirimFormulirResult> {
  if (String(formData.get("website") ?? "") !== "") return { ok: false, message: "Kiriman ditolak." };
  if (!isDatabaseConfigured()) {
    return { ok: false, message: "Tautan ubah jawaban tidak valid atau responsnya sudah dihapus." };
  }

  await ensureExtendedFormTicketSchema();

  const ditemukan = await cariResponsDariToken(token);
  if (!ditemukan) return { ok: false, message: "Tautan ubah jawaban tidak valid atau responsnya sudah dihapus." };
  const { response } = ditemukan;

  const form = await queryOne<EventFormRow>("SELECT * FROM event_forms WHERE id = ?", [response.form_id]);
  const event = form
    ? await queryOne<EventRow>("SELECT * FROM events WHERE id = ? AND status = 'published'", [form.event_id])
    : null;
  const definition = form ? readDefinition(form.definition) : null;
  if (!form || !event || event.registration_mode !== "internal" || !definition || !form.allow_edit) {
    return { ok: false, message: "Jawaban untuk formulir ini tidak dapat diubah." };
  }
  if (!canEditResponse({ ...event, form: summaryFromRow(form) })) {
    return { ok: false, message: "Masa pendaftaran sudah berakhir; jawaban tidak dapat diubah lagi." };
  }

  const secret = getFormTokenSecret();
  const cek = secret
    ? verifyFormToken(deriveFormSecret(secret), String(formData.get("token") ?? ""), form.id, Date.now())
    : ({ ok: false, reason: "invalid" } as const);
  if (!cek.ok && cek.reason !== "too_fast") {
    return { ok: false, reload: true, message: "Sesi formulir kedaluwarsa. Muat ulang halaman lalu kirim kembali." };
  }
  if (cek.ok && cek.version !== form.version) {
    return { ok: false, reload: true, message: "Formulir baru saja diperbarui panitia. Muat ulang halaman." };
  }

  const ip = getFormClientIp(eventObj);
  if (await isRateLimited(form.id, "edit", ip)) {
    return { ok: false, message: "Terlalu banyak perubahan dari jaringan ini. Coba lagi beberapa menit lagi." };
  }

  const errors: Record<string, string> = {};
  if (form.consent_text && formData.get("consent") !== "on") errors._consent = "Centang persetujuan untuk melanjutkan.";

  const registrationTypeEdit = resolveRegistrationType(
    form.registration_type,
    form.collective_enabled,
  );
  const existingAnswersEdit = readAnswers(response.answers);
  const existingSchoolEdit = readSchoolFromAnswers(existingAnswersEdit);
  const existingSchoolIdEdit = response.school_id ?? existingSchoolEdit?.id ?? null;
  const isCollectiveEdit =
    registrationTypeEdit === "collective" ||
    (registrationTypeEdit === "both" && Boolean(existingAnswersEdit._collective));

  const schoolQuotaEnabledEdit = Boolean(form.school_quota_enabled);
  const configuredSchoolsEdit = schoolQuotaEnabledEdit
    ? parseSchoolQuotasConfig(form.school_quotas_config)
    : [];
  let selectedSchoolEdit: { id: string; name: string; quota: number | null } | null = null;
  if (schoolQuotaEnabledEdit && configuredSchoolsEdit.length > 0) {
    const rawSchoolId = String(formData.get("schoolId") ?? "").trim();
    const checkEdit = validateSchoolSelection(rawSchoolId, configuredSchoolsEdit);
    if (checkEdit.ok) {
      selectedSchoolEdit = checkEdit.school;
    } else if (existingSchoolEdit && rawSchoolId === existingSchoolIdEdit) {
      selectedSchoolEdit = { id: existingSchoolEdit.id, name: existingSchoolEdit.name, quota: null };
    } else {
      errors._school = checkEdit.message;
    }
  } else if (existingSchoolEdit) {
    selectedSchoolEdit = { id: existingSchoolEdit.id, name: existingSchoolEdit.name, quota: null };
  }

  const rawCollective = isCollectiveEdit ? parseJsonField(formData, "collective") : null;
  const collectiveCheck = isCollectiveEdit
    ? validateCollectivePayload(rawCollective, form.collective_max_participants ?? 20)
    : null;
  if (collectiveCheck && !collectiveCheck.ok) {
    Object.assign(errors, collectiveCheck.errors);
  }

  const lama = new Map(ditemukan.files.map((f) => [f.id, f]));
  const dipertahankan = new Map<string, string[]>();
  let retainedBytes = 0;
  for (const q of allQuestions(definition)) {
    if (q.kind !== "file_upload") continue;
    const ids = formData
      .getAll(`keep:${q.id}`)
      .filter((v): v is string => typeof v === "string" && lama.get(v)?.question_id === q.id);
    const uniqueIds = [...new Set(ids)];
    dipertahankan.set(q.id, uniqueIds);
    for (const id of uniqueIds) {
      retainedBytes += lama.get(id)?.size_bytes ?? 0;
    }
  }

  const berkas = await bacaBerkas(formData, definition, retainedBytes);
  Object.assign(errors, berkas.errors);
  const counts: Record<string, number> = {};
  for (const q of allQuestions(definition)) {
    if (q.kind === "file_upload") counts[q.id] = (berkas.counts[q.id] ?? 0) + (dipertahankan.get(q.id)?.length ?? 0);
  }

  const hasil = validateSubmission(definition, parseJsonField(formData, "answers"), counts);
  if (!hasil.ok) Object.assign(errors, hasil.errors);
  if (Object.keys(errors).length > 0 || !hasil.ok) {
    return { ok: false, message: "Periksa kembali isian yang ditandai.", errors };
  }

  const dipakai = new Set(hasil.fileQuestionIds);
  const answers: StoredAnswers = { ...hasil.answers };
  if (selectedSchoolEdit) {
    answers._school = { id: selectedSchoolEdit.id, name: selectedSchoolEdit.name };
  }
  if (collectiveCheck && collectiveCheck.ok) {
    answers._collective = collectiveCheck.data;
  }

  const tetap = new Set<string>();
  for (const [qid, ids] of dipertahankan) {
    if (!dipakai.has(qid) || ids.length === 0) continue;
    answers[qid] = [...ids];
    ids.forEach((id) => tetap.add(id));
  }

  const baru = berkas.files.filter((f) => dipakai.has(f.questionId)).map((f) => ({ ...f, id: newId() }));
  for (const f of baru) answers[f.questionId] = [...((answers[f.questionId] as string[] | undefined) ?? []), f.id];

  const kunciBaru = baru.map((f) => storageKey(form.id, response.id, f.id));
  try {
    for (const [i, f] of baru.entries()) await simpanBerkasFormulir(kunciBaru[i]!, f.bytes);
  } catch (error) {
    console.error("Gagal menyimpan berkas formulir:", (error as Error).message);
    await hapusBerkasFormulir(kunciBaru);
    return { ok: false, message: "Berkas gagal disimpan. Coba lagi beberapa saat lagi." };
  }

  const dibuang = ditemukan.files.filter((f) => !tetap.has(f.id));
  const isTicketEnabledEdit =
    form.ticket_enabled === undefined || form.ticket_enabled === null
      ? true
      : Boolean(form.ticket_enabled);
  const recipientEmailEdit =
    response.respondent_email ?? resolveAttendeeEmail(answers, definition);
  const recipientEmailNormEdit = recipientEmailEdit
    ? normalizeEmail(recipientEmailEdit)
    : response.email_norm;
  const kirimEmail = Boolean(
    Boolean(form.send_confirmation) && recipientEmailEdit && (await isEmailConfigured()),
  );

  const resolvedParticipants = resolveSubmissionParticipants({
    answers,
    definition,
    ticketNameQuestionId: form.ticket_name_question_id,
    collectiveEnabled: isCollectiveEdit,
    collectiveRepPhoneQuestionId: form.collective_rep_phone_question_id,
    collectiveParticipantsQuestionId: form.collective_participants_question_id,
  });
  const headcount = Math.max(1, resolvedParticipants.participantCount);
  const benefits = parseBenefitsConfig(form.ticket_benefits_config);

  let editTxError: string | null = null;

  try {
    await withFormWriteLock(form.id, () =>
      transaction(async (tx) => {
        const [kunciForm] = await tx.query<EventFormRow>(
          "SELECT * FROM event_forms WHERE id = ? FOR UPDATE",
          [form.id],
        );
        const [kunciResp] = await tx.query<{
          id: string;
          participant_count?: number;
          school_id?: string | null;
        }>(
          "SELECT id, participant_count, school_id FROM form_responses WHERE id = ? FOR UPDATE",
          [response.id],
        );
        if (!kunciForm || !kunciResp) throw new Error("RESPONS_HILANG");

        if (!kunciForm.allow_edit || !canEditResponse({ ...event, form: summaryFromRow(kunciForm) })) {
          editTxError = "Jawaban untuk formulir ini tidak dapat diubah lagi.";
          throw new Error("EDIT_DITUTUP");
        }
        if (kunciForm.version !== form.version) {
          editTxError = "Formulir baru saja diperbarui panitia. Muat ulang halaman.";
          throw new Error("EDIT_DITUTUP");
        }

        const oldCount = Math.max(1, Number(kunciResp.participant_count ?? 1));
        const oldSchoolId = kunciResp.school_id ?? null;
        const delta = headcount - oldCount;
        if (delta > 0 && kunciForm.quota !== null && kunciForm.response_count + delta > kunciForm.quota) {
          const sisa = Math.max(0, kunciForm.quota - kunciForm.response_count);
          editTxError =
            sisa <= 0
              ? "Maaf, kuota peserta sudah penuh sehingga tidak dapat menambah peserta baru."
              : `Maaf, sisa kuota hanya tinggal ${sisa} peserta tambahan.`;
          throw new Error("KUOTA_TIDAK_CUKUP");
        }

        const txEditRegType = resolveRegistrationType(
          kunciForm.registration_type,
          kunciForm.collective_enabled,
        );
        const txEditSchoolEnforced = isSchoolQuotaEnforced(
          txEditRegType,
          kunciForm.school_quota_enabled,
        );
        if (txEditSchoolEnforced && selectedSchoolEdit) {
          const txEditSchools = parseSchoolQuotasConfig(kunciForm.school_quotas_config);
          const matchedTarget = txEditSchools.find((s) => s.id === selectedSchoolEdit.id);
          if (matchedTarget && matchedTarget.quota !== null) {
            const txUsage = await getSchoolUsageCounts(form.id, tx);
            const currentUsed = txUsage.get(matchedTarget.id) ?? 0;
            const effectiveUsed =
              oldSchoolId === matchedTarget.id ? Math.max(0, currentUsed - oldCount) : currentUsed;
            if (effectiveUsed + headcount > matchedTarget.quota) {
              const sisaSekolah = Math.max(0, matchedTarget.quota - effectiveUsed);
              editTxError =
                sisaSekolah <= 0
                  ? `Maaf, kuota untuk ${matchedTarget.name} sudah penuh.`
                  : `Maaf, sisa kuota ${matchedTarget.name} tinggal ${sisaSekolah} kursi, sedangkan Anda mendaftarkan ${headcount} peserta.`;
              throw new Error("KUOTA_TIDAK_CUKUP");
            }
          }
        }

        await tx.execute(
          `UPDATE form_responses
              SET answers = ?, school_id = ?, participant_count = ?, respondent_email = ?, email_norm = ?,
                  form_version = ?, edited_at = ?, edit_count = edit_count + 1,
                  email_status = ?
            WHERE id = ?`,
          [
            JSON.stringify(answers),
            selectedSchoolEdit?.id ?? null,
            headcount,
            recipientEmailEdit,
            recipientEmailNormEdit,
            kunciForm.version,
            nowDb(),
            kirimEmail ? "pending" : response.email_status,
            response.id,
          ],
        );

        await tx.execute(
          `UPDATE event_forms
              SET response_count = (SELECT COALESCE(SUM(participant_count), 0) FROM form_responses WHERE form_id = ?)
            WHERE id = ?`,
          [form.id, form.id],
        );

        if (dibuang.length > 0) {
          await tx.execute(
            `DELETE FROM form_response_files WHERE response_id = ? AND id IN (${dibuang.map(() => "?").join(", ")})`,
            [response.id, ...dibuang.map((f) => f.id)],
          );
        }
        for (const [i, f] of baru.entries()) {
          await tx.execute(
            `INSERT INTO form_response_files (id, response_id, question_id, storage_key, original_name, mime, size_bytes)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [f.id, response.id, f.questionId, kunciBaru[i], f.name, f.mime, f.bytes.byteLength],
          );
        }

        if (isTicketEnabledEdit) {
          const existingTickets = await tx.query<{
            id: string;
            attendee_name: string;
            checkin_status: "unattended" | "attended";
          }>(
            "SELECT id, attendee_name, checkin_status FROM event_tickets WHERE response_id = ? ORDER BY created_at ASC FOR UPDATE",
            [response.id],
          );

          if (existingTickets.length === 0) {
            await issueTicketsForSubmissionInTx(tx, {
              responseId: response.id,
              eventId: event.id,
              eventSlug: event.slug,
              attendeeEmail: recipientEmailEdit,
              isCollective: resolvedParticipants.isCollective,
              collectiveTicketMode: kunciForm.collective_ticket_mode ?? "group_single",
              representativeName: resolvedParticipants.representativeName,
              representativePhone: resolvedParticipants.representativePhone,
              participants: resolvedParticipants.participants,
              benefits,
            });
          } else if (!resolvedParticipants.isCollective) {
            const singleName = (resolvedParticipants.participants[0]?.name ?? "Peserta Rohkris").slice(
              0,
              MAX_ATTENDEE_NAME_LENGTH,
            );
            await tx.execute(
              `UPDATE event_tickets
                  SET attendee_name = ?, attendee_email = ?, representative_name = NULL, representative_phone = ?, participant_count = 1
                WHERE id = ?`,
              [
                singleName,
                recipientEmailEdit,
                resolvedParticipants.representativePhone,
                existingTickets[0]!.id,
              ],
            );
          } else if ((kunciForm.collective_ticket_mode ?? "group_single") === "group_single") {
            const primaryId = existingTickets[0]!.id;
            const repName = (
              resolvedParticipants.representativeName ??
              resolvedParticipants.participants[0]?.name ??
              "Perwakilan Rohkris"
            ).slice(0, MAX_ATTENDEE_NAME_LENGTH);

            const oldMembers = await tx.query<{
              id: string;
              participant_name: string;
              checkin_status: "unattended" | "attended";
              checkin_at: string | null;
              checked_in_by: string | null;
            }>(
              "SELECT id, participant_name, checkin_status, checkin_at, checked_in_by FROM ticket_participants WHERE ticket_id = ? ORDER BY sort_order ASC FOR UPDATE",
              [primaryId],
            );
            const [claimedStats] = await tx.query<{ max_claimed: number }>(
              "SELECT COALESCE(MAX(claimed_qty), 0) AS max_claimed FROM ticket_benefits WHERE ticket_id = ?",
              [primaryId],
            );
            const attendedOldCount = oldMembers.filter((m) => m.checkin_status === "attended").length;
            const minAllowedCount = Math.max(attendedOldCount, Number(claimedStats?.max_claimed ?? 0));
            if (headcount < minAllowedCount) {
              editTxError = `Jumlah peserta tidak dapat dikurangi di bawah ${minAllowedCount} karena sudah ada kehadiran atau kupon yang ditukar.`;
              throw new Error("KUOTA_TIDAK_CUKUP");
            }

            await tx.execute(
              `UPDATE event_tickets
                  SET attendee_name = ?, attendee_email = ?, representative_name = ?, representative_phone = ?, participant_count = ?
                WHERE id = ?`,
              [
                repName,
                recipientEmailEdit,
                repName,
                resolvedParticipants.representativePhone,
                headcount,
                primaryId,
              ],
            );

            // Pertahankan ID & status check-in anggota yang tetap ada (diff-based upsert).
            const usedOldIds = new Set<string>();
            for (let i = 0; i < resolvedParticipants.participants.length; i += 1) {
              const p = resolvedParticipants.participants[i]!;
              const matchedOld = oldMembers.find(
                (m) =>
                  !usedOldIds.has(m.id) &&
                  m.participant_name.trim().toLowerCase() === p.name.trim().toLowerCase(),
              );
              if (matchedOld) {
                usedOldIds.add(matchedOld.id);
                await tx.execute(
                  `UPDATE ticket_participants
                      SET sort_order = ?, participant_name = ?, participant_note = ?
                    WHERE id = ?`,
                  [i + 1, p.name.slice(0, MAX_ATTENDEE_NAME_LENGTH), p.note ?? null, matchedOld.id],
                );
              } else {
                await tx.execute(
                  `INSERT INTO ticket_participants
                     (id, ticket_id, sort_order, participant_name, participant_note, checkin_status, checkin_at, checked_in_by)
                   VALUES (?, ?, ?, ?, ?, 'unattended', NULL, NULL)`,
                  [
                    newId(),
                    primaryId,
                    i + 1,
                    p.name.slice(0, MAX_ATTENDEE_NAME_LENGTH),
                    p.note ?? null,
                  ],
                );
              }
            }

            const removedIds = oldMembers
              .filter((m) => !usedOldIds.has(m.id) && m.checkin_status !== "attended")
              .map((m) => m.id);
            if (removedIds.length > 0) {
              await tx.execute(
                `DELETE FROM ticket_participants WHERE ticket_id = ? AND id IN (${removedIds.map(() => "?").join(", ")})`,
                [primaryId, ...removedIds],
              );
            }

            await tx.execute(
              `UPDATE ticket_benefits
                  SET total_qty = ?,
                      status = CASE WHEN claimed_qty >= ? THEN 'claimed' ELSE 'unclaimed' END
                WHERE ticket_id = ?`,
              [headcount, headcount, primaryId],
            );
          } else {
            // Mode per_participant: cocokkan tiket berdasarkan nama (bukan indeks array mentah)
            // agar penghapusan 1 anggota tidak menggeser atau menukar QR anggota lain.
            const repName =
              resolvedParticipants.representativeName?.slice(0, MAX_ATTENDEE_NAME_LENGTH) ?? null;
            const claimedRows = await tx.query<{ ticket_id: string; total_claimed: number }>(
              `SELECT ticket_id, COALESCE(SUM(claimed_qty), 0) AS total_claimed
                 FROM ticket_benefits
                WHERE ticket_id IN (${existingTickets.map(() => "?").join(", ")})
                GROUP BY ticket_id`,
              existingTickets.map((t) => t.id),
            );
            const claimedByTicket = new Map<string, number>();
            for (const row of claimedRows) {
              claimedByTicket.set(row.ticket_id, Number(row.total_claimed ?? 0));
            }

            const matchedTicketIds = new Set<string>();
            const unmatchedParticipants: typeof resolvedParticipants.participants = [];

            for (const member of resolvedParticipants.participants) {
              const normName = member.name.trim().toLowerCase();
              const byName = existingTickets.find(
                (t) =>
                  !matchedTicketIds.has(t.id) &&
                  t.attendee_name.trim().toLowerCase() === normName,
              );
              if (byName) {
                matchedTicketIds.add(byName.id);
                await tx.execute(
                  `UPDATE event_tickets
                      SET attendee_name = ?, attendee_email = ?, representative_name = ?, representative_phone = ?, participant_count = 1
                    WHERE id = ?`,
                  [
                    member.name.slice(0, MAX_ATTENDEE_NAME_LENGTH),
                    recipientEmailEdit,
                    repName,
                    resolvedParticipants.representativePhone,
                    byName.id,
                  ],
                );
              } else {
                unmatchedParticipants.push(member);
              }
            }

            const remainingTickets = existingTickets.filter((t) => !matchedTicketIds.has(t.id));
            const lockedRemaining = remainingTickets.filter(
              (t) => t.checkin_status === "attended" || (claimedByTicket.get(t.id) ?? 0) > 0,
            );
            if (lockedRemaining.length > 0) {
              editTxError =
                "Peserta yang sudah check-in atau menukar kupon tidak dapat dihapus dari daftar rombongan.";
              throw new Error("KUOTA_TIDAK_CUKUP");
            }

            const reusableTickets = remainingTickets;
            for (let i = 0; i < unmatchedParticipants.length; i += 1) {
              const member = unmatchedParticipants[i]!;
              const safeMemberName = member.name.slice(0, MAX_ATTENDEE_NAME_LENGTH);
              const reuse = reusableTickets[i];
              if (reuse) {
                matchedTicketIds.add(reuse.id);
                await tx.execute(
                  `UPDATE event_tickets
                      SET attendee_name = ?, attendee_email = ?, representative_name = ?, representative_phone = ?, participant_count = 1
                    WHERE id = ?`,
                  [
                    safeMemberName,
                    recipientEmailEdit,
                    repName,
                    resolvedParticipants.representativePhone,
                    reuse.id,
                  ],
                );
              } else {
                await issueTicketInTx(tx, {
                  responseId: response.id,
                  eventId: event.id,
                  eventSlug: event.slug,
                  attendeeName: safeMemberName,
                  attendeeEmail: recipientEmailEdit,
                  representativeName: repName,
                  representativePhone: resolvedParticipants.representativePhone,
                  participantCount: 1,
                  benefits,
                });
              }
            }

            for (const extra of reusableTickets.slice(unmatchedParticipants.length)) {
              await tx.execute(
                "DELETE FROM event_tickets WHERE id = ? AND checkin_status = 'unattended'",
                [extra.id],
              );
            }
          }
        }
      }),
    );
  } catch (error) {
    await hapusBerkasFormulir(kunciBaru);
    const errMsg = (error as Error).message;
    if ((errMsg === "KUOTA_TIDAK_CUKUP" || errMsg === "EDIT_DITUTUP") && editTxError) {
      return { ok: false, message: editTxError };
    }
    if (errMsg === "RESPONS_HILANG") {
      return { ok: false, message: "Respons ini sudah dihapus panitia." };
    }
    console.error("Gagal mengubah respons formulir:", errMsg);
    return { ok: false, message: "Perubahan gagal disimpan. Coba lagi beberapa saat lagi." };
  }

  await hapusBerkasFormulir(dibuang.map((f) => f.storage_key));
  await recordRateEvent(form.id, "edit", ip).catch(() => undefined);

  let ticketPayloads: TicketPayload[] = [];
  if (isTicketEnabledEdit) {
    try {
      const dbTickets = await getTicketsByResponseId(response.id);
      ticketPayloads = await buildTicketPayloadsFromDb(
        dbTickets,
        event,
        answers,
        definition,
        recipientEmailEdit,
      );
    } catch (qrErr) {
      console.error("Gagal memuat QR data URL tiket saat ubah jawaban:", (qrErr as Error).message);
    }
  }

  const primaryTicket = ticketPayloads[0] ?? null;
  const publicTicketUrl = primaryTicket
    ? buildPublicTicketUrl(getSiteUrl(), primaryTicket.ticketCode, {
        responseId: response.id,
        includeGroupAll: ticketPayloads.length > 1,
      })
    : null;

  const whatsappInvite = resolveWhatsappInvite({
    enabled: form.whatsapp_enabled,
    url: form.whatsapp_url,
    message: form.whatsapp_message,
  });

  const editPath = `/kegiatan/${event.slug}/daftar/ubah/${token}`;
  let emailDiantrekanEdit = false;
  if (kirimEmail && recipientEmailEdit && recipientEmailNormEdit) {
    const namaBerkas = new Map<string, { id: string; name: string }>();
    for (const f of ditemukan.files) if (tetap.has(f.id)) namaBerkas.set(f.id, { id: f.id, name: f.original_name });
    for (const f of baru) namaBerkas.set(f.id, { id: f.id, name: f.name });
    emailDiantrekanEdit = enqueueConfirmationEmailJob(`${response.id}:edit`, () =>
      kirimEmailKonfirmasiLangsung({
        responseId: response.id,
        formId: form.id,
        ip,
        to: recipientEmailEdit,
        emailNorm: recipientEmailNormEdit,
        event,
        form,
        definition,
        answers,
        files: namaBerkas,
        editPath,
        edited: true,
        tickets: ticketPayloads,
        whatsappInvite,
      }),
    );
  }

  return {
    ok: true,
    message: "Perubahan jawaban Anda sudah disimpan.",
    editPath,
    emailQueued: emailDiantrekanEdit,
    ticket: primaryTicket,
    tickets: ticketPayloads,
    publicTicketUrl,
    whatsappInvite,
  };
}
