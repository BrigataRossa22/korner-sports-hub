import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { TableSkeleton } from "@/components/TableSkeleton";
import { sameClub } from "@/lib/club-match";
import { getCupMatches, type CupMatch } from "@/lib/cupmatches.functions";
import { useClubCrest } from "@/lib/use-club-crest";

export const Route = createFileRoute("/kup-osvajaci")({
  head: () => ({
    meta: [
      { title: "Osvajači Kupa BiH — Korner BiH" },
      { name: "description", content: "Svi osvajači Kupa BiH po sezonama i klubovima." },
      { property: "og:title", content: "Osvajači Kupa BiH — Korner BiH" },
      { property: "og:description", content: "Svi osvajači Kupa BiH po sezonama i klubovima." },
    ],
  }),
  component: Osvajaci,
});

const FINAL_ROUNDS = ["Finale", "Superfinale"];

type Result = {
  winner: string;
  loser: string;
  winnerGoals: number;
  loserGoals: number;
  penWinner: number | null;
  penLoser: number | null;
  legs: number;
  crestWinner: string;
  crestLoser: string;
};

/** Pobjednik dvomeča ili jednomeča: ukupan rezultat, pa penali, pa gostujući golovi. */
function decide(legs: CupMatch[]): Result | null {
  const names: { name: string; crest: string }[] = [];
  for (const m of legs) {
    for (const [n, c] of [
      [m.home, m.home_crest],
      [m.away, m.away_crest],
    ] as const) {
      if (!names.some((x) => sameClub(x.name, n))) names.push({ name: n, crest: c });
    }
  }
  if (names.length !== 2) return null;
  const [a, b] = names as [{ name: string; crest: string }, { name: string; crest: string }];
  let ga = 0,
    gb = 0,
    pa = 0,
    pb = 0,
    awayA = 0,
    awayB = 0,
    hasPen = false;
  for (const m of legs) {
    if (m.score_home === null || m.score_away === null) return null;
    const aHome = sameClub(m.home, a.name);
    const sa = aHome ? m.score_home : m.score_away;
    const sb = aHome ? m.score_away : m.score_home;
    ga += sa;
    gb += sb;
    if (aHome) awayB += sb;
    else awayA += sa;
    if (m.pen_home != null && m.pen_away != null) {
      hasPen = true;
      pa += aHome ? m.pen_home : m.pen_away;
      pb += aHome ? m.pen_away : m.pen_home;
    }
  }
  let aWins: boolean | null = null;
  if (ga !== gb) aWins = ga > gb;
  else if (pa !== pb) aWins = pa > pb;
  else if (legs.length === 2 && awayA !== awayB) aWins = awayA > awayB;
  if (aWins === null) return null;
  const w = aWins ? a : b;
  const l = aWins ? b : a;
  const showPen = hasPen && ga === gb;
  return {
    winner: w.name,
    loser: l.name,
    winnerGoals: aWins ? ga : gb,
    loserGoals: aWins ? gb : ga,
    penWinner: showPen ? (aWins ? pa : pb) : null,
    penLoser: showPen ? (aWins ? pb : pa) : null,
    legs: legs.length,
    crestWinner: w.crest,
    crestLoser: l.crest,
  };
}

type SeasonFinal = { season: string; result: Result };

