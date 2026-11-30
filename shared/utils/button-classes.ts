// File: shared/utils/button-classes.ts

import { cn } from "#shared/utils/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "gold" | "glass";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "pressable inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-medium " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  // Pill hitam - CTA utama.
  primary: "bg-navy-950 text-white shadow-button hover:bg-navy-800",
  secondary:
    "bg-white text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:ring-navy-300",
  ghost: "text-navy-800 hover:bg-navy-100 hover:text-navy-950",
  danger: "bg-danger-600 text-white hover:bg-danger-700",
  // Kuning sorotan - aksen paling menonjol.
  gold: "bg-gold-300 text-navy-950 hover:bg-gold-200",
  // Transparan tipis - CTA sekunder di atas latar gelap.
  glass:
    "bg-white/10 text-white ring-1 ring-inset ring-white/20 hover:bg-white/15 hover:ring-white/35",
};

// Tinggi minimal 44px pada ukuran md/lg agar nyaman disentuh di ponsel.
const sizes: Record<ButtonSize, string> = {
  sm: "px-3.5 py-2 text-sm",
  md: "px-5 py-2.5 text-sm min-h-11",
  lg: "px-7 py-3 text-md min-h-12",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}
