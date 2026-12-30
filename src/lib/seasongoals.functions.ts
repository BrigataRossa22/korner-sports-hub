import { dataHeaders } from "@/lib/server-fetch";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

// Ligaške sezone 1994-95 do 2001-02: golove vide samo urednici (ostali ne dobiju ništa)
async function isEditor(url: string, key: string): Promise<boolean> {
  try {
    const token = getRequest()?.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    if (!token || token.split(".").length !== 3) return false;
    const r = await fetch(`${url}/rest/v1/rpc/is_editor`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
    });
    return r.ok && (await r.json()) === true;
  } catch {
    return false;
  }
}

export type SeasonGoal = {
  id: string;
  season: string;
  round: number;
  home: string;
  away: string;
  side: "H" | "A";
  player: string;
  minute: number;
  extra: number;
  kind: "g" | "p" | "o";
};

export const getSeasonGoals = createServerFn({ method: "GET" })
  .inputValidator((input: { season: string }) => input)
  .handler(async ({ data }): Promise<SeasonGoal[]> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return [];
    const startYear = Number.parseInt(String(data.season).slice(0, 4), 10);
    if (startYear >= 1994 && startYear <= 2001 && !(await isEditor(url, key))) return [];
    const season = encodeURIComponent(data.season);
    const out: SeasonGoal[] = [];
    // Supabase vraća najviše 1000 redova odjednom, pa se čita po stranicama
    for (let page = 0; page < 10; page++) {
      const res = await fetch(
        `${url}/rest/v1/season_goals_pub?season=eq.${season}&order=round.asc,minute.asc,extra.asc,id.asc&limit=1000&offset=${page * 1000}`,
        { headers: await dataHeaders(url, key) },
      );
      if (!res.ok) break;
      const rows = (await res.json()) as SeasonGoal[];
      out.push(...rows);
      if (rows.length < 1000) break;
    }
    return out;
  });