function Osvajaci() {
  const crestFor = useClubCrest();
  const { data: matches, isLoading } = useQuery({
    queryKey: ["cup-matches"],
    queryFn: () => getCupMatches(),
  });

  const finals: SeasonFinal[] = useMemo(() => {
    const bySeason = new Map<string, CupMatch[]>();
    for (const m of matches ?? []) {
      if (!FINAL_ROUNDS.includes(m.round)) continue;
      bySeason.set(m.season, [...(bySeason.get(m.season) ?? []), m]);
    }
    const out: SeasonFinal[] = [];
    for (const [season, ms] of bySeason) {
      // Odlučuje posljednja runda (Superfinale ako je bilo, inače Finale)
      const round = FINAL_ROUNDS.filter((r) => ms.some((m) => m.round === r)).pop();
      const legs = ms
        .filter((m) => m.round === round)
        .sort((x, y) => x.match_date.localeCompare(y.match_date));
      const result = decide(legs);
      if (result) out.push({ season, result });
    }
    return out.sort((a, b) => b.season.localeCompare(a.season));
  }, [matches]);

  // Klubovi po broju osvojenih kupova, s godinama osvajanja
  const honors = useMemo(() => {
    const map = new Map<string, { club: string; seasons: string[]; crest: string }>();
    for (const f of finals) {
      const key = [...map.keys()].find((k) => sameClub(k, f.result.winner)) ?? f.result.winner;
      const e = map.get(key) ?? { club: key, seasons: [], crest: f.result.crestWinner };
      e.seasons.push(f.season);
      map.set(key, e);
    }
    return [...map.values()].sort(
      (a, b) => b.seasons.length - a.seasons.length || a.club.localeCompare(b.club, "bs"),
    );
  }, [finals]);

  const crestOf = (name: string, fallback?: string) => crestFor(name) || fallback || "";

  const Crest = ({ name, fallback, size = "size-6" }: { name: string; fallback?: string; size?: string }) => {
    const c = crestOf(name, fallback);
    return c ? (
      <img src={c} alt="" className={`${size} shrink-0 object-contain`} />
    ) : (
      <span className={`${size} shrink-0`} />
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-5 pt-3">
        <p className="kicker">Kup BiH</p>
        <h1 className="mt-2 font-display text-3xl uppercase sm:text-4xl">Osvajači Kupa BiH</h1>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card">
          <TableSkeleton rows={6} cols={3} />
        </div>
      ) : finals.length === 0 ? (
        <p className="border-y border-border py-8 text-muted-foreground">Još nema unesenih finala.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-start">
          {/* ---- Ko je koliko puta osvojio kup ---- */}
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <h2 className="border-b border-border bg-surface px-4 py-3 font-display text-lg font-bold uppercase">
              Najuspješniji klubovi
            </h2>
            <ul>
              {honors.map((h, i) => (
                <li
                  key={h.club}
                  className="flex items-center gap-3 border-b border-border/70 px-4 py-3 last:border-0"
                >
                  <span className={`w-5 text-center text-sm font-bold ${i === 0 ? "text-primary" : "text-muted-foreground"}`}>
                    {i + 1}
                  </span>
                  <Crest name={h.club} fallback={h.crest} size="size-8" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">{h.club}</p>
                    <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                      {[...h.seasons].sort().join(", ")}
                    </p>
                  </div>
                  <span className="font-display text-2xl font-bold tabular-nums text-primary">
                    {h.seasons.length}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* ---- Svi finali, od najnovijeg ---- */}
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <h2 className="border-b border-border bg-surface px-4 py-3 font-display text-lg font-bold uppercase">
              Finala po sezonama
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="px-4 py-2 text-left">Sezona</th>
                    <th className="px-2 py-2 text-left">Osvajač</th>
                    <th className="px-2 py-2 text-center">Rezultat</th>
                    <th className="px-4 py-2 text-left">Finalist</th>
                  </tr>
                </thead>
                <tbody>
                  {finals.map((f) => (
                    <tr key={f.season} className="border-b border-border/70 last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-primary">{f.season}</td>
                      <td className="px-2 py-2.5">
                        <span className="flex items-center gap-2 font-semibold">
                          <Crest name={f.result.winner} fallback={f.result.crestWinner} />
                          {f.result.winner}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 text-center">
                        <span className="font-bold">
                          {f.result.winnerGoals}:{f.result.loserGoals}
                        </span>
                        {f.result.penWinner !== null && (
                          <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                            pen. {f.result.penWinner}:{f.result.penLoser}
                          </span>
                        )}
                        {f.result.legs === 2 && (
                          <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                            dva meča
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <Crest name={f.result.loser} fallback={f.result.crestLoser} />
                          {f.result.loser}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
