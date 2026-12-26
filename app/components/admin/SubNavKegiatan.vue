<!-- File: app/components/admin/SubNavKegiatan.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { RegistrationMode } from "#shared/types/db";
import type { AdminAuthState } from "#shared/utils/admin-route-guard";

const props = withDefaults(
  defineProps<{
    eventId: string;
    jumlahRespons: number | null;
    registrationMode?: RegistrationMode;
    onNavigate?: (event: MouseEvent) => void;
  }>(),
  {
    registrationMode: undefined,
    onNavigate: undefined,
  },
);

const route = useRoute();
const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
const canManageForm = computed(() => {
  const role = authState.value?.admin?.role;
  return role === "super_admin" || role === "admin";
});
const dasar = computed(() => `/admin/kegiatan/${props.eventId}`);

const tab = computed(() => {
  const path = route.path;
  const base = dasar.value;
  const items = [
    { href: base, label: "Detail", aktif: path === base || path === `${base}/`, jumlah: null as number | null },
  ];
  if (canManageForm.value) {
    items.push({
      href: `${base}/formulir`,
      label: "Formulir",
      aktif: path.startsWith(`${base}/formulir`),
      jumlah: null as number | null,
    });
  }
  items.push(
    {
      href: `${base}/respons`,
      label: "Respons",
      aktif: path.startsWith(`${base}/respons`),
      jumlah: props.jumlahRespons,
    },
    {
      href: `${base}/tiket`,
      label: "Tiket",
      aktif: path.startsWith(`${base}/tiket`),
      jumlah: null as number | null,
    },
    {
      href: `${base}/scan`,
      label: "Pindai QR",
      aktif: path.startsWith(`${base}/scan`),
      jumlah: null as number | null,
    },
  );
  return items;
});
</script>

<template>
  <nav aria-label="Bagian kegiatan" class="-mx-1 overflow-x-auto px-1 scrollbar-none">
    <ul class="inline-flex gap-1 rounded-full bg-white p-1 ring-1 ring-inset ring-navy-200/80">
      <li v-for="t in tab" :key="t.href">
        <NuxtLink
          :to="t.href"
          :aria-current="t.aktif ? 'page' : undefined"
          :class="
            cn(
              'pressable inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm',
              t.aktif
                ? 'bg-navy-950 font-medium text-white'
                : 'text-navy-700 hover:bg-navy-50 hover:text-navy-950',
            )
          "
          @click="props.onNavigate?.($event)"
        >
          {{ t.label }}
          <span
            v-if="typeof t.jumlah === 'number'"
            :class="
              cn(
                'rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
                t.aktif ? 'bg-white/15 text-white' : 'bg-navy-100 text-navy-800',
              )
            "
          >
            {{ t.jumlah }}
            <span class="sr-only"> respons</span>
          </span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
