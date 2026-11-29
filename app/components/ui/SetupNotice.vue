<!-- File: app/components/ui/SetupNotice.vue -->
<template>
  <div class="flex flex-col gap-4 rounded-card border border-navy-200/80 bg-white px-6 py-5 sm:flex-row sm:items-start">
    <span class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80">
      <UiIcon name="database" class="size-5" />
    </span>
    <div>
      <h3 class="font-semibold text-navy-950">Website belum terhubung ke database</h3>
      <p class="mt-1.5 text-sm leading-relaxed text-navy-700">
        Salin berkas <code class="rounded-md bg-navy-100 px-1.5 py-0.5">.env.example</code>
        {{ " " }}menjadi <code class="rounded-md bg-navy-100 px-1.5 py-0.5">.env.local</code>, lalu isi
        data koneksi database MySQL Anda. Petunjuk lengkap tersedia di <strong>README.md</strong> bagian
        &ldquo;Menyiapkan database MySQL&rdquo;.
      </p>
    </div>
  </div>
</template>
