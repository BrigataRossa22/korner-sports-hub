import { createServerFn } from "@tanstack/react-start";
import { dataHeaders } from "@/lib/server-fetch";

export type SuperkupGoal = {
  id: string;
  match_id: string;
  side: "H" | "A";
  player: string;
  minute: number | null;
  extra: number | null;
  kind: "g" | "p" | "o" | null;
};

export type SuperkupMatch = {
  id: string;
  season: string;
  leg: number;
  match_date: string | null;
  stadium: string | null;
  home: string;
  away: string;
  score_home: number | null;
  score_away: number | null;
  pen_home: number | null;
  pen_away: number | null;
  attendance: number | null;
  superkup_goals: SuperkupGoal[];
};

export const getSuperkup = createServerFn({ method: "GET" }).handler(async (): Promise<SuperkupMatch[]> => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return [];
  const res = await fetch(
    `${url}/rest/v1/superkup_matches?select=*,superkup_goals(*)&order=season.desc,leg.asc&limit=1000`,
    { headers: await dataHeaders(url, key) },
  );
  if (!res.ok) return [];
  return (await res.json()) as SuperkupMatch[];
});
