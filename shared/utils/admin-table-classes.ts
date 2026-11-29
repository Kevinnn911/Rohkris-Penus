// File: shared/utils/admin-table-classes.ts

/** Kelas bersama untuk tabel admin. */
export const kelasTabel = {
  tabel: "w-full text-left text-sm",
  thead: "border-b border-navy-100 text-xs font-medium text-navy-500",
  th: "px-5 py-4 font-medium whitespace-nowrap first:pl-6 last:pr-6",
  tbody: "divide-y divide-navy-100",
  tr: "align-top transition-colors duration-150 hover:bg-navy-50",
  td: "px-5 py-4 first:pl-6 last:pr-6",
  tautanJudul:
    "font-semibold text-navy-950 underline-offset-4 decoration-gold-500 decoration-[3px] [overflow-wrap:anywhere] hover:underline",
} as const;
