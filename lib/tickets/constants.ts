// File: lib/tickets/constants.ts

import type { TicketBenefitConfig } from "@/lib/db/types";

export const DEFAULT_TICKET_BENEFITS: TicketBenefitConfig[] = [
  { key: "konsumsi", name: "Kupon Konsumsi" },
];

export const MAX_ATTENDEE_NAME_LENGTH = 120;
export const MAX_BENEFIT_KEY_LENGTH = 64;
export const MAX_BENEFIT_NAME_LENGTH = 100;

