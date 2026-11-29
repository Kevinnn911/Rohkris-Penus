// File: shared/utils/tickets/designs.ts

/**
 * Registri pusat seluruh Desain E-Tiket yang tersimpan di dalam kode.
 * Setiap desain baru yang dikustomisasi untuk kegiatan masa depan ditambahkan di sini
 * sehingga desain-desain sebelumnya tetap tersimpan permanen dan dapat dipilih ulang
 * kapan saja melalui Pengaturan Kegiatan maupun panel Desain Tiket di Admin.
 */

export const TICKET_DESIGN_IDS = ["classic", "natal"] as const;

export type TicketDesignId = (typeof TICKET_DESIGN_IDS)[number];

export const DEFAULT_TICKET_DESIGN: TicketDesignId = "classic";

export type TicketDesignMeta = {
  id: TicketDesignId;
  name: string;
  shortName: string;
  shortLabel: string;
  badge: string;
  categoryHint: string;
  description: string;
  features: readonly string[];
  palette: {
    primary: string;
    secondary: string;
    stub: string;
    accent: string;
  };
  swatches: {
    primary: string;
    accent: string;
    stub: string;
  };
  sampleEventTitle: string;
  sampleEventDate: string;
  sampleEventLocation: string;
  sampleLocation: string;
  sampleStartAt: string;
  sampleEndAt: string;
  sampleAttendeeName: string;
  sampleAttendeePhone: string;
  sampleAttendeeOrg: string;
  createdAtLabel: string;
};

export const TICKET_DESIGNS: readonly TicketDesignMeta[] = [
  {
    id: "classic",
    name: "Klasik Pop-Editorial Rohkris",
    shortName: "Klasik Pop-Editorial",
    shortLabel: "Pop-Editorial & Emas",
    badge: "Desain Bawaan",
    categoryHint: "Semua Kegiatan / Festival / Ibadah Rutin",
    description:
      "Desain tiket orisinal Rohkris bergaya festival modern dengan bingkai kertas gading bersih, strip visual pop-editorial atau poster kegiatan, potongan tepi awan organik, dan lencana kuning emas khas Rohkris.",
    features: [
      "Otomatis menampilkan poster kegiatan pada strip tengah (atau ilustrasi vektor pop-editorial)",
      "Potongan tepi awan organik 5 gelombang bergaris tinta tegas",
      "Lencana dan chip kupon aksen kuning emas (#f6f06a)",
      "Stub sobekan putih bersih dengan QR Code & Barcode 1D ISO Code-128B",
    ],
    palette: {
      primary: "#ffffff",
      secondary: "#c4b5fd",
      stub: "#ffffff",
      accent: "#f6f06a",
    },
    swatches: {
      primary: "#ffffff",
      accent: "#f6f06a",
      stub: "#c4b5fd",
    },
    sampleEventTitle: "Persekutuan Gabungan & Pujian Penyembahan",
    sampleEventDate: "Sabtu, 14 November 2026",
    sampleEventLocation: "Aula Utama SMK Plus Pelita Nusantara",
    sampleLocation: "Aula Utama SMK Plus Pelita Nusantara",
    sampleStartAt: "2026-11-14T10:00:00.000Z",
    sampleEndAt: "2026-11-14T13:00:00.000Z",
    sampleAttendeeName: "Yohanes Pratama Putra",
    sampleAttendeePhone: "0812-3456-7890",
    sampleAttendeeOrg: "SMK Plus Pelita Nusantara - XII RPL 1",
    createdAtLabel: "Edisi Orisinal 2026",
  },
  {
    id: "natal",
    name: "Spesial Perayaan Natal (Ornamental Emerald & Crimson)",
    shortName: "Spesial Perayaan Natal",
    shortLabel: "Zamrud, Krem & Marun Natal",
    badge: "Edisi Natal",
    categoryHint: "Natal / Ibadah Raya Natal",
    description:
      "Desain tiket operasional perayaan Natal di atas cover zamrud, krem, dan marun asli dengan identitas institusi SMK Plus Pelita Nusantara & Rohkris, hierarki ruang kosong yang tenang, ID Tiket eksplisit di kedua panel, jalur perforasi sobekan presisi, serta instruksi registrasi QR yang jelas.",
    features: [
      "Header institusi ganda (Logo SMK Plus Pelita Nusantara & Logo Rohkris) dengan judul DM Serif Display terbagi seimbang",
      "Hierarki berbasis whitespace tenang (minim garis formulir) dengan fokus pada Nama Peserta, Jadwal, Lokasi, & ID Tiket",
      "Jalur perforasi sobekan kontras tinggi (#f3f3f1) yang menyatukan panel utama dan panel check-in secara fungsional",
      "Panel check-in mandiri memuat QR besar bersudut melengkung, petunjuk TUNJUKKAN QR SAAT REGISTRASI, Barcode Code-128B, & ID TIKET",
    ],
    palette: {
      primary: "#f4efe4",
      secondary: "#113e32",
      stub: "#6f1415",
      accent: "#e8cf92",
    },
    swatches: {
      primary: "#f4efe4",
      accent: "#e8cf92",
      stub: "#6f1415",
    },
    sampleEventTitle: "Ibadah & Perayaan Natal Bersama Rohkris 2026",
    sampleEventDate: "Sabtu, 19 Desember 2026",
    sampleEventLocation: "Auditorium SMK Plus Pelita Nusantara",
    sampleLocation: "Auditorium SMK Plus Pelita Nusantara",
    sampleStartAt: "2026-12-19T10:00:00.000Z",
    sampleEndAt: "2026-12-19T14:00:00.000Z",
    sampleAttendeeName: "Yohanes Pratama Putra",
    sampleAttendeePhone: "0812-3456-7890",
    sampleAttendeeOrg: "SMK Plus Pelita Nusantara - XII RPL 1",
    createdAtLabel: "Edisi Natal 2026",
  },
] as const;

export function isValidTicketDesignId(value: unknown): value is TicketDesignId {
  return (
    typeof value === "string" &&
    (TICKET_DESIGN_IDS as readonly string[]).includes(value)
  );
}

export function normalizeTicketDesign(value?: string | null): TicketDesignId {
  if (!value) return DEFAULT_TICKET_DESIGN;
  const trimmed = value.trim().toLowerCase();
  if (isValidTicketDesignId(trimmed)) {
    return trimmed;
  }
  return DEFAULT_TICKET_DESIGN;
}

export function getTicketDesignMeta(value?: string | null): TicketDesignMeta {
  const id = normalizeTicketDesign(value);
  return TICKET_DESIGNS.find((d) => d.id === id) ?? TICKET_DESIGNS[0]!;
}
