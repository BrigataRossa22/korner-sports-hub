import { createServerFn } from "@tanstack/react-start";
import { getEternalTable } from "@/lib/eternal.functions";
import { normClub, sameClub } from "@/lib/club-match";
import { dataHeaders, fetchAllCached, gatedPath } from "@/lib/server-fetch";

export type H2HMatch = {
  date: string | null;
  season: string;
  comp: "liga" | "kup" | "jug";
  home: string;
  away: string;
  sh: number;
  sa: number;
  att: number | null;
};

export type H2HData = { clubs: string[]; matches: H2HMatch[] };

// Oznaka aktuelne sezone (ista kao u clubhistory.functions.ts)
const CURRENT_SEASON = "2026-27";

async function fetchAll<T>(url: string, key: string, path: string, order: string): Promise<T[]> {
  const out: T[] = [];
  const size = 1000;
  for (let from = 0; from < 30000; from += size) {
    const res = await fetch(`${url}/rest/v1/${gatedPath(path)}&order=${order}&limit=${size}&offset=${from}`, {
      headers: await dataHeaders(url, key),
    });
    if (!res.ok) break;
    const rows = (await res.json()) as T[];
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}

type Raw = {
  season?: string;
  match_date: string | null;
  home: string;
  away: string;
  score_home: number | null;
  score_away: number | null;
  attendance?: number | null;
};

// Superkup BiH (samo odigrani mečevi; nema datuma). Rezultati su iz ugla domaćina
// kako je naveden u arhivi. Prikazuje se u međusobnim susretima kao Kup.
const SUPERKUP: Raw[] = [
  { season: "2024-25", match_date: null, home: "Zrinjski Mostar", away: "Sarajevo", score_home: 0, score_away: 0 },
  { season: "2023-24", match_date: null, home: "Zrinjski Mostar", away: "Borac Banja Luka", score_home: 1, score_away: 0 },
  { season: "1999-00", match_date: null, home: "Željezničar", away: "Brotnjo Čitluk", score_home: 0, score_away: 0 },
  { season: "1999-00", match_date: null, home: "Brotnjo Čitluk", away: "Željezničar", score_home: 1, score_away: 3 },
  { season: "1998-99", match_date: null, home: "Bosna Visoko", away: "Sarajevo", score_home: 2, score_away: 2 },
  { season: "1997-98", match_date: null, home: "Željezničar", away: "Sarajevo", score_home: 4, score_away: 0 },
  { season: "1996-97", match_date: null, home: "Sarajevo", away: "Čelik Zenica", score_home: 2, score_away: 0 },
  { season: "1996-97", match_date: null, home: "Čelik Zenica", away: "Sarajevo", score_home: 3, score_away: 1 },
];

function namesFrom(res: unknown): string[] {
  const rows: unknown[] = Array.isArray(res)
    ? res
    : res && typeof res === "object" && Array.isArray((res as { rows?: unknown[] }).rows)
      ? (res as { rows: unknown[] }).rows
      : [];
  const names: string[] = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const n = o["team"] ?? o["name"] ?? o["club"];
    if (typeof n === "string" && n.trim()) names.push(n.trim());
  }
  return names;
}

