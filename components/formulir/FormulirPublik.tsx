// File: components/formulir/FormulirPublik.tsx

"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";

import { BlokTeks, InputPertanyaan, type BerkasLama } from "@/components/formulir/InputPertanyaan";
import { AksiUnduhTiket } from "@/components/tiket/AksiUnduhTiket";
import { KartuETiket } from "@/components/tiket/KartuETiket";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconChat,
  IconCheck,
  IconCopy,
  IconExternal,
  IconPlus,
  IconTrash,
  IconUsers,
} from "@/components/ui/Icons";
import type { TicketPayload } from "@/lib/actions/formulir-publik";
import { cn } from "@/lib/cn";
import { nextSectionIndex } from "@/lib/forms/branching";
import {
  COLLECTIVE_DEFAULT_MAX_PARTICIPANTS,
  COLLECTIVE_NAME_MAX_LENGTH,
  COLLECTIVE_NOTE_MAX_LENGTH,
  COLLECTIVE_PHONE_MAX_LENGTH,
  validateCollectivePayload,
} from "@/lib/forms/collective";
import {
  allQuestions,
  type Answers,
  type AnswerValue,
  type CollectiveSubmissionData,
  type CollectiveTicketMode,
  type FormDefinition,
} from "@/lib/forms/types";
import { isValidEmail, validateSection } from "@/lib/forms/validate-answers";
import type { WhatsappInvite } from "@/lib/forms/whatsapp";

/**
 * Formulir internal multi-bagian (pengisian publik, ubah jawaban, pratinjau).
 *
 * Mendukung mode pendaftaran Perorangan maupun Mode Perwakilan / Kolektif
 * (1 Perwakilan mendaftarkan teman-temannya, bisa diaktifkan/dinonaktifkan dari Admin).
 */

export type KirimFn = (formData: FormData) => Promise<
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
  | { ok: false; message: string; errors?: Record<string, string>; reload?: boolean }
>;

type DraftParticipantRow = {
  name: string;
  note: string;
};

