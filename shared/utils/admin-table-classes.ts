// File: shared/utils/admin-table-classes.ts

/** Kelas bersama untuk tabel admin. */
export const kelasTabel = {
  tabel: "w-full text-left text-sm",
  thead: "border-b border-navy-100 text-xs font-medium text-navy-500",
  th: "px-4 py-3.5 font-medium whitespace-nowrap first:pl-5 last:pr-5",
  tbody: "divide-y divide-navy-100",
  tr: "align-middle transition-colors duration-150 hover:bg-navy-50/75",
  td: "px-4 py-3.5 first:pl-5 last:pr-5",
  tautanJudul:
    "font-semibold text-navy-950 underline-offset-4 decoration-gold-500 decoration-[3px] [overflow-wrap:anywhere] hover:underline",
} as const;
