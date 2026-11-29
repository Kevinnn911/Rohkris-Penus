// File: app/(admin-protected)/admin/desain-tiket/page.tsx

import type { Metadata } from "next";

import { KepalaHalamanAdmin } from "@/components/admin/Fields";
import { GaleriDesainTiket } from "@/components/admin/tiket/GaleriDesainTiket";
import { ButtonLink } from "@/components/ui/Button";
import { IconCalendar } from "@/components/ui/Icons";
import { requireAdmin } from "@/lib/auth/guard";
import { getSemuaEvent } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Desain Tiket - Panel Admin",
};

export default async function DesainTiketAdminPage() {
  await requireAdmin();
  const events = await getSemuaEvent();

  const eventItems = events.map((e) => ({
    id: e.id,
    title: e.title,
    slug: e.slug,
    category: e.category,
    status: e.status,
    registration_mode: e.registration_mode,
    ticket_design: e.ticket_design ?? "classic",
  }));

  return (
    <div className="space-y-8">
      <KepalaHalamanAdmin
        eyebrow="Katalog E-Tiket"
        judul="Desain Tiket"
        deskripsi="Pustaka seluruh desain E-Tiket kustom yang tersimpan di dalam kode. Pilih, pratinjau, atau terapkan desain tiket ke kegiatan mana pun tanpa kehilangan desain sebelumnya."
        aksi={
          <ButtonLink href="/admin/kegiatan" variant="secondary">
            <IconCalendar className="size-4" />
            Kelola Kegiatan
          </ButtonLink>
        }
      />

      <GaleriDesainTiket events={eventItems} />
    </div>
  );
}
