import { createServerFn } from "@tanstack/react-start";
import { sameClub } from "@/lib/club-match";
import { fetchAllCached } from "@/lib/server-fetch";

export type ClubInfo = {
  club: string;
  founded: string;
  stadium: string;
  /** Uspjesi: tekst, jedan red po stavci (vidi klub.$name.tsx) */
  honours?: string | null;
  /** Slika stadiona za pozadinu na stranici kluba (ime fajla u storage "slike" ili cijela adresa) */
  cover?: string | null;
};

export const getClubInfo = createServerFn({ method: "GET" })
  .inputValidator((input: { name: string }) => input)
  .handler(async ({ data }): Promise<ClubInfo | null> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return null;
    const rows = (await fetchAllCached(url, key, "club_info?select=*&order=club.asc")) as ClubInfo[] | null;
    if (!rows) return null;
    return rows.find((r) => sameClub(r.club, data.name)) ?? null;
  });
