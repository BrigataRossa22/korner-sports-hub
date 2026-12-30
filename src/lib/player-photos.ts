import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "players";

// Isto pravilo kao na stranici Brojke: bez kvačica, mala slova, jedan razmak
export const playerKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Ime datoteke bez nastavka: "Nemanja Bilbija" -> "nemanjabilbija" */
export const photoStem = (name: string) => playerKey(name).replace(/[^a-z0-9]/g, "");

type Obj = { name: string; updated_at?: string | null };

/**
 * Slike igrača se traže u prostoru "players" po imenu datoteke (npr. nemanjabilbija.png).
 * Jedan zahtjev za cijelu stranicu. Vraća funkciju ime → adresa slike (ili prazno).
 */
export function usePlayerPhotos() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["player-photos-v2"],
    queryFn: async (): Promise<Record<string, string>> => {
      const out: Record<string, { url: string; at: string }> = {};
      const size = 1000;
      for (let offset = 0; offset < 20000; offset += size) {
        const { data, error } = await supabase.storage.from(BUCKET).list("", {
          limit: size,
          offset,
          sortBy: { column: "name", order: "asc" },
        });
        if (error) throw error;
        const rows = (data ?? []) as Obj[];
        for (const o of rows) {
          const m = /^(.+)\.(png|jpe?g|webp|gif|avif)$/i.exec(o.name);
          if (!m) continue;
          const stem = (m[1] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
          if (!stem) continue;
          const at = o.updated_at ?? "";
          const prev = out[stem];
          if (prev && prev.at >= at) continue;
          const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(o.name);
          out[stem] = { url: at ? `${pub.publicUrl}?v=${encodeURIComponent(at)}` : pub.publicUrl, at };
        }
        if (rows.length < size) break;
      }
      return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.url]));
    },
    staleTime: 5 * 60 * 1000,
  });
  const map = q.data ?? {};
  return {
    ready: q.isSuccess || q.isError,
    photoOf: (name: string) => map[photoStem(name)] ?? "",
    refresh: () => qc.invalidateQueries({ queryKey: ["player-photos-v2"] }),
  };
}

// Isječe kvadrat (pri vrhu, da ostane lice) i smanji na 256 px
async function toSquareJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const size = Math.min(bmp.width, bmp.height);
  const sx = Math.round((bmp.width - size) / 2);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, sx, 0, size, size, 0, 0, 256, 256);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.85),
  );
}

/** Pošalje sliku igrača (samo urednik/admin) kao <imebezrazmaka>.jpg. */
export async function uploadPlayerPhoto(name: string, file: File): Promise<void> {
  const blob = await toSquareJpeg(file);
  const path = `${photoStem(name)}.jpg`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: "image/jpeg",
    upsert: true,
  });
  if (up.error) throw up.error;
}
