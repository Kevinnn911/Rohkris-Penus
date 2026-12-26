<!-- File: app/components/admin/tiket/ManajemenTiket.vue -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";

import type { AdminRole, FormEmailStatus, TicketWithBenefits } from "#shared/types/db";
import { cn } from "#shared/utils/cn";
import { TIMEZONE } from "#shared/utils/date";
import {
  buildTicketWhatsappMessage,
  toWhatsappChatUrl,
  toWhatsappMessageUrl,
} from "#shared/utils/forms/collective";

type BenefitPatch = {
  claimedQty: number;
  claimedAt: string | null;
};

type CheckinStatePatch =
  | { status: "attended"; at: string }
  | { status: "unattended" };

type LocalTicketPatch = {
  checkinState?: CheckinStatePatch;
  memberStates?: Record<string, CheckinStatePatch>;
  claimedBenefits?: Record<string, BenefitPatch>;
  emailStatus?: FormEmailStatus;
  emailSentAt?: string | null;
};

const FILTER_OPTIONS = [
  { id: "all", label: "Semua" },
  { id: "unattended", label: "Belum Hadir" },
  { id: "attended", label: "Hadir" },
  { id: "email_unsent", label: "Email Belum Terkirim" },
] as const;

const props = withDefaults(
  defineProps<{
    eventId: string;
    eventTitle: string;
    eventSummary?: string | null;
    eventDate: string | null;
    startAt?: string | null;
    endAt?: string | null;
    eventLocation: string | null;
    bannerUrl?: string | null;
    ticketDesign?: string | null;
    adminRole?: AdminRole | null;
    tickets: TicketWithBenefits[];
  }>(),
  {
    eventSummary: null,
    startAt: null,
    endAt: null,
    bannerUrl: null,
    ticketDesign: null,
    adminRole: null,
  },
);

const emit = defineEmits<{
  refresh: [];
}>();

const PAGE_SIZE = 30;
const localPatches = ref<Record<string, LocalTicketPatch>>({});
const search = ref("");
const debouncedSearch = ref("");
const filterStatus = ref<"all" | "unattended" | "attended" | "email_unsent">("all");
const currentPage = ref(1);
const selectedTicketId = ref<string | null>(null);
const qrDataUrl = ref<string | null>(null);
const previewPngUrls = ref<{ imageUrl: string; downloadUrl: string } | null>(null);
const previewRev = ref(0);
const loadingQr = ref(false);
const copiedCode = ref<string | null>(null);
const copiedTicketLink = ref(false);
const confirmUndoKey = ref<string | null>(null);
const confirmBulkResend = ref(false);
const bulkResending = ref(false);
const pending = ref(false);
const notif = ref<{ ok: boolean; message: string } | null>(null);

const canAdminManage = computed(
  () => props.adminRole === "super_admin" || props.adminRole === "admin",
);
const csvPresensiBaseUrl = computed(
  () => `/admin/kegiatan/${encodeURIComponent(props.eventId)}/tiket/csv`,
);

let copiedTimer: ReturnType<typeof setTimeout> | null = null;
let copiedLinkTimer: ReturnType<typeof setTimeout> | null = null;
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let modalRequestSeq = 0;
let overflowAwal = "";

watch(search, (val) => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    debouncedSearch.value = val;
    currentPage.value = 1;
  }, 180);
});

watch(filterStatus, () => {
  currentPage.value = 1;
});

watch(
  () => props.tickets,
  () => {
    localPatches.value = {};
  },
);

const tickets = computed<TicketWithBenefits[]>(() =>
  props.tickets.map((t) => {
    const patch = localPatches.value[t.id];
    if (!patch) return t;

    const rawParticipants = t.participants ?? [];
    const memberStates = patch.memberStates ?? {};
    const nextParticipants = rawParticipants.map((p) => {
      if (patch.checkinState?.status === "attended") {
        return {
          ...p,
          checkin_status: "attended" as const,
          checkin_at: p.checkin_at ?? patch.checkinState.at,
        };
      }
      if (patch.checkinState?.status === "unattended") {
        return {
          ...p,
          checkin_status: "unattended" as const,
          checkin_at: null,
          checked_in_by: null,
        };
      }
      const memberPatch = memberStates[p.id];
      if (memberPatch?.status === "attended") {
        return {
          ...p,
          checkin_status: "attended" as const,
          checkin_at: p.checkin_at ?? memberPatch.at,
        };
      }
      if (memberPatch?.status === "unattended") {
        return {
          ...p,
          checkin_status: "unattended" as const,
          checkin_at: null,
          checked_in_by: null,
        };
      }
      return p;
    });

    const hasMembers = nextParticipants.length > 0;
    const allMembersDone =
      hasMembers && nextParticipants.every((p) => p.checkin_status === "attended");
    const anyMemberRevoked =
      hasMembers && Object.values(memberStates).some((s) => s.status === "unattended");

    let nextCheckinStatus = t.checkin_status;
    let nextCheckinAt = t.checkin_at;
    let nextCheckedInByName = t.checked_in_by_name;

    if (patch.checkinState?.status === "attended") {
      nextCheckinStatus = "attended";
      nextCheckinAt = t.checkin_at ?? patch.checkinState.at;
    } else if (patch.checkinState?.status === "unattended") {
      nextCheckinStatus = "unattended";
      nextCheckinAt = null;
      nextCheckedInByName = null;
    } else if (allMembersDone) {
      nextCheckinStatus = "attended";
    } else if (anyMemberRevoked) {
      nextCheckinStatus = "unattended";
      nextCheckinAt = null;
      nextCheckedInByName = null;
    }

    const claimedMap = patch.claimedBenefits;
    const nextBenefits = claimedMap
      ? t.benefits.map((b) => {
          const bPatch = claimedMap[b.benefit_key];
          if (!bPatch) return b;
          const totalQty = Math.max(1, Number(b.total_qty ?? 1));
          const nextQty = Math.min(totalQty, bPatch.claimedQty);
          return {
            ...b,
            claimed_qty: nextQty,
            status: nextQty >= totalQty ? ("claimed" as const) : ("unclaimed" as const),
            claimed_at: bPatch.claimedAt,
          };
        })
      : t.benefits;

    return {
      ...t,
      checkin_status: nextCheckinStatus,
      checkin_at: nextCheckinAt,
      checked_in_by_name: nextCheckedInByName,
      email_status: patch.emailStatus ?? t.email_status,
      email_sent_at: patch.emailSentAt !== undefined ? patch.emailSentAt : t.email_sent_at,
      participants: nextParticipants,
      benefits: nextBenefits,
    };
  }),
);