export const getH2HData = createServerFn({ method: "GET" }).handler(async (): Promise<H2HData> => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return { clubs: [], matches: [] };

  const [seasonRows, currentRows, cupRows, standingRows, extraRows] = await Promise.all([
    fetchAll<Raw>(
      url,
      key,
      "season_matches?select=season,match_date,home,away,score_home,score_away,attendance",
      "id.asc",
    ),
    fetchAll<Raw>(
      url,
      key,
      "club_matches?select=match_date,home,away,score_home,score_away,attendance&competition=eq.PLBiH",
      "match_date.asc",
    ),
    fetchAll<Raw>(
      url,
      key,
      "cup_matches?select=season,match_date,home,away,score_home,score_away,attendance",
      "match_date.asc",
    ),
    fetchAll<{ season: string; team: string }>(url, key, "season_standings?select=season,team", "season.desc"),
    // Stare utakmice (npr. iz Jugoslavije) koje se prikazuju samo u međusobnim susretima
    fetchAll<Raw>(
      url,
      key,
      "h2h_extra?select=season,match_date,home,away,score_home,score_away,attendance",
      "id.asc",
    ),
  ]);

  // 1) Spisak klubova iz Vječne liste (isti izvor kao stranica Vječna tabela)
  let clubs: string[] = [];
  try {
    clubs = namesFrom(await getEternalTable());
  } catch {
    clubs = [];
  }

  // 2) Rezerva: svi klubovi iz arhive sezona, spojeni po normaliziranom imenu
  if (clubs.length === 0) {
    const byNorm = new Map<string, string>();
    for (const r of standingRows) {
      const k = normClub(r.team);
      if (!byNorm.has(k)) byNorm.set(k, r.team);
    }
    clubs = [...byNorm.values()];
  }

  clubs = [...new Set(clubs)].sort((x, y) => x.localeCompare(y, "bs"));

  const seen = new Set<string>();
  const matches: H2HMatch[] = [];

  const add = (r: Raw, season: string, comp: "liga" | "kup" | "jug") => {
    if (r.score_home == null || r.score_away == null) return;
    const k = `${comp}|${season}|${r.match_date}|${r.home}|${r.away}|${r.score_home}-${r.score_away}`;
    if (seen.has(k)) return;
    seen.add(k);
    matches.push({
      date: r.match_date,
      season,
      comp,
      home: r.home,
      away: r.away,
      sh: r.score_home,
      sa: r.score_away,
      att: r.attendance ?? null,
    });
  };

  for (const r of seasonRows) add(r, r.season ?? "", "liga");
  for (const r of currentRows) add(r, CURRENT_SEASON, "liga");
  for (const r of cupRows) add(r, r.season ?? "", "kup");
  for (const r of extraRows) add(r, r.season ?? "", "jug");
  for (const r of SUPERKUP) add(r, r.season ?? "", "kup");

  return { clubs, matches };
});

// ---------------------------------------------------------------------------
// Strijelci u međusobnim utakmicama dva kluba (liga + Kup BiH)
// ---------------------------------------------------------------------------

export type H2HGoal = {
  comp: "liga" | "kup";
  home: string;
  away: string;
  /** klub koji je postigao gol */
  team: string;
  player: string;
  pen: boolean;
};

type GoalRow = {
  player?: string | null;
  kind?: string | null;
  side?: string | null;
  home?: string | null;
  away?: string | null;
  team?: string | null;
};

const isOwnKind = (k: string | null | undefined) => {
  const x = (k ?? "").toLowerCase();
  return x === "o" || x === "own" || x.startsWith("auto");
};

const isPenKind = (k: string | null | undefined) => {
  const x = (k ?? "").toLowerCase();
  return x === "p" || x === "pen" || x.startsWith("penal");
};

async function loadGoals(url: string, key: string, table: string, select: string): Promise<GoalRow[]> {
  for (const ord of ["id.asc", "player.asc"]) {
    const r = await fetchAllCached(url, key, `${table}?select=${select}&order=${ord}`);
    if (r) return r as GoalRow[];
  }
  return [];
}

export const getH2HScorers = createServerFn({ method: "GET" })
  .inputValidator((input: { a: string; b: string }) => input)
  .handler(async ({ data }): Promise<H2HGoal[]> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key || !data.a || !data.b) return [];

    const [liga, kup, current] = await Promise.all([
      loadGoals(url, key, "season_goals", "home,away,side,player,kind"),
      loadGoals(url, key, "cup_goals", "home,away,side,player,kind"),
      loadGoals(url, key, "match_goals", "home,away,team,player,kind"),
    ]);

    const out: H2HGoal[] = [];
    const feed = (rows: GoalRow[], comp: "liga" | "kup") => {
      for (const r of rows) {
        const home = (r.home ?? "").trim();
        const away = (r.away ?? "").trim();
        if (!home || !away) continue;
        const pair =
          (sameClub(home, data.a) && sameClub(away, data.b)) ||
          (sameClub(home, data.b) && sameClub(away, data.a));
        if (!pair) continue;
        const player = (r.player ?? "").trim();
        if (!player || isOwnKind(r.kind)) continue;
        const team = (r.team ?? "").trim() || (r.side === "H" ? home : r.side === "A" ? away : "");
        if (!team) continue;
        out.push({ comp, home, away, team, player, pen: isPenKind(r.kind) });
      }
    };
    feed(liga, "liga");
    feed(kup, "kup");
    feed(current, "liga");
    return out;
  });