export function FormulirPublik({
  definition,
  token,
  collectEmail,
  consentText,
  collectiveEnabled = false,
  collectiveTicketMode = "group_single",
  collectiveMaxParticipants = COLLECTIVE_DEFAULT_MAX_PARTICIPANTS,
  initialCollective = null,
  onSubmit,
  initialAnswers = {},
  initialEmail = "",
  emailLocked = false,
  initialFiles = {},
  backHref,
  preview = false,
  previewWhatsappInvite = null,
  submitLabel = "Kirim",
}: {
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
}) {
  const maxParticipants = Math.min(100, Math.max(2, collectiveMaxParticipants || COLLECTIVE_DEFAULT_MAX_PARTICIPANTS));

  const [answers, setAnswers] = useState<Answers>(initialAnswers);
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [kept, setKept] = useState<Record<string, BerkasLama[]>>(initialFiles);
  const [email, setEmail] = useState(initialEmail);
  const [consent, setConsent] = useState(false);

  // State Mode Perwakilan / Kolektif
  const [repName, setRepName] = useState<string>(initialCollective?.repName ?? "");
  const [repPhone, setRepPhone] = useState<string>(initialCollective?.repPhone ?? "");
  const [repOrg, setRepOrg] = useState<string>(initialCollective?.repOrg ?? "");
  const [repIncluded, setRepIncluded] = useState<boolean>(initialCollective?.repIncluded ?? true);
  const [participantRows, setParticipantRows] = useState<DraftParticipantRow[]>(() => {
    if (initialCollective?.participants && initialCollective.participants.length > 0) {
      return initialCollective.participants.map((p) => ({
        name: p.name,
        note: p.note ?? "",
      }));
    }
    return [{ name: initialCollective?.repName ?? "", note: "" }];
  });

  const [riwayat, setRiwayat] = useState<number[]>([0]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pesan, setPesan] = useState<{ tone: "danger" | "info"; text: string; reload?: boolean } | null>(null);
  const [selesai, setSelesai] = useState<{
    message: string;
    editPath: string | null;
    emailQueued: boolean;
    ticket?: TicketPayload | null;
    tickets?: TicketPayload[];
    publicTicketUrl?: string | null;
    whatsappInvite?: WhatsappInvite | null;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const atasRef = useRef<HTMLDivElement>(null);

  const indeks = riwayat[riwayat.length - 1] ?? 0;
  const section = definition.sections[indeks];
  const tujuan = section ? nextSectionIndex(definition, indeks, answers) : null;
  const terakhir = tujuan === null;
  const banyakBagian = definition.sections.length > 1;

  const hapusGalat = (id: string) =>
    setErrors((e) => {
      if (!(id in e)) return e;
      const sisa = { ...e };
      delete sisa[id];
      return sisa;
    });

  function susunPayloadKolektif(): CollectiveSubmissionData {
    const syncedRows = participantRows.map((row, idx) => {
      const effectiveName = idx === 0 && repIncluded ? repName.trim() : row.name.trim();
      const cleanNote = row.note.trim();
      return cleanNote ? { name: effectiveName, note: cleanNote } : { name: effectiveName };
    });
    return {
      repName: repName.trim(),
      repPhone: repPhone.trim(),
      repOrg: repOrg.trim() || undefined,
      repIncluded,
      participants: syncedRows,
    };
  }

  function handleRepNameChange(nextVal: string) {
    setRepName(nextVal);
    hapusGalat("_rep_name");
    if (repIncluded) {
      hapusGalat("_participant_0");
      setParticipantRows((prev) => {
        if (prev.length === 0) return [{ name: nextVal, note: "" }];
        const copy = [...prev];
        copy[0] = { ...copy[0]!, name: nextVal };
        return copy;
      });
    }
  }

  function handleToggleRepIncluded(checked: boolean) {
    setRepIncluded(checked);
    hapusGalat("_participants");
    hapusGalat("_participant_0");
    setParticipantRows((prev) => {
      if (checked) {
        if (prev.length === 0) return [{ name: repName, note: "" }];
        const first = prev[0]!;
        if (!first.name.trim() || first.name.trim().toLowerCase() === repName.trim().toLowerCase()) {
          const copy = [...prev];
          copy[0] = { ...first, name: repName };
          return copy;
        }
        if (prev.length < maxParticipants) {
          return [{ name: repName, note: "" }, ...prev];
        }
        const copy = [...prev];
        copy[0] = { ...first, name: repName };
        return copy;
      }

      // Saat perwakilan tidak ikut hadir sebagai peserta:
      if (prev.length > 1 && prev[0]?.name.trim().toLowerCase() === repName.trim().toLowerCase()) {
        return prev.slice(1);
      }
      if (prev.length === 1 && prev[0]?.name.trim().toLowerCase() === repName.trim().toLowerCase()) {
        return [{ name: "", note: prev[0].note }];
      }
      return prev;
    });
  }

  function tambahBarisPeserta() {
    if (participantRows.length >= maxParticipants) return;
    hapusGalat("_participants");
    setParticipantRows((prev) => [...prev, { name: "", note: "" }]);
  }

  function hapusBarisPeserta(index: number) {
    if (participantRows.length <= 1) return;
    if (index === 0 && repIncluded) return;
    hapusGalat(`_participant_${index}`);
    setParticipantRows((prev) => prev.filter((_, i) => i !== index));
  }

  function ubahBarisPeserta(index: number, patch: Partial<DraftParticipantRow>) {
    hapusGalat(`_participant_${index}`);
    hapusGalat("_participants");
    setParticipantRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  const hitungBerkas = (): Record<string, number> => {
    const n: Record<string, number> = {};
    for (const q of allQuestions(definition)) {
      if (q.kind === "file_upload") n[q.id] = (files[q.id]?.length ?? 0) + (kept[q.id]?.length ?? 0);
    }
    return n;
  };

  const gulirKeAtas = () => {
    atasRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    atasRef.current?.focus({ preventScroll: true });
  };

  /** Fokus ke kontrol pertama yang bermasalah agar pengguna keyboard/pembaca layar langsung tahu. */
  const fokusGalat = (ids: string[]) => {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-q="${ids[0]}"] input, [data-q="${ids[0]}"] textarea, [data-q="${ids[0]}"] select`,
      );
      el?.focus();
    });
  };

  function cekBagian(): Record<string, string> {
    if (!section) return {};
    const e: Record<string, string> = {};
    if (indeks === 0 && collectEmail) {
      if (!email.trim()) e._email = "Alamat email wajib diisi.";
      else if (!isValidEmail(email)) e._email = "Masukkan alamat email yang valid.";
    }
    if (indeks === 0 && collectiveEnabled) {
      const checkCol = validateCollectivePayload(susunPayloadKolektif(), maxParticipants);
      if (!checkCol.ok) {
        Object.assign(e, checkCol.errors);
      }
    }
    Object.assign(e, validateSection(section, answers, hitungBerkas()));
    if (terakhir && consentText && !consent) {
      e._consent = "Centang persetujuan untuk melanjutkan.";
    }
    return e;
  }

  function lanjut() {
    const e = cekBagian();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      fokusGalat(Object.keys(e));
      return;
    }
    if (tujuan !== null) {
      setErrors({});
      setRiwayat((r) => [...r, tujuan]);
      gulirKeAtas();
    }
  }

  function kembali() {
    if (riwayat.length <= 1) return;
    setErrors({});
    setPesan(null);
    setRiwayat((r) => r.slice(0, -1));
    gulirKeAtas();
  }

  function bangunPayload(): FormData {
    const fd = new FormData();
    fd.append("answers", JSON.stringify(answers));
    fd.append("token", token);
    if (collectEmail) fd.append("email", email.trim());
    if (consent) fd.append("consent", "on");
    if (collectiveEnabled) {
      fd.append("collective", JSON.stringify(susunPayloadKolektif()));
    }

    for (const [qid, list] of Object.entries(files)) {
      for (const f of list) fd.append(`file:${qid}`, f);
    }
    for (const [qid, list] of Object.entries(kept)) {
      for (const f of list) fd.append(`keep:${qid}`, f.id);
    }
    return fd;
  }

  function kirim() {
    const e = cekBagian();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      fokusGalat(Object.keys(e));
      return;
    }
    if (preview || !onSubmit) {
      setSelesai({
        message: "Mode pratinjau: tanggapan tidak disimpan ke server.",
        editPath: null,
        emailQueued: false,
        ticket: null,
        tickets: [],
        publicTicketUrl: null,
        whatsappInvite: previewWhatsappInvite,
      });
      return;
    }

    setPesan(null);
    startTransition(async () => {
      try {
        const hasil = await onSubmit(bangunPayload());
        if (!hasil.ok) {
          if (hasil.errors) setErrors(hasil.errors);
          setPesan({ tone: "danger", text: hasil.message, reload: hasil.reload });
          gulirKeAtas();
          return;
        }
        setSelesai({
          message: hasil.message,
          editPath: hasil.editPath,
          emailQueued: hasil.emailQueued,
          ticket: hasil.ticket,
          tickets: hasil.tickets,
          publicTicketUrl: hasil.publicTicketUrl,
          whatsappInvite: hasil.whatsappInvite,
        });
        gulirKeAtas();
      } catch (err) {
        setPesan({
          tone: "danger",
          text:
            (err as Error).message ||
            "Terjadi kesalahan koneksi. Periksa internet Anda lalu coba lagi.",
        });
        gulirKeAtas();
      }
    });
  }

  if (selesai) {
    return (
      <div ref={atasRef} tabIndex={-1} className="scroll-mt-28 focus:outline-none">
        <LayarSelesai
          message={selesai.message}
          editPath={selesai.editPath}
          emailQueued={selesai.emailQueued}
          ticket={selesai.ticket}
          tickets={selesai.tickets}
          publicTicketUrl={selesai.publicTicketUrl}
          whatsappInvite={selesai.whatsappInvite}
          backHref={backHref}
        />
      </div>
    );
  }

  if (!section) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-2xl rounded-card border border-navy-200/80 bg-white p-6 text-center text-navy-600"
      >
        Formulir belum memiliki pertanyaan.
      </div>
    );
  }

  const setJawaban = (id: string, v: AnswerValue | undefined) => {
    setAnswers((a) => {
      const b = { ...a };
      if (v === undefined) delete b[id];
      else b[id] = v;
      return b;
    });
    if (errors[id]) hapusGalat(id);
  };

  return (
    <div ref={atasRef} tabIndex={-1} className="mx-auto max-w-2xl scroll-mt-28 focus:outline-none">
      {banyakBagian ? (
        <p className="mb-4 text-sm font-medium text-navy-600" aria-live="polite">
          Bagian {riwayat.length}
          {section.title ? <span className="text-navy-950"> - {section.title}</span> : null}
        </p>
      ) : null}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (terakhir) kirim();
          else lanjut();
        }}
        className="space-y-5"
      >
        {/* Honeypot: tidak terlihat & tidak bisa difokus pengguna sungguhan. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label>
            Situs web
            <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        {definition.sections.map((s, si) => (
          <div key={s.id} hidden={si !== indeks} className="space-y-5">
            {s.description && si === indeks ? (
              <p className="whitespace-pre-line rounded-card bg-white px-5 py-4 text-sm leading-relaxed text-navy-700 ring-1 ring-inset ring-navy-200/80">
                {s.description}
              </p>
            ) : null}

            {si === 0 && collectEmail ? (
              <Kartu galat={Boolean(errors._email)} dataQ="_email">
                <label htmlFor="formulir-email" className="block text-md font-semibold text-navy-950">
                  Email
                  <span aria-hidden="true" className="ml-1 text-danger-600">
                    *
                  </span>
                  <span className="sr-only"> (wajib)</span>
                </label>
                <p id="formulir-email-desk" className="mt-1 text-sm text-navy-600">
                  {emailLocked
                    ? "Email tidak dapat diubah."
                    : "Salinan jawaban & E-Tiket dikirim ke alamat ini bila diaktifkan panitia."}
                </p>
                <input
                  id="formulir-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  readOnly={emailLocked}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors._email) hapusGalat("_email");
                  }}
                  aria-invalid={errors._email ? true : undefined}
                  aria-describedby={
                    errors._email ? "formulir-email-desk formulir-email-err" : "formulir-email-desk"
                  }
                  className={cn(
                    "mt-3 block min-h-12 w-full rounded-2xl border bg-white px-4 py-3 text-md text-navy-950 transition-[border-color,box-shadow] duration-150 ease-out focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none read-only:bg-navy-50 read-only:text-navy-600",
                    errors._email ? "border-danger-500 bg-danger-50" : "border-navy-200 hover:border-navy-300",
                  )}
                />
                {errors._email ? (
                  <p
                    id="formulir-email-err"
                    role="alert"
                    className="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
                  >
                    <IconAlert className="mt-px size-4 shrink-0" />
                    {errors._email}
                  </p>
                ) : null}
              </Kartu>
            ) : null}

            {/* BLOK PENDAFTARAN PERWAKILAN & DAFTAR PESERTA (Aktif bila collectiveEnabled = true) */}
            {si === 0 && collectiveEnabled ? (
              <>
                <Kartu
                  galat={Boolean(errors._rep_name || errors._rep_phone || errors._rep_org)}
                  dataQ={errors._rep_name ? "_rep_name" : errors._rep_phone ? "_rep_phone" : "_rep_org"}
                >
                  <div className="flex items-start gap-3 border-b border-navy-100 pb-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-gold-200 text-navy-950 ring-1 ring-inset ring-navy-950/15">
                      <IconUsers className="size-4" />
                    </span>
                    <div>
                      <h3 className="text-md font-bold text-navy-950">Data Perwakilan Pendaftar (PJ)</h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-navy-600">
                        Isi identitas dan nomor WhatsApp aktif Anda selaku perwakilan agar panitia mudah menghubungi
                        rombongan Anda.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-4">
                    <div data-q="_rep_name">
                      <label htmlFor="formulir-rep-name" className="block text-sm font-semibold text-navy-950">
                        Nama Lengkap Perwakilan
                        <span aria-hidden="true" className="ml-1 text-danger-600">
                          *
                        </span>
                      </label>
                      <input
                        id="formulir-rep-name"
                        type="text"
                        maxLength={COLLECTIVE_NAME_MAX_LENGTH}
                        value={repName}
                        placeholder="Masukkan nama lengkap perwakilan"
                        onChange={(e) => handleRepNameChange(e.target.value)}
                        aria-invalid={errors._rep_name ? true : undefined}
                        className={cn(
                          "mt-1.5 block min-h-12 w-full rounded-2xl border bg-white px-4 py-2.5 text-sm text-navy-950 focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none",
                          errors._rep_name ? "border-danger-500 bg-danger-50" : "border-navy-200",
                        )}
                      />
                      {errors._rep_name ? (
                        <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-danger-700">
                          <IconAlert className="mt-px size-3.5 shrink-0" />
                          {errors._rep_name}
                        </p>
                      ) : null}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div data-q="_rep_phone">
                        <label htmlFor="formulir-rep-phone" className="block text-sm font-semibold text-navy-950">
                          Nomor WhatsApp Perwakilan
                          <span aria-hidden="true" className="ml-1 text-danger-600">
                            *
                          </span>
                        </label>
                        <input
                          id="formulir-rep-phone"
                          type="tel"
                          inputMode="tel"
                          maxLength={COLLECTIVE_PHONE_MAX_LENGTH}
                          value={repPhone}
                          placeholder="Contoh: 081234567890"
                          onChange={(e) => {
                            setRepPhone(e.target.value);
                            if (errors._rep_phone) hapusGalat("_rep_phone");
                          }}
                          aria-invalid={errors._rep_phone ? true : undefined}
                          className={cn(
                            "mt-1.5 block min-h-12 w-full rounded-2xl border bg-white px-4 py-2.5 text-sm text-navy-950 focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none",
                            errors._rep_phone ? "border-danger-500 bg-danger-50" : "border-navy-200",
                          )}
                        />
                        {errors._rep_phone ? (
                          <p
                            role="alert"
                            className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-danger-700"
                          >
                            <IconAlert className="mt-px size-3.5 shrink-0" />
                            {errors._rep_phone}
                          </p>
                        ) : null}
                      </div>

                      <div data-q="_rep_org">
                        <label htmlFor="formulir-rep-org" className="block text-sm font-semibold text-navy-950">
                          Kelas / Sekolah / Instansi (Opsional)
                        </label>
                        <input
                          id="formulir-rep-org"
                          type="text"
                          maxLength={COLLECTIVE_NOTE_MAX_LENGTH}
                          value={repOrg}
                          placeholder="Contoh: XI RPL 1 / SMK Plus Pelita Nusantara"
                          onChange={(e) => {
                            setRepOrg(e.target.value);
                            if (errors._rep_org) hapusGalat("_rep_org");
                          }}
                          className="mt-1.5 block min-h-12 w-full rounded-2xl border border-navy-200 bg-white px-4 py-2.5 text-sm text-navy-950 focus:border-navy-950 focus:ring-4 focus:ring-gold-200 focus:outline-none"
                        />
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-navy-200/80 bg-ivory-50 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={repIncluded}
                        onChange={(e) => handleToggleRepIncluded(e.target.checked)}
                        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-navy-950"
                      />
                      <span className="text-sm leading-snug text-navy-900">
                        <strong className="font-semibold text-navy-950">
                          Saya (Perwakilan) juga ikut hadir sebagai peserta
                        </strong>
                        <span className="mt-0.5 block text-xs text-navy-600">
                          Hapus centang bila Anda hanya bertugas mendaftarkan teman tanpa ikut menjadi peserta.
                        </span>
                      </span>
                    </label>
                  </div>
                </Kartu>

                <Kartu galat={Boolean(errors._participants)} dataQ="_participants">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-navy-100 pb-4">
                    <div>
                      <h3 className="text-md font-bold text-navy-950">
                        Daftar Peserta yang Didaftarkan ({participantRows.length}/{maxParticipants})
                      </h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-navy-600">
                        {collectiveTicketMode === "per_participant"
                          ? "Setiap nama peserta di bawah akan mendapatkan E-Tiket & QR Code masing-masing."
                          : "Seluruh nama peserta di bawah akan tercantum resmi pada E-Tiket rombongan Anda."}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    {participantRows.map((row, idx) => {
                      const isLockedRepRow = idx === 0 && repIncluded;
                      const rowError = errors[`_participant_${idx}`];
                      const displayValue = isLockedRepRow ? repName : row.name;

                      return (
                        <div
                          key={idx}
                          data-q={`_participant_${idx}`}
                          className={cn(
                            "rounded-2xl border p-3.5 transition-colors",
                            rowError
                              ? "border-danger-500/70 bg-danger-50/40"
                              : "border-navy-200/80 bg-ivory-50/60",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 pb-2">
                            <span className="inline-flex items-center gap-2 text-xs font-bold text-navy-900">
                              <span className="grid size-6 place-items-center rounded-full bg-navy-950 font-mono text-[11px] text-white tabular-nums">
                                {idx + 1}
                              </span>
                              Peserta {idx + 1}
                              {isLockedRepRow ? (
                                <span className="rounded-full bg-gold-200 px-2 py-0.5 text-[10px] font-extrabold text-navy-950 uppercase">
                                  Perwakilan
                                </span>
                              ) : null}
                            </span>

                            {!isLockedRepRow && participantRows.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => hapusBarisPeserta(idx)}
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-danger-700 hover:bg-danger-50"
                              >
                                <IconTrash className="size-3.5" />
                                Hapus
                              </button>
                            ) : null}
                          </div>

                          <div className="grid gap-2.5 sm:grid-cols-12">
                            <div className="sm:col-span-7">
                              <label htmlFor={`peserta-nama-${idx}`} className="sr-only">
                                Nama Lengkap Peserta {idx + 1}
                              </label>
                              <input
                                id={`peserta-nama-${idx}`}
                                type="text"
                                maxLength={COLLECTIVE_NAME_MAX_LENGTH}
                                value={displayValue}
                                readOnly={isLockedRepRow}
                                placeholder={
                                  isLockedRepRow
                                    ? "Otomatis mengikuti Nama Perwakilan di atas"
                                    : `Nama lengkap peserta ${idx + 1}`
                                }
                                onChange={(e) => ubahBarisPeserta(idx, { name: e.target.value })}
                                className={cn(
                                  "block min-h-11 w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-navy-950 focus:border-navy-950 focus:ring-2 focus:ring-gold-200 focus:outline-none read-only:bg-navy-50 read-only:font-semibold read-only:text-navy-700",
                                  rowError ? "border-danger-500" : "border-navy-200",
                                )}
                              />
                            </div>
                            <div className="sm:col-span-5">
                              <label htmlFor={`peserta-ket-${idx}`} className="sr-only">
                                Kelas atau Keterangan Peserta {idx + 1}
                              </label>
                              <input
                                id={`peserta-ket-${idx}`}
                                type="text"
                                maxLength={COLLECTIVE_NOTE_MAX_LENGTH}
                                value={row.note}
                                placeholder="Kelas / Keterangan (opsional)"
                                onChange={(e) => ubahBarisPeserta(idx, { note: e.target.value })}
                                className="block min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2 text-sm text-navy-950 focus:border-navy-950 focus:ring-2 focus:ring-gold-200 focus:outline-none"
                              />
                            </div>
                          </div>

                          {rowError ? (
                            <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs font-medium text-danger-700">
                              <IconAlert className="mt-px size-3.5 shrink-0" />
                              {rowError}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  {errors._participants ? (
                    <p role="alert" className="mt-3 flex items-start gap-1.5 text-xs font-medium text-danger-700">
                      <IconAlert className="mt-px size-4 shrink-0" />
                      {errors._participants}
                    </p>
                  ) : null}

                  {participantRows.length < maxParticipants ? (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={tambahBarisPeserta}
                        className="pressable inline-flex min-h-11 items-center gap-2 rounded-full border border-navy-950 bg-gold-200 px-4 py-2 text-xs font-extrabold text-navy-950 hover:bg-gold-300"
                      >
                        <IconPlus className="size-4" />
                        Tambah Teman / Peserta
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-navy-500">
                      Batas maksimal {maxParticipants} peserta per perwakilan telah tercapai.
                    </p>
                  )}
                </Kartu>
              </>
            ) : null}

            {s.items.map((it) =>
              it.kind === "text" ? (
                <BlokTeks key={it.id} item={it} />
              ) : (
                <Kartu key={it.id} galat={Boolean(errors[it.id])} dataQ={it.id}>
                  <InputPertanyaan
                    question={it}
                    value={answers[it.id]}
                    onChange={(v) => setJawaban(it.id, v)}
                    error={errors[it.id]}
                    files={files[it.id] ?? []}
                    onFilesChange={(f) => {
                      setFiles((x) => ({ ...x, [it.id]: f }));
                      if (errors[it.id]) hapusGalat(it.id);
                    }}
                    keptFiles={kept[it.id] ?? []}
                    onKeptFilesChange={(f) => setKept((x) => ({ ...x, [it.id]: f }))}
                    disabled={pending}
                  />
                </Kartu>
              ),
            )}
          </div>
        ))}

        {terakhir && consentText ? (
          <Kartu galat={Boolean(errors._consent)} dataQ="_consent">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (errors._consent) hapusGalat("_consent");
                }}
                aria-invalid={errors._consent ? true : undefined}
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-navy-950"
              />
              <span className="text-sm leading-relaxed text-navy-800">{consentText}</span>
            </label>
            {errors._consent ? (
              <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700">
                <IconAlert className="mt-px size-4 shrink-0" />
                {errors._consent}
              </p>
            ) : null}
          </Kartu>
        ) : null}

        {pesan ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-danger-600/20 bg-danger-50 px-4 py-3.5 text-sm font-medium text-danger-700"
          >
            <IconAlert className="mt-px size-4 shrink-0" />
            <div className="min-w-0">
              <p>{pesan.text}</p>
              {pesan.reload ? (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-1 underline underline-offset-4 hover:no-underline"
                >
                  Muat ulang halaman
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
          {riwayat.length > 1 ? (
            <Button type="button" variant="secondary" onClick={kembali} disabled={pending}>
              <IconArrowLeft className="size-4" />
              Kembali
            </Button>
          ) : (
            <span aria-hidden="true" />
          )}
          <Button type="submit" size="lg" disabled={pending} aria-busy={pending} className="sm:min-w-44">
            {terakhir ? (pending ? "Mengirim..." : submitLabel) : "Berikutnya"}
            {terakhir ? null : <IconArrowRight className="size-4" />}
          </Button>
        </div>
      </form>
    </div>
  );
}

function Kartu({
  children,
  galat = false,
  dataQ,
}: {
  children: React.ReactNode;
  galat?: boolean;
  dataQ?: string;
}) {
  return (
    <div
      data-q={dataQ}
      className={cn(
        "rounded-card border bg-white p-5 transition-[border-color] duration-150 ease-out sm:p-6",
        galat ? "border-danger-500/60" : "border-navy-200/80",
      )}
    >
      {children}
    </div>
  );
}

function LayarSelesai({
  message,
  editPath,
  emailQueued,
  ticket,
  tickets,
  publicTicketUrl,
  whatsappInvite,
  backHref,
}: {
  message: string;
  editPath: string | null;
  emailQueued: boolean;
  ticket?: TicketPayload | null;
  tickets?: TicketPayload[];
  publicTicketUrl?: string | null;
  whatsappInvite?: WhatsappInvite | null;
  backHref?: string;
}) {
  const [tersalin, setTersalin] = useState(false);
  const [tersalinTiketUrl, setTersalinTiketUrl] = useState(false);

  const url = editPath && typeof window !== "undefined" ? `${window.location.origin}${editPath}` : editPath;
  const ticketList = tickets && tickets.length > 0 ? tickets : ticket ? [ticket] : [];

  return (
    <div
      role="status"
      className="rounded-panel border border-navy-200/80 bg-white px-5 py-9 text-center sm:px-10 sm:py-11"
    >
      <div className="print:hidden">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-sage-100 text-sage-700 ring-1 ring-inset ring-sage-300">
          <IconCheck className="size-6" />
        </span>
        <h2 className="mt-5 text-2xl font-bold tracking-heading text-navy-950 sm:text-3xl">
          Pendaftaran Berhasil
        </h2>
        <p className="mx-auto mt-2 max-w-lg whitespace-pre-line leading-relaxed text-navy-600">{message}</p>
        {emailQueued ? (
          <p className="mx-auto mt-2 max-w-md text-sm text-navy-500">
            {ticketList.length > 0
              ? "E-Tiket resmi Anda juga telah dikirim langsung ke alamat email yang didaftarkan."
              : "Salinan jawaban Anda juga telah dikirim langsung ke alamat email yang didaftarkan."}
          </p>
        ) : null}
      </div>

      {/* Render E-Tiket Stub Fisik (Mendukung Tiket Rombongan Terpadu maupun Tiket Terpisah per Peserta) */}
      {ticketList.length > 0 ? (
        <div className="my-8 space-y-10 text-left">
          {ticketList.length > 1 ? (
            <div className="mx-auto max-w-3xl rounded-2xl border border-navy-200 bg-ivory-50 px-4 py-3 text-xs font-medium text-navy-800 print:hidden">
              Diterbitkan <strong>{ticketList.length} E-Tiket terpisah</strong> untuk rombongan Anda. Silakan unduh
              masing-masing tiket PNG di bawah atau bagikan tautan halaman tiket resmi.
            </div>
          ) : null}

          {ticketList.map((item, idx) => (
            <div key={item.ticketCode} className="space-y-2">
              {ticketList.length > 1 ? (
                <p className="mx-auto max-w-3xl text-xs font-bold tracking-wider text-navy-600 uppercase">
                  Tiket {idx + 1} dari {ticketList.length}: {item.attendeeName}
                </p>
              ) : null}
              <KartuETiket
                id={`e-tiket-card-${item.ticketCode}`}
                ticketCode={item.ticketCode}
                ticketDesign={item.ticketDesign}
                attendeeName={item.attendeeName}
                attendeeEmail={item.attendeeEmail}
                attendeePhone={item.attendeePhone}
                attendeeOrg={item.attendeeOrg}
                representativeName={item.representativeName}
                representativePhone={item.representativePhone}
                participantCount={item.participantCount}
                participants={item.participants}
                eventTitle={item.eventTitle}
                eventSummary={item.eventSummary}
                eventDate={item.eventDate}
                startAt={item.startAt}
                endAt={item.endAt}
                eventLocation={item.eventLocation}
                bannerUrl={item.bannerUrl}
                ticketImageUrl={item.ticketImageUrl}
                qrDataUrl={item.qrDataUrl}
                benefits={item.benefits}
                aksiTambahan={
                  <AksiUnduhTiket
                    ticketCode={item.ticketCode}
                    ticketDesign={item.ticketDesign}
                    attendeeName={item.attendeeName}
                    attendeeEmail={item.attendeeEmail}
                    attendeePhone={item.attendeePhone}
                    attendeeOrg={item.attendeeOrg}
                    representativeName={item.representativeName}
                    representativePhone={item.representativePhone}
                    participantCount={item.participantCount}
                    participants={item.participants}
                    eventTitle={item.eventTitle}
                    eventSummary={item.eventSummary}
                    eventDate={item.eventDate}
                    startAt={item.startAt}
                    endAt={item.endAt}
                    eventLocation={item.eventLocation}
                    bannerUrl={item.bannerUrl}
                    ticketDownloadUrl={item.ticketDownloadUrl}
                    qrDataUrl={item.qrDataUrl}
                    benefits={item.benefits}
                  />
                }
              />
            </div>
          ))}
        </div>
      ) : null}

      {/* Tautan Permanen Halaman E-Tiket Resmi */}
      {publicTicketUrl ? (
        <div className="mx-auto mt-6 max-w-2xl rounded-card border border-navy-200/80 bg-ivory-50 p-4 text-left print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-navy-950">Tautan Halaman E-Tiket Resmi</p>
            <a
              href={publicTicketUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-navy-800 underline underline-offset-4 hover:text-navy-950"
            >
              Buka di Tab Baru
              <IconExternal className="size-3.5" />
            </a>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-navy-600">
            Simpan atau bagikan tautan ini kepada anggota rombongan untuk membuka dan mengunduh E-Tiket PNG kapan saja.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={publicTicketUrl}
              aria-label="Tautan E-Tiket Resmi"
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-11 min-w-0 flex-1 rounded-full border border-navy-200 bg-white px-4 text-sm text-navy-800"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(publicTicketUrl);
                  setTersalinTiketUrl(true);
                } catch {
                  setTersalinTiketUrl(false);
                }
              }}
            >
              <IconCopy className="size-4" />
              {tersalinTiketUrl ? "Tersalin" : "Salin Tautan"}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Kartu CTA Undangan Grup / Saluran WhatsApp (Aktif Mandiri ON/OFF) */}
      {whatsappInvite ? (
        <div className="mx-auto mt-7 max-w-2xl rounded-card border-2 border-sage-600/35 bg-sage-100/75 p-5 text-left sm:p-6 print:hidden">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-sage-700 uppercase">
                <IconChat className="size-4 shrink-0" />
                {whatsappInvite.title}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-navy-800">
                {whatsappInvite.message}
              </p>
            </div>
            <a
              href={whatsappInvite.url}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-sage-700 px-5 py-2.5 text-sm font-bold text-white shadow-button hover:bg-sage-600"
            >
              {whatsappInvite.buttonLabel}
              <IconArrowUpRight className="size-4" />
            </a>
          </div>
        </div>
      ) : null}

      {url ? (
        <div className="mx-auto mt-7 max-w-2xl rounded-card bg-navy-50 p-4 text-left ring-1 ring-inset ring-navy-200/80 print:hidden">
          <p className="text-sm font-semibold text-navy-950">Tautan untuk mengubah jawaban</p>
          <p className="mt-1 text-xs leading-relaxed text-navy-600">
            Simpan tautan ini secara pribadi. Siapa pun yang memilikinya dapat mengubah jawaban Anda.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={url}
              aria-label="Tautan ubah jawaban"
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-11 min-w-0 flex-1 rounded-full border border-navy-200 bg-white px-4 text-sm text-navy-800"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setTersalin(true);
                } catch {
                  setTersalin(false);
                }
              }}
            >
              <IconCopy className="size-4" />
              {tersalin ? "Tersalin" : "Salin"}
            </Button>
          </div>
        </div>
      ) : null}

      {backHref ? (
        <div className="mt-8 print:hidden">
          <ButtonLink href={backHref} variant="secondary">
            <IconArrowLeft className="size-4" />
            Kembali ke halaman kegiatan
          </ButtonLink>
        </div>
      ) : editPath ? null : (
        <Link href="/" className="mt-6 inline-block text-sm text-navy-600 underline underline-offset-4 print:hidden">
          Ke beranda
        </Link>
      )}
    </div>
  );
}
