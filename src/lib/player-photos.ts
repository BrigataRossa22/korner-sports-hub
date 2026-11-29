import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Isto pravilo kao na stranici Brojke: bez kvačica, mala slova, jedan razmak
export const playerKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// Tabela player_photos nije u generisanim tipovima, pa je čitamo bez njih
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase as unknown as { from: (t: string) => any }).from("player_photos");

/** Slike igrača: jedan zahtjev za cijelu stranicu. Vraća funkciju ime → adresa slike (ili prazno). */
export function usePlayerPhotos() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["player-photos"],
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await table().select("key, url").limit(20000);
      if (error) throw error;
      const out: Record<string, string> = {};
      for (const r of (data ?? []) as { key: string; url: string }[]) out[r.key] = r.url;
      return out;
    },
    staleTime: 5 * 60 * 1000,
  });
  const map = q.data ?? {};
  return {
    photoOf: (name: string) => map[playerKey(name)] ?? "",
    refresh: () => qc.invalidateQueries({ queryKey: ["player-photos"] }),
  };
}

// Isječe kvadrat (pri vrhu, da ostane lice) i smanji na 256 px
async function toSquareJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const size = Math.min(bmp.width, bmp.height);
  const sx = Math.round((bmp.width - size) / 2);
  const sy = 0;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, sx, sy, size, size, 0, 0, 256, 256);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.85),
  );
}

/** Pošalje sliku igrača (samo urednik/admin) i upiše je u player_photos. */
export async function uploadPlayerPhoto(name: string, file: File): Promise<void> {
  const key = playerKey(name);
  const blob = await toSquareJpeg(file);
  const path = `${key.replace(/[^a-z0-9]+/g, "-")}.jpg`;
  const up = await supabase.storage.from("players").upload(path, blob, {
    contentType: "image/jpeg",
    upsert: true,
  });
  if (up.error) throw up.error;
  const { data } = supabase.storage.from("players").getPublicUrl(path);
  const url = `${data.publicUrl}?v=${Date.now()}`;
  const res = await table().upsert({ key, name, url, updated_at: new Date().toISOString() });
  if (res.error) throw res.error;
}
