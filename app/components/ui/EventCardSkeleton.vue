<!-- File: app/components/ui/EventCardSkeleton.vue -->
<template>
  <div class="rounded-card border border-navy-200/80 bg-white p-2.5">
    <UiSkeleton class="aspect-[4/3] rounded-inner" />
    <div class="space-y-3 px-3 pb-3 pt-4">
      <UiSkeleton class="h-4 w-24" />
      <UiSkeleton class="h-6 w-3/4" />
      <UiSkeleton class="h-4 w-full" />
      <UiSkeleton class="h-4 w-2/3" />
    </div>
  </div>
</template>
