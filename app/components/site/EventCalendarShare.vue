<!-- File: app/components/site/EventCalendarShare.vue -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";

import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  icsFileName,
  type CalendarEventInput,
} from "#shared/utils/calendar";

const props = withDefaults(
  defineProps<{
    title: string;
    slug?: string;
    startAt?: string | null;
    endAt?: string | null;
    location?: string | null;
    description?: string | null;
    shareUrl?: string | null;
    heading?: string;
  }>(),
  {
    slug: undefined,
    startAt: null,
    endAt: null,
    location: null,
    description: null,
    shareUrl: null,
    heading: "Simpan & bagikan",
  },
);

const shareStatus = ref<"idle" | "copied" | "shared" | "error">("idle");
let resetTimer: ReturnType<typeof setTimeout> | null = null;

const resolvedUrl = computed(() => {
  if (props.shareUrl?.trim()) return props.shareUrl.trim();
  if (import.meta.client) return window.location.href;
  return "";
});

const calendarInput = computed<CalendarEventInput>(() => ({
  title: props.title,
  startAt: props.startAt,
  endAt: props.endAt,
  location: props.location,
  description: props.description,
  url: resolvedUrl.value || null,
}));

const googleCalendarUrl = computed(() => buildGoogleCalendarUrl(calendarInput.value));
const hasSchedule = computed(() => Boolean(googleCalendarUrl.value));

function setTemporaryStatus(next: "copied" | "shared" | "error") {
  shareStatus.value = next;
  if (resetTimer) clearTimeout(resetTimer);
  resetTimer = setTimeout(() => {
    shareStatus.value = "idle";
  }, 2400);
}

onBeforeUnmount(() => {
  if (resetTimer) {
    clearTimeout(resetTimer);
    resetTimer = null;
  }
});

function unduhIcs() {
  if (!import.meta.client) return;
  const content = buildIcsContent(calendarInput.value, {
    uid: props.slug || props.title,
  });
  if (!content) return;

  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = icsFileName(props.slug || props.title);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

async function salinTautan(url: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      // Lanjut ke fallback execCommand untuk WebView
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = url;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

async function bagikanKegiatan() {
  if (!import.meta.client) return;
  const url = resolvedUrl.value || window.location.href;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: props.title,
        text: props.description?.trim() || `Info kegiatan Rohkris: ${props.title}`,
        url,
      });
      setTemporaryStatus("shared");
      return;
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        return;
      }
      // Jika Web Share gagal karena pembatasan browser, jatuh ke salin tautan
    }
  }

  const copied = await salinTautan(url);
  setTemporaryStatus(copied ? "copied" : "error");
}
</script>

<template>
  <div class="space-y-2.5">
    <p class="text-xs font-semibold text-navy-500">
      {{ props.heading }}
    </p>
    <div class="flex flex-wrap gap-2">
      <a
        v-if="hasSchedule && googleCalendarUrl"
        :href="googleCalendarUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="pressable inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:ring-navy-300"
      >
        <UiIcon name="calendar" class="size-3.5 text-navy-600" />
        Google Calendar
      </a>

      <button
        v-if="hasSchedule"
        type="button"
        class="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:ring-navy-300"
        @click="unduhIcs"
      >
        <UiIcon name="download" class="size-3.5 text-navy-600" />
        Unduh .ics
      </button>

      <button
        type="button"
        class="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:ring-navy-300"
        @click="bagikanKegiatan"
      >
        <UiIcon :name="shareStatus === 'copied' || shareStatus === 'shared' ? 'check' : 'share'" class="size-3.5 text-navy-600" />
        <span>
          {{
            shareStatus === "copied"
              ? "Tautan disalin"
              : shareStatus === "shared"
                ? "Dibagikan"
                : "Bagikan"
          }}
        </span>
      </button>
    </div>
    <p v-if="shareStatus === 'error'" role="alert" class="text-xs text-danger-700">
      Gagal menyalin tautan otomatis. Silakan salin alamat halaman dari bilah browser.
    </p>
  </div>
</template>
