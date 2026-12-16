import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Uvoz utakmica i strijelaca iz zalijepljenog teksta (bez ručnog SQL-a).
 *
 * Utakmice (jedna po redu, odvojeno znakom |):
 *   kolo | datum (2026-11-08 ili 2026-11-08 17:00) | domaćin | gost | rezultat (2:1 ili prazno) | posjeta (opcionalno)
 * Golovi (jedan po redu):
 *   kolo | domaćin | gost | ekipa koja je dala gol | strijelac | minuta (37 ili 90+2) | asistent (opcionalno) | vrsta (g, p ili o)
 */

type Json = Record<string, unknown>;

export type ImportMatch = {
  round: number;
  date: string;
  home: string;
  away: string;
  scoreHome: number | null;
  scoreAway: number | null;
  attendance: number;
  exists: boolean;
};
export type ImportGoal = {
  round: number;
  home: string;
  away: string;
  team: string;
  player: string;
  assist: string | null;
  minute: number;
  extra: number;
  kind: "goal" | "penalty" | "own";
  duplicate: boolean;
};
export type ImportPreview = {
  matches: ImportMatch[];
  goals: ImportGoal[];
  errors: string[];
  saved: boolean;
};

const COMPETITION = "PLBiH";

// Nazivi koji se razlikuju od onih u bazi
const ALIASES: Record<string, string> = {
  "fk sarajevo": "Sarajevo",
  "fk borac": "Borac Banja Luka",
  borac: "Borac Banja Luka",
  "fk velež": "Velež Mostar",
  "fk velez": "Velež Mostar",
  "hšk zrinjski": "Zrinjski Mostar",
  zrinjski: "Zrinjski Mostar",
  "fk željezničar": "Željezničar",
};

function cleanName(raw: string): string {
  const t = raw.trim().replace(/\s+/g, " ");
  return ALIASES[t.toLowerCase()] ?? t;
}

function splitLines(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.split("|").map((c) => c.trim()));
}

