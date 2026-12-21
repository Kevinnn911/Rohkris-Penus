<!-- File: app/components/ui/Icon.vue -->
<script setup lang="ts">
import type { ClassValue } from "clsx";
import { computed, useAttrs } from "vue";

import type { UiIconName } from "#shared/types/ui";
import { cn } from "#shared/utils/cn";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    name: UiIconName;
    strokeWidth?: number | string;
  }>(),
  {
    strokeWidth: 1.75,
  },
);

const attrs = useAttrs();

const svgClass = computed(() => {
  const incoming = cn(attrs.class as ClassValue).trim();
  if (!incoming) return "size-5";
  return /\b(?:size-|w-|h-)/.test(incoming) ? incoming : `size-5 ${incoming}`;
});

const restAttrs = computed(() => {
  const { class: _class, ...rest } = attrs;
  return rest;
});
</script>

<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="props.strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    :class="svgClass"
    v-bind="restAttrs"
  >
    <path v-if="props.name === 'arrow-right'" d="M5 12h14M13 6l6 6-6 6" />
    <path v-else-if="props.name === 'arrow-up-right'" d="M7 17 17 7M8 7h9v9" />
    <template v-else-if="props.name === 'calendar'">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </template>
    <template v-else-if="props.name === 'clock'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </template>
    <template v-else-if="props.name === 'map-pin'">
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </template>
    <path v-else-if="props.name === 'cross'" d="M12 3v18M6.5 8.5h11" />
    <template v-else-if="props.name === 'users'">
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5" />
      <path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.8c1.9.7 3.2 2.5 3.5 5.2" />
    </template>
    <path
      v-else-if="props.name === 'heart'"
      d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"
    />
    <template v-else-if="props.name === 'book'">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5M12 6.5v7M9.5 9h5" />
    </template>
    <template v-else-if="props.name === 'image'">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m20.5 16-4.8-4.8L6 19.5" />
    </template>
    <template v-else-if="props.name === 'newspaper'">
      <path d="M5 4.5h12.5v15H6.5A2.5 2.5 0 0 1 4 17V8h1.5" />
      <path d="M17.5 8H20v9a2.5 2.5 0 0 1-2.5 2.5M8.5 8.5h5.5M8.5 12h5.5M8.5 15.5H12" />
    </template>
    <template v-else-if="props.name === 'megaphone'">
      <path d="M4 10v4a1.5 1.5 0 0 0 1.5 1.5H7l5 4V4.5l-5 4H5.5A1.5 1.5 0 0 0 4 10Z" />
      <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
    </template>
    <template v-else-if="props.name === 'mail'">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
    </template>
    <path
      v-else-if="props.name === 'phone'"
      d="M5 4h3.5l1.5 4-2 1.2a11 11 0 0 0 6.8 6.8L16 14l4 1.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z"
    />
    <template v-else-if="props.name === 'alert'">
      <path d="M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4M12 17h.01" />
    </template>
    <template v-else-if="props.name === 'database'">
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.5" />
      <path
        d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"
      />
    </template>
    <path v-else-if="props.name === 'menu'" d="M4 7h16M4 12h16M4 17h10" />
    <path v-else-if="props.name === 'close'" d="M6 6l12 12M18 6 6 18" />
    <template v-else-if="props.name === 'dove'">
      <path
        d="M3 14.5c3.5.5 6-.5 8-3 1.5-2 2-4.5 5-5.5a3 3 0 0 1 3.8 1.5L21.5 8l-1.7.8c-.3 4.6-3.6 8.7-9.3 9.2L7 21l.5-3.5c-2 0-3.7-1.2-4.5-3Z"
      />
      <path d="M11 11.5c-1.5-2-1.5-4.5 0-7 1 2.2 2.3 3.3 4 4" />
    </template>
    <path
      v-else-if="props.name === 'external'"
      d="M14 4h6v6M20 4l-8.5 8.5M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"
    />
    <template v-else-if="props.name === 'instagram'">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.2 6.8h.01" />
    </template>
    <template v-else-if="props.name === 'youtube'">
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10.5 9.5 4 2.5-4 2.5v-5Z" />
    </template>
    <template v-else-if="props.name === 'music'">
      <path d="M9 18V5.5l10-2V16" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
    </template>
    <path v-else-if="props.name === 'chat'" d="M4 19.5 5.3 16A8 8 0 1 1 8 18.7L4 19.5Z" />
    <path v-else-if="props.name === 'chevron-left'" d="m15 5-7 7 7 7" />
    <path v-else-if="props.name === 'chevron-right'" d="m9 5 7 7-7 7" />
    <path v-else-if="props.name === 'arrow-left'" d="M19 12H5M11 6l-6 6 6 6" />
    <path v-else-if="props.name === 'check'" d="m5 12.5 4.5 4.5L19 7.5" />
    <template v-else-if="props.name === 'info'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </template>
    <path v-else-if="props.name === 'plus'" d="M12 5v14M5 12h14" />
    <template v-else-if="props.name === 'edit'">
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m14 8 3 3" />
    </template>
    <path
      v-else-if="props.name === 'trash'"
      d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"
    />
    <template v-else-if="props.name === 'eye'">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </template>
    <template v-else-if="props.name === 'lock'">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </template>
    <template v-else-if="props.name === 'shield'">
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.1 7.5 9.5 4.3-1.4 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m9 12 2 2 4-4" />
    </template>
    <path
      v-else-if="props.name === 'logout'"
      d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16l-4-4 4-4M6 12h10"
    />
    <template v-else-if="props.name === 'settings'">
      <circle cx="12" cy="12" r="3" />
      <path
        d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"
      />
    </template>
    <template v-else-if="props.name === 'grid'">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </template>
    <template v-else-if="props.name === 'search'">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </template>
    <path v-else-if="props.name === 'filter'" d="M4 6h16M7 12h10M10 18h4" />
    <template v-else-if="props.name === 'sliders'">
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="9" cy="6" r="2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="2" fill="currentColor" stroke="none" />
      <circle cx="11" cy="18" r="2" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="props.name === 'tag'">
      <path
        d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a1 1 0 0 1 .7.3l7.4 7.4a1.5 1.5 0 0 1 0 2.1l-7.2 7.2a1.5 1.5 0 0 1-2.1 0l-7.6-7.6a.9.9 0 0 1-.3-.3Z"
      />
      <circle cx="8.5" cy="8.5" r="1.5" />
    </template>
    <template v-else-if="props.name === 'wallet'">
      <path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4H5.5A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
      <path d="M3 6.5A2.5 2.5 0 0 0 5.5 9H20v6h-4a3 3 0 0 1 0-6" />
    </template>
    <path
      v-else-if="props.name === 'shirt'"
      d="M9 3.5 4 6l-1.5 4.5L6 12v8.5h12V12l3.5-1.5L20 6l-5-2.5a3 3 0 0 1-6 0Z"
    />
    <template v-else-if="props.name === 'globe'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.3 3.5 5.2 3.5 8.5s-1.2 6.2-3.5 8.5c-2.3-2.3-3.5-5.2-3.5-8.5S9.7 5.8 12 3.5Z" />
    </template>
    <template v-else-if="props.name === 'file'">
      <path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8L14 3.5Z" />
      <path d="M14 3.5V8h4.5M9 13h6M9 16.5h4" />
    </template>
    <path v-else-if="props.name === 'download'" d="M12 4v11M7 10.5l5 5 5-5M4.5 19.5h15" />
    <path v-else-if="props.name === 'upload'" d="M12 16V5M7 9.5l5-5 5 5M4.5 19.5h15" />
    <path
      v-else-if="props.name === 'home'"
      d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15V15h-6v5.5H5.5A1.5 1.5 0 0 1 4 19v-8.5Z"
    />
    <template v-else-if="props.name === 'church'">
      <path d="M12 2.5v4M10.3 4.2h3.4" />
      <path d="m7 11 5-4.5 5 4.5" />
      <path d="M7.5 10.5V21h9V10.5" />
      <path d="M3 21v-6l4.5-3M21 21v-6l-4.5-3M2 21h20" />
      <path d="M10.5 21v-3.5a1.5 1.5 0 0 1 3 0V21M12 11.5v2" />
    </template>
    <path
      v-else-if="props.name === 'star'"
      d="m12 3 2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.5l-5.3 2.9 1.1-6-4.4-4.1 6-.8L12 3Z"
    />
    <template v-else-if="props.name === 'tree'">
      <path d="M12 2.5 13 4.6l2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3L12 2.5Z" />
      <path d="M12 8.5 7.5 13h2.5l-4 4.5h12l-4-4.5h2.5L12 8.5Z" />
      <path d="M12 17.5V21M9 21h6" />
    </template>
    <template v-else-if="props.name === 'sunrise'">
      <path d="M12 3v9M9.5 5.5h5" />
      <path d="M5 17a7 7 0 0 1 14 0" />
      <path d="M2 17h3M19 17h3M4.5 10.5l1.6 1.2M19.5 10.5l-1.6 1.2M3 21h18" />
    </template>
    <template v-else-if="props.name === 'mountain'">
      <path d="m2.5 20 6.5-11 3.5 6 2.5-4 6.5 9h-19Z" />
      <path d="m7.2 11.2 1.8 1.3 1.6-1.4M17 5.5a2 2 0 1 0 0-.01" />
    </template>
    <template v-else-if="props.name === 'tent'">
      <path d="M12 4 3 20h18L12 4Z" />
      <path d="M12 4v16M9.5 20 12 14l2.5 6M10.5 2.5 12 4l1.5-1.5" />
    </template>
    <template v-else-if="props.name === 'hand-heart'">
      <path d="M12 10.5S8 8.1 8 5.5A2.2 2.2 0 0 1 12 4.3a2.2 2.2 0 0 1 4 1.2c0 2.6-4 5-4 5Z" />
      <path d="M2.5 14.5h3l3.5-1.5h3.5a1.5 1.5 0 0 1 0 3H10" />
      <path d="m12.5 16 4.6-2.2a1.6 1.6 0 0 1 1.9 2.5L14.5 20H5.5l-3-1.5" />
    </template>
    <template v-else-if="props.name === 'gift'">
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8.5h14V12M12 8v12.5" />
      <path d="M12 8S10.5 3.5 8 3.5a2.2 2.2 0 0 0 0 4.5M12 8s1.5-4.5 4-4.5a2.2 2.2 0 0 1 0 4.5" />
    </template>
    <template v-else-if="props.name === 'compass'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </template>
    <template v-else-if="props.name === 'copy'">
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.25" />
      <path d="M15.5 8.5V6.25A2.25 2.25 0 0 0 13.25 4h-7A2.25 2.25 0 0 0 4 6.25v7a2.25 2.25 0 0 0 2.25 2.25H8.5" />
    </template>
    <path v-else-if="props.name === 'chevron-up'" d="m6 15 6-6 6 6" />
    <path v-else-if="props.name === 'chevron-down'" d="m6 9 6 6 6-6" />
    <template v-else-if="props.name === 'list'">
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="18" r="0.9" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="props.name === 'chart'">
      <path d="M4 20h16" />
      <path d="M7 16v-5M12 16V7M17 16v-8" />
    </template>
    <template v-else-if="props.name === 'ticket'">
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v2Z" />
      <path d="M13 5v2M13 11v2M13 17v2" />
    </template>
    <template v-else-if="props.name === 'printer'">
      <path d="M6 9V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v5" />
      <path d="M6 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1" />
      <rect x="6" y="14" width="12" height="7" rx="1" />
    </template>
    <path v-else-if="props.name === 'expand'" d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    <template v-else-if="props.name === 'share'">
      <circle cx="18" cy="5" r="2.75" />
      <circle cx="6" cy="12" r="2.75" />
      <circle cx="18" cy="19" r="2.75" />
      <path d="m8.5 10.6 7-4.2M8.5 13.4l7 4.2" />
    </template>
    <template v-else-if="props.name === 'undo'">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </template>
    <template v-else-if="props.name === 'key'">
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="m10.8 12.2 8.7-8.7M16.5 6.5l2.5 2.5M14 9l2.2 2.2" />
    </template>
  </svg>
</template>