const selectedTicket = computed<TicketWithBenefits | null>(() =>
  selectedTicketId.value
    ? (tickets.value.find((t) => t.id === selectedTicketId.value) ?? null)
    : null,
);

function onModalKeyDown(e: KeyboardEvent): void {
  if (e.key === "Escape") {
    selectedTicketId.value = null;
  }
}

watch(selectedTicketId, (id) => {
  confirmUndoKey.value = null;
  copiedTicketLink.value = false;
  if (!import.meta.client) return;
  if (id) {
    overflowAwal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onModalKeyDown);
  } else {
    window.removeEventListener("keydown", onModalKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

onBeforeUnmount(() => {
  if (copiedTimer) {
    clearTimeout(copiedTimer);
    copiedTimer = null;
  }
  if (copiedLinkTimer) {
    clearTimeout(copiedLinkTimer);
    copiedLinkTimer = null;
  }
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
  }
  if (!import.meta.client) return;
  if (selectedTicketId.value) {
    window.removeEventListener("keydown", onModalKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

function isTicketEmailUnsent(t: TicketWithBenefits): boolean {
  return Boolean(t.attendee_email?.trim()) && t.email_status !== "sent";
}

function getEmailStatusMeta(status: FormEmailStatus | null | undefined): {
  label: string;
  badgeClass: string;
} {
  if (status === "sent") {
    return {
      label: "Email terkirim",
      badgeClass: "bg-sage-100 text-sage-700 ring-1 ring-inset ring-sage-300/80",
    };
  }
  if (status === "failed") {
    return {
      label: "Email gagal",
      badgeClass: "bg-danger-50 text-danger-700 ring-1 ring-inset ring-danger-600/20",
    };
  }
  if (status === "pending") {
    return {
      label: "Menunggu kirim",
      badgeClass: "bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-300/70",
    };
  }
  return {
    label: "Belum terkirim",
    badgeClass: "bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-300/70",
  };
}

const unsentEmailTicketCount = computed(
  () => tickets.value.filter((t) => isTicketEmailUnsent(t)).length,
);

const unsentEmailResponseCount = computed(() => {
  const uniqueResponses = new Set<string>();
  for (const t of tickets.value) {
    if (isTicketEmailUnsent(t)) {
      uniqueResponses.add(t.response_id);
    }
  }
  return uniqueResponses.size;
});

const filteredTickets = computed(() =>
  tickets.value.filter((t) => {
    if (filterStatus.value === "unattended" && t.checkin_status !== "unattended") return false;
    if (filterStatus.value === "attended" && t.checkin_status !== "attended") return false;
    if (filterStatus.value === "email_unsent" && !isTicketEmailUnsent(t)) return false;

    if (!debouncedSearch.value.trim()) return true;
    const term = debouncedSearch.value.toLowerCase();
    const inMembers = (t.participants ?? []).some(
      (p) =>
        p.participant_name.toLowerCase().includes(term) ||
        Boolean(p.participant_note && p.participant_note.toLowerCase().includes(term)),
    );
    return (
      t.ticket_code.toLowerCase().includes(term) ||
      t.attendee_name.toLowerCase().includes(term) ||
      Boolean(t.attendee_email && t.attendee_email.toLowerCase().includes(term)) ||
      Boolean(t.representative_name && t.representative_name.toLowerCase().includes(term)) ||
      Boolean(t.representative_phone && t.representative_phone.toLowerCase().includes(term)) ||
      inMembers
    );
  }),
);

const totalPages = computed(() => Math.max(1, Math.ceil(filteredTickets.value.length / PAGE_SIZE)));
const safePage = computed(() => Math.min(currentPage.value, totalPages.value));
const paginatedTickets = computed(() => {
  const start = (safePage.value - 1) * PAGE_SIZE;
  return filteredTickets.value.slice(start, start + PAGE_SIZE);
});

const stats = computed(() => {
  const totalTickets = tickets.value.length;
  let totalPeople = 0;
  let attendedPeople = 0;
  let totalBenefitUnits = 0;
  let claimedBenefitUnits = 0;

  for (const t of tickets.value) {
    const members = t.participants ?? [];
    const headcount = Math.max(1, Number(t.participant_count ?? (members.length || 1)));
    totalPeople += headcount;

    if (members.length > 0) {
      attendedPeople += members.filter((m) => m.checkin_status === "attended").length;
    } else if (t.checkin_status === "attended") {
      attendedPeople += headcount;
    }

    for (const b of t.benefits) {
      const bTotal = Math.max(1, Number(b.total_qty ?? 1));
      const bClaimed =
        b.status === "claimed" && !b.claimed_qty
          ? bTotal
          : Math.min(bTotal, Math.max(0, Number(b.claimed_qty ?? 0)));
      totalBenefitUnits += bTotal;
      claimedBenefitUnits += bClaimed;
    }
  }

  return {
    totalTickets,
    totalPeople,
    attendedPeople,
    unattendedPeople: Math.max(0, totalPeople - attendedPeople),
    totalBenefitUnits,
    claimedBenefitUnits,
  };
});

function formatJamLokal(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTicketWhatsappUrl(t: TicketWithBenefits): string | null {
  if (t.representative_phone) return toWhatsappChatUrl(t.representative_phone);
  if (t.attendee_phone) return toWhatsappChatUrl(t.attendee_phone);
  return null;
}

function getTicketWhatsappShareUrl(t: TicketWithBenefits): string | null {
  const phone = t.representative_phone ?? t.attendee_phone;
  const ticketUrl = t.public_ticket_url?.trim();
  if (!phone || !ticketUrl) return null;
  const participantCount = Math.max(
    1,
    Number(t.participant_count ?? ((t.participants ?? []).length || 1)),
  );
  const message = buildTicketWhatsappMessage({
    attendeeName: t.representative_name?.trim() || t.attendee_name,
    eventTitle: props.eventTitle,
    ticketCode: t.ticket_code,
    ticketUrl,
    eventDate: props.eventDate,
    eventLocation: props.eventLocation,
    participantCount,
  });
  return toWhatsappMessageUrl(phone, message);
}

function salinLinkTiket(url: string): void {
  if (!import.meta.client || !navigator.clipboard) return;
  void navigator.clipboard.writeText(url).then(() => {
    copiedTicketLink.value = true;
    if (copiedLinkTimer) clearTimeout(copiedLinkTimer);
    copiedLinkTimer = setTimeout(() => {
      copiedTicketLink.value = false;
    }, 2200);
  });
}

function hasAnyCheckin(t: TicketWithBenefits): boolean {
  if (t.checkin_status === "attended") return true;
  return (t.participants ?? []).some((p) => p.checkin_status === "attended");
}

function getBenefitStats(b: TicketWithBenefits["benefits"][number]) {
  const totalQty = Math.max(1, Number(b.total_qty ?? 1));
  const claimedQty =
    b.status === "claimed" && !b.claimed_qty
      ? totalQty
      : Math.min(totalQty, Math.max(0, Number(b.claimed_qty ?? 0)));
  const done = b.status === "claimed" || claimedQty >= totalQty;
  return { totalQty, claimedQty, done };
}

async function bukaModalTiket(ticket: TicketWithBenefits): Promise<void> {
  const reqSeq = ++modalRequestSeq;
  selectedTicketId.value = ticket.id;
  loadingQr.value = true;
  qrDataUrl.value = null;
  previewPngUrls.value = null;
  try {
    const aset = await $fetch<{
      qrDataUrl: string;
      ticketImageUrl: string;
      ticketDownloadUrl: string;
    }>("/api/admin/tickets/preview-assets", {
      method: "POST",
      body: { ticketCode: ticket.ticket_code, ticketDesign: props.ticketDesign ?? "" },
    });
    if (reqSeq !== modalRequestSeq || selectedTicketId.value !== ticket.id) return;
    qrDataUrl.value = aset.qrDataUrl;
    previewPngUrls.value = {
      imageUrl: aset.ticketImageUrl,
      downloadUrl: aset.ticketDownloadUrl,
    };
  } catch (err) {
    if (reqSeq !== modalRequestSeq) return;
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal memuat pratinjau tiket.").message,
    };
  } finally {
    if (reqSeq === modalRequestSeq) {
      loadingQr.value = false;
    }
  }
}

function salinKode(code: string): void {
  if (!import.meta.client || !navigator.clipboard) return;
  void navigator.clipboard.writeText(code).then(() => {
    copiedCode.value = code;
    if (copiedTimer) clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      copiedCode.value = null;
    }, 2000);
  });
}

async function handleCheckin(ticketId: string): Promise<void> {
  pending.value = true;
  confirmUndoKey.value = null;
  try {
    const res = await $fetch<{ ok: boolean; message: string; checkinAt?: string }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/checkin`,
      { method: "POST" },
    );
    if (res.ok) {
      const nowIso = new Date().toISOString();
      localPatches.value = {
        ...localPatches.value,
        [ticketId]: {
          ...localPatches.value[ticketId],
          checkinState: { status: "attended", at: nowIso },
          memberStates: undefined,
        },
      };
      previewRev.value += 1;
      notif.value = { ok: true, message: res.message };
    } else {
      notif.value = { ok: false, message: res.message };
    }
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mengonfirmasi presensi. Silakan coba lagi.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleUndoCheckin(ticketId: string): Promise<void> {
  pending.value = true;
  confirmUndoKey.value = null;
  try {
    const res = await $fetch<{ ok: boolean; message: string }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/checkin`,
      { method: "DELETE" },
    );
    if (res.ok) {
      localPatches.value = {
        ...localPatches.value,
        [ticketId]: {
          ...localPatches.value[ticketId],
          checkinState: { status: "unattended" },
          memberStates: undefined,
        },
      };
      previewRev.value += 1;
      notif.value = { ok: true, message: res.message };
    } else {
      notif.value = { ok: false, message: res.message };
    }
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal membatalkan presensi. Silakan coba lagi.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleMemberCheckin(ticketId: string, participantId: string): Promise<void> {
  pending.value = true;
  confirmUndoKey.value = null;
  try {
    const res = await $fetch<{ ok: boolean; message: string; allAttended?: boolean }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/members/${encodeURIComponent(participantId)}/checkin`,
      { method: "POST" },
    );
    if (res.ok) {
      const nowIso = new Date().toISOString();
      const existing = localPatches.value[ticketId] ?? {};
      localPatches.value = {
        ...localPatches.value,
        [ticketId]: {
          ...existing,
          checkinState: res.allAttended
            ? { status: "attended", at: nowIso }
            : existing.checkinState?.status === "unattended"
              ? undefined
              : existing.checkinState,
          memberStates: {
            ...(existing.memberStates ?? {}),
            [participantId]: { status: "attended", at: nowIso },
          },
        },
      };
      previewRev.value += 1;
      notif.value = { ok: true, message: res.message };
    } else {
      notif.value = { ok: false, message: res.message };
    }
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mencatat presensi anggota.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleUndoMemberCheckin(ticketId: string, participantId: string): Promise<void> {
  pending.value = true;
  confirmUndoKey.value = null;
  try {
    const res = await $fetch<{ ok: boolean; message: string }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/members/${encodeURIComponent(participantId)}/checkin`,
      { method: "DELETE" },
    );
    if (res.ok) {
      const existing = localPatches.value[ticketId] ?? {};
      localPatches.value = {
        ...localPatches.value,
        [ticketId]: {
          ...existing,
          checkinState:
            existing.checkinState?.status === "attended" ? undefined : existing.checkinState,
          memberStates: {
            ...(existing.memberStates ?? {}),
            [participantId]: { status: "unattended" },
          },
        },
      };
      previewRev.value += 1;
      notif.value = { ok: true, message: res.message };
    } else {
      notif.value = { ok: false, message: res.message };
    }
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal membatalkan presensi anggota.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleClaimBenefit(
  ticketId: string,
  benefitKey: string,
  currentClaimed: number,
  totalQty: number,
  qty: number | "all" = 1,
): Promise<void> {
  pending.value = true;
  try {
    const res = await $fetch<{
      ok: boolean;
      message: string;
      claimedAt?: string;
      claimedQty?: number;
      totalQty?: number;
    }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/benefits/${encodeURIComponent(benefitKey)}/claim`,
      {
        method: "POST",
        body: { qty },
      },
    );
    if (res.ok) {
      const nowIso = new Date().toISOString();
      const nextClaimed =
        res.claimedQty ??
        (qty === "all" ? totalQty : Math.min(totalQty, currentClaimed + qty));
      const existing = localPatches.value[ticketId] ?? {};
      localPatches.value = {
        ...localPatches.value,
        [ticketId]: {
          ...existing,
          claimedBenefits: {
            ...(existing.claimedBenefits ?? {}),
            [benefitKey]: {
              claimedQty: nextClaimed,
              claimedAt: nowIso,
            },
          },
        },
      };
      previewRev.value += 1;
      notif.value = { ok: true, message: res.message };
    } else {
      notif.value = { ok: false, message: res.message };
    }
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal memproses penukaran kupon.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleUndoBenefit(
  ticketId: string,
  benefitKey: string,
  currentClaimed: number,
  totalQty: number,
  qty: number | "all" = 1,
): Promise<void> {
  pending.value = true;
  confirmUndoKey.value = null;
  try {
    const res = await $fetch<{
      ok: boolean;
      message: string;
      claimedQty?: number;
      totalQty?: number;
    }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/benefits/${encodeURIComponent(benefitKey)}/claim`,
      {
        method: "DELETE",
        body: { qty },
      },
    );
    if (res.ok) {
      const nextClaimed =
        res.claimedQty ??
        (qty === "all" ? 0 : Math.max(0, currentClaimed - qty));
      const existing = localPatches.value[ticketId] ?? {};
      localPatches.value = {
        ...localPatches.value,
        [ticketId]: {
          ...existing,
          claimedBenefits: {
            ...(existing.claimedBenefits ?? {}),
            [benefitKey]: {
              claimedQty: nextClaimed,
              claimedAt: nextClaimed > 0 ? new Date().toISOString() : null,
            },
          },
        },
      };
      previewRev.value += 1;
      notif.value = { ok: true, message: res.message };
    } else {
      notif.value = { ok: false, message: res.message };
    }
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal membatalkan penukaran kupon.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleKirimUlangEmail(ticketId: string): Promise<void> {
  pending.value = true;
  notif.value = null;
  try {
    const res = await $fetch<{ ok: boolean; message: string; emailSentAt?: string }>(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/resend-email`,
      { method: "POST" },
    );
    notif.value = res;
    const targetTicket = tickets.value.find((item) => item.id === ticketId);
    if (targetTicket) {
      const siblingIds = tickets.value
        .filter((item) => item.response_id === targetTicket.response_id)
        .map((item) => item.id);
      const nextPatches = { ...localPatches.value };
      for (const sid of siblingIds) {
        const current = tickets.value.find((item) => item.id === sid);
        const existing = nextPatches[sid] ?? {};
        if (res.ok) {
          nextPatches[sid] = {
            ...existing,
            emailStatus: "sent",
            emailSentAt: res.emailSentAt ?? new Date().toISOString(),
          };
        } else if (current?.email_status !== "sent") {
          nextPatches[sid] = {
            ...existing,
            emailStatus: "failed",
          };
        }
      }
      localPatches.value = nextPatches;
    }
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mengirim ulang email tiket.").message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleKirimUlangMassal(): Promise<void> {
  if (bulkResending.value) return;
  bulkResending.value = true;
  confirmBulkResend.value = false;
  notif.value = null;
  try {
    const res = await $fetch<{
      ok: boolean;
      message: string;
      sentCount: number;
      failedCount: number;
      remainingCount: number;
    }>(`/api/admin/events/${encodeURIComponent(props.eventId)}/tickets/resend-failed`, {
      method: "POST",
    });
    notif.value = { ok: res.ok, message: res.message };
    emit("refresh");
  } catch (err) {
    notif.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mengirim ulang email secara massal.").message,
    };
  } finally {
    bulkResending.value = false;
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Notifikasi feedback -->
    <div
      v-if="notif"
      :role="notif.ok ? 'status' : 'alert'"
      :class="
        cn(
          'flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium',
          notif.ok
            ? 'border-sage-300 bg-sage-100 text-sage-700'
            : 'border-danger-600/20 bg-danger-50 text-danger-700',
        )
      "
    >
      <div class="flex items-center gap-2">
        <UiIcon
          :name="notif.ok ? 'check' : 'alert'"
          :class="cn('size-4 shrink-0', notif.ok && 'text-sage-700')"
        />
        <span>{{ notif.message }}</span>
      </div>
      <button
        type="button"
        class="text-xs font-semibold underline underline-offset-4"
        @click="notif = null"
      >
        Tutup
      </button>
    </div>

    <!-- Kartu Ringkasan Statistik -->
    <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <div class="rounded-2xl border border-navy-200/80 bg-white p-4">
        <p class="text-xs font-medium tracking-wider text-navy-500 uppercase">Total Peserta</p>
        <p class="mt-1 text-2xl font-bold text-navy-950 tabular-nums">
          {{ stats.totalPeople }}
          <span
            v-if="stats.totalPeople !== stats.totalTickets"
            class="ml-1.5 text-xs font-normal text-navy-500"
          >
            ({{ stats.totalTickets }} tiket)
          </span>
        </p>
      </div>
      <div class="rounded-2xl border border-navy-200/80 bg-white p-4">
        <p class="text-xs font-medium tracking-wider text-sage-700 uppercase">Hadir (Check-in)</p>
        <p class="mt-1 text-2xl font-bold text-sage-700 tabular-nums">{{ stats.attendedPeople }}</p>
      </div>
      <div class="rounded-2xl border border-navy-200/80 bg-white p-4">
        <p class="text-xs font-medium tracking-wider text-amber-700 uppercase">Belum Hadir</p>
        <p class="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{{ stats.unattendedPeople }}</p>
      </div>
      <div class="rounded-2xl border border-navy-200/80 bg-white p-4">
        <p class="text-xs font-medium tracking-wider text-navy-500 uppercase">Kupon Ditukar</p>
        <p class="mt-1 text-2xl font-bold text-navy-950 tabular-nums">
          {{ stats.claimedBenefitUnits }}
          <span class="text-xs font-normal text-navy-400"> / {{ stats.totalBenefitUnits }}</span>
        </p>
      </div>
    </div>

    <!-- Bilah Pencarian & Filter -->
    <div class="flex flex-col gap-3 rounded-2xl border border-navy-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="relative max-w-md flex-1">
        <input
          v-model="search"
          type="text"
          placeholder="Cari kode tiket, perwakilan, anggota peserta, WA, atau email..."
          class="min-h-11 w-full rounded-full border border-navy-200 bg-navy-50/50 pr-4 pl-10 text-sm text-navy-950 placeholder:text-navy-400 focus:border-navy-950 focus:bg-white focus:ring-2 focus:ring-gold-200 focus:outline-none"
        >
        <UiIcon
          name="search"
          class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-navy-400"
        />
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-1 rounded-full bg-navy-100/70 p-1">
          <button
            v-for="f in FILTER_OPTIONS"
            :key="f.id"
            type="button"
            :class="
              cn(
                'pressable rounded-full px-3 py-1 text-xs font-medium transition-colors',
                filterStatus === f.id
                  ? 'bg-navy-950 text-white shadow-sm'
                  : 'text-navy-700 hover:bg-navy-200/60 hover:text-navy-950',
              )
            "
            @click="filterStatus = f.id"
          >
            {{ f.label }}
            <span
              v-if="f.id === 'email_unsent' && unsentEmailTicketCount > 0"
              :class="
                cn(
                  'ml-1 inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                  filterStatus === f.id
                    ? 'bg-gold-300 text-navy-950'
                    : 'bg-danger-50 text-danger-700 ring-1 ring-inset ring-danger-600/20',
                )
              "
            >
              {{ unsentEmailTicketCount }}
            </span>
          </button>
        </div>

        <template v-if="canAdminManage && unsentEmailResponseCount > 0">
          <div v-if="confirmBulkResend" class="flex flex-wrap items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1">
            <span class="text-xs font-medium text-amber-900">
              Kirim ke {{ unsentEmailResponseCount }} email?
            </span>
            <button
              type="button"
              :disabled="bulkResending"
              class="pressable rounded-full bg-navy-950 px-3 py-1 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
              @click="handleKirimUlangMassal"
            >
              Ya, Kirim
            </button>
            <button
              type="button"
              class="px-1.5 text-xs font-medium text-navy-700 underline underline-offset-2"
              @click="confirmBulkResend = false"
            >
              Batal
            </button>
          </div>
          <button
            v-else
            type="button"
            :disabled="bulkResending || pending"
            title="Kirim ulang E-Tiket ke semua peserta yang emailnya gagal atau belum terkirim"
            class="pressable inline-flex min-h-10 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            @click="confirmBulkResend = true"
          >
            <UiIcon name="mail" class="size-3.5" />
            {{
              bulkResending
                ? "Mengirim ulang..."
                : `Kirim Ulang Belum Terkirim (${unsentEmailResponseCount})`
            }}
          </button>
        </template>

        <button
          type="button"
          class="pressable inline-flex min-h-10 items-center gap-1.5 rounded-full border border-navy-200 bg-white px-3.5 text-xs font-semibold text-navy-800 hover:bg-navy-50"
          @click="emit('refresh')"
        >
          Muat Ulang
        </button>

        <template v-if="canAdminManage && tickets.length > 0">
          <a
            :href="csvPresensiBaseUrl"
            download
            title="Unduh rekap presensi & kupon untuk Google Sheets"
            class="pressable inline-flex min-h-10 items-center gap-1.5 rounded-full border border-navy-200 bg-white px-3.5 text-xs font-semibold text-navy-800 hover:bg-navy-50"
          >
            <UiIcon name="download" class="size-3.5" />
            CSV (Sheets)
          </a>
          <a
            :href="`${csvPresensiBaseUrl}?pemisah=titikkoma`"
            download
            title="Unduh rekap presensi & kupon untuk Excel lokal Indonesia"
            class="pressable inline-flex min-h-10 items-center gap-1.5 rounded-full border border-navy-200 bg-white px-3.5 text-xs font-semibold text-navy-800 hover:bg-navy-50"
          >
            <UiIcon name="download" class="size-3.5" />
            CSV (Excel)
          </a>
        </template>

        <NuxtLink
          :to="`/admin/kegiatan/${props.eventId}/scan`"
          class="pressable inline-flex min-h-10 items-center gap-2 rounded-full bg-navy-950 px-4 text-sm font-medium text-white shadow-sm hover:bg-navy-900"
        >
          <UiIcon name="ticket" class="size-4" />
          Buka Pemindai Tiket
        </NuxtLink>
      </div>
    </div>

    <!-- Tabel Tiket -->
    <div
      v-if="filteredTickets.length === 0"
      class="rounded-2xl border border-dashed border-navy-300 bg-white p-12 text-center"
    >
      <UiIcon name="users" class="mx-auto size-10 text-navy-300" />
      <h3 class="mt-3 text-base font-semibold text-navy-950">Tidak ada tiket yang cocok</h3>
      <p class="mt-1 text-sm text-navy-600">
        {{
          search.trim()
            ? "Coba ubah kata kunci pencarian Anda."
            : "Belum ada tiket yang diterbitkan untuk kegiatan ini."
        }}
      </p>
    </div>

    <div
      v-else
      class="overflow-hidden rounded-2xl border border-navy-200/80 bg-white shadow-sm"
    >
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm text-navy-900">
          <thead class="border-b border-navy-200 bg-navy-50/75 text-xs font-semibold tracking-wider text-navy-600 uppercase">
            <tr>
              <th scope="col" class="px-5 py-3.5">Kode Tiket</th>
              <th scope="col" class="px-5 py-3.5">Perwakilan &amp; Daftar Peserta</th>
              <th scope="col" class="px-5 py-3.5">Presensi</th>
              <th scope="col" class="px-5 py-3.5">Status Kupon</th>
              <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-navy-100">
            <tr
              v-for="t in paginatedTickets"
              :key="t.id"
              class="align-top transition-colors hover:bg-navy-50/50"
            >
              <td class="px-5 py-4 font-mono font-medium whitespace-nowrap text-navy-950">
                <div class="flex items-center gap-2">
                  <span class="rounded bg-navy-100 px-2 py-1 text-xs">{{ t.ticket_code }}</span>
                  <button
                    type="button"
                    title="Salin kode tiket"
                    class="text-navy-400 hover:text-navy-700"
                    @click="salinKode(t.ticket_code)"
                  >
                    <UiIcon name="copy" class="size-3.5" />
                  </button>
                  <span v-if="copiedCode === t.ticket_code" class="text-[10px] text-sage-700">
                    Tersalin
                  </span>
                </div>
              </td>

              <td class="px-5 py-4">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="font-semibold text-navy-950">{{ t.attendee_name }}</p>
                  <span
                    v-if="Math.max(1, Number(t.participant_count ?? ((t.participants ?? []).length || 1))) > 1"
                    class="rounded-full border border-navy-950 bg-gold-200 px-2 py-0.5 text-[10px] font-extrabold text-navy-950"
                  >
                    {{ Math.max(1, Number(t.participant_count ?? ((t.participants ?? []).length || 1))) }} Peserta
                  </span>
                </div>

                <div class="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-navy-500">
                  <span>{{ t.attendee_email ?? "Tanpa email" }}</span>
                  <span
                    v-if="t.attendee_email"
                    :class="
                      cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        getEmailStatusMeta(t.email_status).badgeClass,
                      )
                    "
                  >
                    {{ getEmailStatusMeta(t.email_status).label }}
                  </span>
                  <span
                    v-if="
                      t.representative_name &&
                      t.representative_name.toLowerCase() !== t.attendee_name.toLowerCase()
                    "
                  >
                    PJ: {{ t.representative_name }}
                  </span>
                  <a
                    v-if="getTicketWhatsappUrl(t)"
                    :href="getTicketWhatsappUrl(t)!"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 font-semibold text-sage-700 hover:underline"
                  >
                    <UiIcon name="chat" class="size-3" />
                    WA: {{ t.representative_phone ?? t.attendee_phone }}
                  </a>
                </div>

                <div
                  v-if="(t.participants ?? []).length > 0"
                  class="mt-2 rounded-xl border border-navy-200/70 bg-ivory-50 px-3 py-2 text-xs"
                >
                  <p class="text-[10px] font-bold tracking-wider text-navy-500 uppercase">
                    Anggota Rombongan ({{ (t.participants ?? []).length }} Orang):
                  </p>
                  <ol class="mt-1 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
                    <li
                      v-for="(m, idx) in t.participants ?? []"
                      :key="m.id"
                      class="truncate text-navy-800"
                    >
                      <span class="font-mono text-[11px] text-navy-400">{{ idx + 1 }}.</span>
                      {{ " " }}
                      <span class="font-medium text-navy-950">{{ m.participant_name }}</span>
                      <span v-if="m.participant_note" class="text-navy-500">
                        ({{ m.participant_note }})
                      </span>
                      <span
                        v-if="m.checkin_status === 'attended'"
                        class="ml-1 text-[10px] font-bold text-sage-700"
                      >
                        [Hadir]
                      </span>
                    </li>
                  </ol>
                </div>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  v-if="t.checkin_status === 'attended'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-2.5 py-1 text-xs font-semibold text-sage-700"
                >
                  <UiIcon name="check" class="size-3" />
                  Hadir
                </span>
                <span
                  v-else-if="
                    (t.participants ?? []).length > 0 &&
                    (t.participants ?? []).filter((m) => m.checkin_status === 'attended').length > 0
                  "
                  class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 tabular-nums"
                >
                  Sebagian ({{
                    (t.participants ?? []).filter((m) => m.checkin_status === "attended").length
                  }}/{{ (t.participants ?? []).length }})
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800"
                >
                  Belum Hadir
                </span>
                <p v-if="t.checkin_at" class="mt-0.5 text-[11px] text-navy-400 tabular-nums">
                  {{ formatJamLokal(t.checkin_at) }}
                  {{ t.checked_in_by_name ? ` oleh ${t.checked_in_by_name}` : "" }}
                </p>
              </td>

              <td class="px-5 py-4">
                <span v-if="t.benefits.length === 0" class="text-xs text-navy-400">
                  Tanpa kupon
                </span>
                <div v-else class="flex flex-wrap gap-1.5">
                  <span
                    v-for="b in t.benefits"
                    :key="b.id"
                    :class="
                      cn(
                        'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums',
                        getBenefitStats(b).done
                          ? 'bg-sage-100/70 text-sage-700 ring-1 ring-inset ring-sage-300'
                          : 'bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200',
                      )
                    "
                  >
                    {{ b.benefit_name }}:
                    {{
                      getBenefitStats(b).totalQty > 1
                        ? `${getBenefitStats(b).claimedQty}/${getBenefitStats(b).totalQty}`
                        : getBenefitStats(b).done
                          ? "Ditukar"
                          : "Belum"
                    }}
                  </span>
                </div>
              </td>

              <td class="px-5 py-4 text-right whitespace-nowrap">
                <div class="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    class="pressable inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-navy-800 ring-1 ring-inset ring-navy-300 hover:bg-navy-50 hover:text-navy-950"
                    @click="bukaModalTiket(t)"
                  >
                    <UiIcon name="eye" class="size-3.5" />
                    Lihat Tiket
                  </button>

                  <a
                    v-if="getTicketWhatsappShareUrl(t)"
                    :href="getTicketWhatsappShareUrl(t)!"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Kirim tautan E-Tiket lewat WhatsApp"
                    class="pressable inline-flex items-center gap-1 rounded-full bg-sage-100 px-2.5 py-1.5 text-xs font-semibold text-sage-700 ring-1 ring-inset ring-sage-300 hover:bg-sage-200/70"
                  >
                    <UiIcon name="chat" class="size-3.5" />
                    Kirim WA
                  </a>

                  <button
                    v-if="canAdminManage && t.attendee_email"
                    type="button"
                    :disabled="pending || bulkResending"
                    title="Kirim ulang tiket ke email peserta"
                    class="pressable inline-flex size-8 items-center justify-center rounded-full text-navy-600 ring-1 ring-inset ring-navy-300 hover:bg-navy-50 hover:text-navy-950 disabled:opacity-50"
                    @click="handleKirimUlangEmail(t.id)"
                  >
                    <UiIcon name="mail" class="size-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="totalPages > 1"
        class="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 bg-ivory-50/70 px-5 py-3 text-xs text-navy-600"
      >
        <span class="tabular-nums">
          Menampilkan {{ (safePage - 1) * PAGE_SIZE + 1 }}-{{
            Math.min(safePage * PAGE_SIZE, filteredTickets.length)
          }}
          dari {{ filteredTickets.length }} tiket
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="safePage <= 1"
            class="min-h-9 rounded-full border border-navy-200 bg-white px-3.5 font-semibold text-navy-800 hover:bg-navy-50 disabled:opacity-40"
            @click="currentPage = Math.max(1, safePage - 1)"
          >
            Sebelumnya
          </button>
          <span class="font-semibold text-navy-950 tabular-nums">
            Hal. {{ safePage }} / {{ totalPages }}
          </span>
          <button
            type="button"
            :disabled="safePage >= totalPages"
            class="min-h-9 rounded-full border border-navy-200 bg-white px-3.5 font-semibold text-navy-800 hover:bg-navy-50 disabled:opacity-40"
            @click="currentPage = Math.min(totalPages, safePage + 1)"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Tiket Cadangan Server -->
    <Teleport to="body">
      <div
        v-if="selectedTicket"
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-modal-tiket"
        class="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
        @click="$event.target === $event.currentTarget && (selectedTicketId = null)"
      >
        <div class="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-ivory-100 p-5 shadow-2xl sm:p-7">
          <div class="flex items-center justify-between border-b border-navy-200/80 pb-4 print:hidden">
            <div>
              <h3 id="judul-modal-tiket" class="text-lg font-bold text-navy-950">
                Tiket Cadangan Server
              </h3>
              <p class="text-xs text-navy-600">
                Digunakan bila E-Tiket peserta hilang atau perlu diunduh/dicetak ulang oleh panitia.
              </p>
            </div>
            <button
              type="button"
              class="rounded-full p-2 text-navy-500 hover:bg-white hover:text-navy-950"
              @click="selectedTicketId = null"
            >
              <span class="sr-only">Tutup modal</span>
              <UiIcon name="close" class="size-5" />
            </button>
          </div>

          <div class="mt-6 space-y-6">
            <div
              v-if="loadingQr || !qrDataUrl"
              class="flex h-64 items-center justify-center rounded-2xl bg-white"
            >
              <p class="text-sm font-medium text-navy-600">Menghasilkan kode QR tiket&hellip;</p>
            </div>

            <div v-else class="flex flex-col items-center">
              <TiketKartuETiket
                :ticket-code="selectedTicket.ticket_code"
                :ticket-design="props.ticketDesign"
                :attendee-name="selectedTicket.attendee_name"
                :attendee-email="selectedTicket.attendee_email"
                :attendee-phone="selectedTicket.attendee_phone"
                :attendee-org="selectedTicket.attendee_org"
                :representative-name="selectedTicket.representative_name"
                :representative-phone="selectedTicket.representative_phone"
                :participant-count="Math.max(1, Number(selectedTicket.participant_count ?? 1))"
                :participants="
                  (selectedTicket.participants ?? []).map((p) => ({
                    name: p.participant_name,
                    note: p.participant_note,
                    checkinStatus: p.checkin_status,
                  }))
                "
                :event-title="props.eventTitle"
                :event-summary="props.eventSummary"
                :event-date="props.eventDate"
                :start-at="props.startAt"
                :end-at="props.endAt"
                :event-location="props.eventLocation"
                :banner-url="props.bannerUrl"
                :ticket-image-url="
                  previewPngUrls ? `${previewPngUrls.imageUrl}&rev=${previewRev}` : null
                "
                :checkin-status="selectedTicket.checkin_status"
                :benefits="
                  selectedTicket.benefits.map((b) => ({
                    key: b.benefit_key,
                    name: b.benefit_name,
                    totalQty: Math.max(1, Number(b.total_qty ?? 1)),
                    claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
                    status: b.status,
                  }))
                "
                :qr-data-url="qrDataUrl"
              >
                <template #aksiTambahan>
                  <TiketAksiUnduhTiket
                    :ticket-code="selectedTicket.ticket_code"
                    :ticket-design="props.ticketDesign"
                    :attendee-name="selectedTicket.attendee_name"
                    :attendee-email="selectedTicket.attendee_email"
                    :attendee-phone="selectedTicket.attendee_phone"
                    :attendee-org="selectedTicket.attendee_org"
                    :representative-name="selectedTicket.representative_name"
                    :representative-phone="selectedTicket.representative_phone"
                    :participant-count="Math.max(1, Number(selectedTicket.participant_count ?? 1))"
                    :participants="
                      (selectedTicket.participants ?? []).map((p) => ({
                        name: p.participant_name,
                        note: p.participant_note,
                        checkinStatus: p.checkin_status,
                      }))
                    "
                    :event-title="props.eventTitle"
                    :event-summary="props.eventSummary"
                    :event-date="props.eventDate"
                    :start-at="props.startAt"
                    :end-at="props.endAt"
                    :event-location="props.eventLocation"
                    :banner-url="props.bannerUrl"
                    :ticket-download-url="
                      previewPngUrls ? `${previewPngUrls.downloadUrl}&rev=${previewRev}` : null
                    "
                    :checkin-status="selectedTicket.checkin_status"
                    :benefits="
                      selectedTicket.benefits.map((b) => ({
                        key: b.benefit_key,
                        name: b.benefit_name,
                        totalQty: Math.max(1, Number(b.total_qty ?? 1)),
                        claimedQty: Math.max(0, Number(b.claimed_qty ?? 0)),
                        status: b.status,
                      }))
                    "
                    :qr-data-url="qrDataUrl"
                  />
                </template>
              </TiketKartuETiket>
            </div>

            <!-- Tombol Aksi Cepat Panitia -->
            <div class="space-y-4 rounded-2xl border border-navy-200/80 bg-white p-4 print:hidden">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs font-semibold tracking-wider text-navy-600 uppercase">
                  Aksi Panitia Langsung
                </p>
                <span
                  v-if="selectedTicket.attendee_email"
                  :class="
                    cn(
                      'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                      getEmailStatusMeta(selectedTicket.email_status).badgeClass,
                    )
                  "
                >
                  {{ getEmailStatusMeta(selectedTicket.email_status).label }}
                  <template v-if="selectedTicket.email_status === 'sent' && selectedTicket.email_sent_at">
                    ({{ formatJamLokal(selectedTicket.email_sent_at) }} WIB)
                  </template>
                </span>
              </div>

              <div
                v-if="(selectedTicket.participants ?? []).length > 0"
                class="space-y-2 rounded-xl border border-navy-100 bg-ivory-50 p-3"
              >
                <p class="text-xs font-bold text-navy-800">Presensi Anggota Rombongan</p>
                <ul class="divide-y divide-navy-100 text-xs">
                  <li
                    v-for="(member, idx) in selectedTicket.participants ?? []"
                    :key="member.id"
                    class="flex items-center justify-between gap-2 py-2"
                  >
                    <span class="font-medium text-navy-900">
                      {{ idx + 1 }}. {{ member.participant_name }}
                      {{ member.participant_note ? ` (${member.participant_note})` : "" }}
                    </span>
                    <div v-if="member.checkin_status === 'attended'" class="flex items-center gap-2">
                      <span class="rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-bold text-sage-700">
                        Sudah Hadir
                      </span>
                      <template v-if="canAdminManage">
                        <template v-if="confirmUndoKey === `member:${member.id}`">
                          <button
                            type="button"
                            :disabled="pending"
                            class="pressable rounded-full bg-danger-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                            @click="handleUndoMemberCheckin(selectedTicket.id, member.id)"
                          >
                            Ya, Batalkan
                          </button>
                          <button
                            type="button"
                            class="text-[11px] font-medium text-navy-600 underline underline-offset-2"
                            @click="confirmUndoKey = null"
                          >
                            Batal
                          </button>
                        </template>
                        <button
                          v-else
                          type="button"
                          :disabled="pending"
                          class="pressable inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-danger-700 ring-1 ring-inset ring-danger-600/25 hover:bg-danger-50 disabled:opacity-50"
                          @click="confirmUndoKey = `member:${member.id}`"
                        >
                          <UiIcon name="undo" class="size-3" />
                          Batalkan
                        </button>
                      </template>
                    </div>
                    <UiButton
                      v-else
                      type="button"
                      size="sm"
                      variant="secondary"
                      :disabled="pending"
                      @click="handleMemberCheckin(selectedTicket.id, member.id)"
                    >
                      Hadir
                    </UiButton>
                  </li>
                </ul>
              </div>

              <div class="flex flex-wrap gap-2">
                <UiButton
                  v-if="
                    selectedTicket.checkin_status === 'unattended' ||
                    (selectedTicket.participants ?? []).some(
                      (p) => p.checkin_status === 'unattended',
                    )
                  "
                  type="button"
                  size="sm"
                  :disabled="pending"
                  @click="handleCheckin(selectedTicket.id)"
                >
                  <UiIcon name="check" class="size-4" />
                  {{
                    (selectedTicket.participants ?? []).length > 1
                      ? "Hadir Semua Rombongan"
                      : "Konfirmasi Presensi (Check-in)"
                  }}
                </UiButton>
                <span
                  v-else
                  class="inline-flex items-center gap-1 rounded-full bg-sage-100 px-3 py-1.5 text-xs font-semibold text-sage-700"
                >
                  <UiIcon name="check" class="size-3.5" />
                  Sudah Check-in Lengkap
                </span>

                <template v-if="canAdminManage && hasAnyCheckin(selectedTicket)">
                  <template v-if="confirmUndoKey === `ticket:${selectedTicket.id}`">
                    <UiButton
                      type="button"
                      variant="danger"
                      size="sm"
                      :disabled="pending"
                      @click="handleUndoCheckin(selectedTicket.id)"
                    >
                      <UiIcon name="undo" class="size-4" />
                      Ya, Batalkan Presensi
                    </UiButton>
                    <UiButton
                      type="button"
                      variant="ghost"
                      size="sm"
                      @click="confirmUndoKey = null"
                    >
                      Tidak Jadi
                    </UiButton>
                  </template>
                  <UiButton
                    v-else
                    type="button"
                    variant="secondary"
                    size="sm"
                    :disabled="pending"
                    @click="confirmUndoKey = `ticket:${selectedTicket.id}`"
                  >
                    <UiIcon name="undo" class="size-4 text-danger-700" />
                    Batalkan Presensi
                  </UiButton>
                </template>

                <div
                  v-for="b in selectedTicket.benefits"
                  :key="b.id"
                  class="inline-flex flex-wrap items-center gap-1.5"
                >
                  <UiButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    :disabled="getBenefitStats(b).done || pending"
                    @click="
                      handleClaimBenefit(
                        selectedTicket.id,
                        b.benefit_key,
                        getBenefitStats(b).claimedQty,
                        getBenefitStats(b).totalQty,
                        1,
                      )
                    "
                  >
                    {{
                      getBenefitStats(b).done
                        ? `${b.benefit_name} (${
                            getBenefitStats(b).totalQty > 1
                              ? `${getBenefitStats(b).totalQty}/${getBenefitStats(b).totalQty}`
                              : "Sudah Ditukar"
                          })`
                        : getBenefitStats(b).totalQty > 1
                          ? `+1 Tukar ${b.benefit_name} (${getBenefitStats(b).claimedQty}/${getBenefitStats(b).totalQty})`
                          : `Tukar ${b.benefit_name}`
                    }}
                  </UiButton>

                  <template v-if="canAdminManage && getBenefitStats(b).claimedQty > 0">
                    <template v-if="confirmUndoKey === `benefit:${b.benefit_key}`">
                      <button
                        type="button"
                        :disabled="pending"
                        class="pressable rounded-full bg-danger-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                        @click="
                          handleUndoBenefit(
                            selectedTicket.id,
                            b.benefit_key,
                            getBenefitStats(b).claimedQty,
                            getBenefitStats(b).totalQty,
                            1,
                          )
                        "
                      >
                        Ya, -1
                      </button>
                      <button
                        type="button"
                        class="text-xs font-medium text-navy-600 underline underline-offset-2"
                        @click="confirmUndoKey = null"
                      >
                        Batal
                      </button>
                    </template>
                    <button
                      v-else
                      type="button"
                      :disabled="pending"
                      :title="`Batalkan 1 penukaran ${b.benefit_name}`"
                      class="pressable inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-inset ring-danger-600/25 hover:bg-danger-50 disabled:opacity-50"
                      @click="confirmUndoKey = `benefit:${b.benefit_key}`"
                    >
                      <UiIcon name="undo" class="size-3.5" />
                      -1
                    </button>
                  </template>
                </div>

                <a
                  v-if="getTicketWhatsappShareUrl(selectedTicket)"
                  :href="getTicketWhatsappShareUrl(selectedTicket)!"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="pressable inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3.5 py-2 text-sm font-medium text-sage-700 ring-1 ring-inset ring-sage-300 hover:bg-sage-200/70"
                >
                  <UiIcon name="chat" class="size-4" />
                  Kirim Link via WA
                </a>

                <UiButton
                  v-if="selectedTicket.public_ticket_url"
                  type="button"
                  variant="ghost"
                  size="sm"
                  @click="salinLinkTiket(selectedTicket.public_ticket_url)"
                >
                  <UiIcon name="copy" class="size-4" />
                  {{ copiedTicketLink ? "Tautan Tersalin" : "Salin Link Tiket" }}
                </UiButton>

                <UiButton
                  v-if="canAdminManage && selectedTicket.attendee_email"
                  type="button"
                  variant="ghost"
                  size="sm"
                  :disabled="pending || bulkResending"
                  @click="handleKirimUlangEmail(selectedTicket.id)"
                >
                  <UiIcon name="mail" class="size-4" />
                  Kirim Ulang Email
                </UiButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