function parseMinute(raw: string): { minute: number; extra: number } | null {
  const m = raw.replace(/['’]/g, "").match(/^(\d{1,3})(?:\s*\+\s*(\d{1,2}))?$/);
  if (!m) return null;
  return { minute: Number(m[1]), extra: m[2] ? Number(m[2]) : 0 };
}

async function requireEditorAdmin(supabase: { rpc: (...a: never[]) => unknown }, userId: string) {
  const rpc = supabase.rpc as unknown as (
    fn: string,
    args: Json,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await rpc.call(supabase, "has_role", { _user_id: userId, _role: "editor" });
  if (error) throw new Error("Ne mogu da provjerim pristup.");
  if (!data) throw new Error("Nemaš pristup uređivanju sajta.");
}

export const importLeagueData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { matches: string; goals: string; save: boolean }) => input)
  .handler(async ({ data, context }): Promise<ImportPreview> => {
    await requireEditorAdmin(context.supabase as never, context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Tabele club_matches i match_goals nisu u generisanim tipovima, pa se koristi slabije tipiziran pristup.
    const db = supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: string) => Promise<{ data: Json[] | null; error: { message: string } | null }>;
        };
        insert: (rows: Json[]) => Promise<{ error: { message: string } | null }>;
        update: (row: Json) => {
          eq: (c: string, v: unknown) => { eq: (c: string, v: unknown) => { eq: (c: string, v: unknown) => { eq: (c: string, v: unknown) => Promise<{ error: { message: string } | null }> } } };
        };
      };
    };

    const errors: string[] = [];

    // Postojeći klubovi i utakmice
    const existing = await db
      .from("club_matches")
      .select("id,round,home,away,match_date")
      .eq("competition", COMPETITION);
    if (existing.error) throw new Error(existing.error.message);
    const known = new Set<string>();
    const existingKey = new Set<string>();
    for (const r of existing.data ?? []) {
      known.add(String(r["home"]));
      known.add(String(r["away"]));
      existingKey.add(`${r["round"]}|${r["home"]}|${r["away"]}`);
    }

    const checkClub = (name: string, ctx: string) => {
      if (known.size > 0 && !known.has(name)) errors.push(`${ctx}: nepoznat klub "${name}"`);
    };

    // ---- Utakmice ----
    const matches: ImportMatch[] = [];
    splitLines(data.matches).forEach((c, i) => {
      const ctx = `Utakmice, red ${i + 1}`;
      if (c.length < 5) return void errors.push(`${ctx}: treba najmanje 5 polja (kolo | datum | domaćin | gost | rezultat)`);
      const round = Number(c[0]);
      if (!Number.isInteger(round) || round < 1) return void errors.push(`${ctx}: loše kolo "${c[0]}"`);
      if (!/^\d{4}-\d{2}-\d{2}( \d{1,2}:\d{2})?$/.test(c[1] ?? ""))
        return void errors.push(`${ctx}: datum mora biti 2026-11-08 ili 2026-11-08 17:00`);
      const home = cleanName(c[2] ?? "");
      const away = cleanName(c[3] ?? "");
      checkClub(home, ctx);
      checkClub(away, ctx);
      let sh: number | null = null;
      let sa: number | null = null;
      if (c[4]) {
        const sc = c[4].match(/^(\d+)\s*[:\-]\s*(\d+)$/);
        if (!sc) return void errors.push(`${ctx}: rezultat "${c[4]}" mora biti oblika 2:1`);
        sh = Number(sc[1]);
        sa = Number(sc[2]);
      }
      const att = c[5] ? Number(c[5].replace(/[.,\s]/g, "")) : 0;
      if (!Number.isFinite(att)) return void errors.push(`${ctx}: loša posjeta "${c[5]}"`);
      matches.push({
        round,
        date: c[1]!,
        home,
        away,
        scoreHome: sh,
        scoreAway: sa,
        attendance: att,
        exists: existingKey.has(`${round}|${home}|${away}`),
      });
    });

    // ---- Golovi ----
    const goals: ImportGoal[] = [];
    const matchKeys = new Set([...existingKey, ...matches.map((m) => `${m.round}|${m.home}|${m.away}`)]);
    splitLines(data.goals).forEach((c, i) => {
      const ctx = `Golovi, red ${i + 1}`;
      if (c.length < 6) return void errors.push(`${ctx}: treba najmanje 6 polja (kolo | domaćin | gost | ekipa | strijelac | minuta)`);
      const round = Number(c[0]);
      if (!Number.isInteger(round) || round < 1) return void errors.push(`${ctx}: loše kolo "${c[0]}"`);
      const home = cleanName(c[1] ?? "");
      const away = cleanName(c[2] ?? "");
      const team = cleanName(c[3] ?? "");
      if (!matchKeys.has(`${round}|${home}|${away}`))
        return void errors.push(`${ctx}: utakmica ${round}. kolo ${home} – ${away} ne postoji`);
      if (team !== home && team !== away) return void errors.push(`${ctx}: ekipa "${team}" nije ni domaćin ni gost`);
      const mn = parseMinute(c[5] ?? "");
      if (!mn) return void errors.push(`${ctx}: minuta "${c[5]}" mora biti 37 ili 90+2`);
      const k = (c[7] ?? "g").toLowerCase();
      const kind = k.startsWith("p") ? "penalty" : k.startsWith("o") ? "own" : "goal";
      goals.push({
        round,
        home,
        away,
        team,
        player: c[4] ?? "",
        assist: c[6] ? c[6] : null,
        minute: mn.minute,
        extra: mn.extra,
        kind,
        duplicate: false,
      });
    });

    // Već postojeći golovi (da se ne dupliraju)
    if (goals.length > 0) {
      const rounds = [...new Set(goals.map((g) => g.round))];
      const seen = new Set<string>();
      for (const r of rounds) {
        const res = await db
          .from("match_goals")
          .select("round,home,away,team,player,minute")
          .eq("round", String(r));
        for (const g of res.data ?? [])
          seen.add(`${g["round"]}|${g["home"]}|${g["away"]}|${g["player"]}|${g["minute"]}`);
      }
      for (const g of goals) g.duplicate = seen.has(`${g.round}|${g.home}|${g.away}|${g.player}|${g.minute}`);
    }

    const result: ImportPreview = { matches, goals, errors, saved: false };
    if (!data.save || errors.length > 0) return result;

    // ---- Snimanje ----
    for (const m of matches) {
      if (m.exists) {
        const upd = await db
          .from("club_matches")
          .update({
            score_home: m.scoreHome,
            score_away: m.scoreAway,
            ...(m.attendance > 0 ? { attendance: m.attendance } : {}),
            match_date: m.date.length === 10 ? undefined : m.date,
          })
          .eq("competition", COMPETITION)
          .eq("round", m.round)
          .eq("home", m.home)
          .eq("away", m.away);
        if (upd.error) throw new Error(upd.error.message);
      } else {
        const ins = await db.from("club_matches").insert([
          {
            competition: COMPETITION,
            round: m.round,
            match_date: m.date,
            home: m.home,
            away: m.away,
            score_home: m.scoreHome,
            score_away: m.scoreAway,
            attendance: m.attendance,
          },
        ]);
        if (ins.error) throw new Error(ins.error.message);
      }
    }
    const fresh = goals.filter((g) => !g.duplicate);
    if (fresh.length > 0) {
      const ins = await db.from("match_goals").insert(
        fresh.map((g) => ({
          round: g.round,
          home: g.home,
          away: g.away,
          team: g.team,
          player: g.player,
          assist: g.assist,
          minute: g.minute,
          extra: g.extra,
          kind: g.kind,
        })),
      );
      if (ins.error) throw new Error(ins.error.message);
    }
    return { ...result, saved: true };
  });
