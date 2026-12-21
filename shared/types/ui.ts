// File: shared/types/ui.ts

import type { SiteSettings } from "#shared/types/db";

export type PublicBootstrapResponse = {
  configured: boolean;
  settings: SiteSettings;
  aboutBodyHtml: string;
};

export type BadgeTone = "success" | "warning" | "danger" | "neutral" | "info" | "gold";

export type TagTone = "kuning" | "merah" | "hijau" | "biru";

export type BreadcrumbItem = {
  href?: string;
  label: string;
};

export type UiIconName =
  | "arrow-right"
  | "arrow-up-right"
  | "calendar"
  | "clock"
  | "map-pin"
  | "cross"
  | "users"
  | "heart"
  | "book"
  | "image"
  | "newspaper"
  | "megaphone"
  | "mail"
  | "phone"
  | "alert"
  | "database"
  | "menu"
  | "close"
  | "dove"
  | "external"
  | "instagram"
  | "youtube"
  | "music"
  | "chat"
  | "chevron-left"
  | "chevron-right"
  | "arrow-left"
  | "check"
  | "info"
  | "plus"
  | "edit"
  | "trash"
  | "eye"
  | "lock"
  | "shield"
  | "logout"
  | "settings"
  | "grid"
  | "search"
  | "filter"
  | "sliders"
  | "tag"
  | "wallet"
  | "shirt"
  | "globe"
  | "file"
  | "download"
  | "upload"
  | "home"
  | "church"
  | "star"
  | "tree"
  | "sunrise"
  | "mountain"
  | "tent"
  | "hand-heart"
  | "gift"
  | "compass"
  | "copy"
  | "chevron-up"
  | "chevron-down"
  | "list"
  | "chart"
  | "ticket"
  | "printer"
  | "expand"
  | "share"
  | "undo"
  | "key";
