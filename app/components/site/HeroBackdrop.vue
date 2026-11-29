<!-- File: app/components/site/HeroBackdrop.vue -->
<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    variant?: "full" | "subtle";
  }>(),
  {
    variant: "full",
  },
);

const subtle = computed(() => props.variant === "subtle");
</script>

<template>
  <div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    <img
      src="/gedung-sekolah.jpg"
      alt=""
      loading="lazy"
      decoding="async"
      :class="
        cn(
          'absolute inset-0 size-full object-cover object-[center_44%] select-none',
          subtle ? 'opacity-80' : 'opacity-95',
        )
      "
    >

    <!-- Lapisan tipis agar kontras teks tetap terjaga tanpa menutupi warna langit di sudut atas -->
    <div :class="cn('absolute inset-0', subtle ? 'bg-white/30' : 'bg-white/15')" />

    <!-- Pendaran lembut di belakang teks utama agar judul selalu tajam terbaca -->
    <div
      class="absolute left-1/2 top-[44%] h-[46%] w-[min(48rem,90%)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/50 blur-3xl"
    />

    <!-- Gradasi bawah berlapis agar bagian bawah foto menyatu mulus (blend) dengan latar halaman -->
    <div
      class="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-ivory-100 from-10% via-ivory-100/80 via-48% to-transparent"
    />
  </div>
</template>
