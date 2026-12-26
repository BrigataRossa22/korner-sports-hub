import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Gate, isFreeSeason } from "@/components/MemberBlur";
import { sameClub } from "@/lib/club-match";
import { getMatchGoals } from "@/lib/matchgoals.functions";
import { getSeasonGoals } from "@/lib/seasongoals.functions";
import { useClubCrest } from "@/lib/use-club-crest";

// Tekuća sezona: golovi su u tabeli match_goals, ranije sezone u season_goals
const CURRENT_SEASON = "2026-27";

/** Strijelci kluba u sezoni, direktno iz Kornera. Klik vodi na stranicu kluba u toj sezoni. */
export function ClubScorers({ season, club }: { season: string; club: string }) {
  const crestFor = useClubCrest();
  const isCurrent = season === CURRENT_SEASON;

  const { data: curGoals, isLoading: curLoading } = useQuery({
    queryKey: ["match-goals"],
    queryFn: () => getMatchGoals(),
    enabled: isCurrent,
  });
  const { data: pastGoals, isLoading: pastLoading } = useQuery({
    queryKey: ["season-goals", season],
    queryFn: () => getSeasonGoals({ data: { season } }),
    enabled: !isCurrent,
  });

  const map = new Map<string, { name: string; goals: number; pens: number }>();
  const add = (player: string, pen: boolean) => {
    const name = player.trim();
    if (!name) return;
    const key = name.toLowerCase();
    const cur = map.get(key) ?? { name, goals: 0, pens: 0 };
    cur.goals++;
    if (pen) cur.pens++;
    map.set(key, cur);
  };
  if (isCurrent) {
    for (const g of curGoals ?? []) {
      if (g.kind === "own" || !sameClub(g.team, club)) continue;
      add(g.player, g.kind === "penalty");
    }
  } else {
    for (const g of pastGoals ?? []) {
      if (g.kind === "o") continue;
      const team = g.side === "H" ? g.home : g.away;
      if (!sameClub(team, club)) continue;
      add(g.player, g.kind === "p");
    }
  }
  const scorers = [...map.values()].sort(
    (a, b) => b.goals - a.goals || a.name.localeCompare(b.name, "bs"),
  );
  const loading = isCurrent ? curLoading : pastLoading;
  if (!loading && scorers.length === 0) return null;
  const crest = crestFor(club);

  return (
    <section className="my-6 overflow-hidden rounded-lg border border-border bg-card not-prose">
      <Link
        to="/arhiva/$season/$club"
        params={{ season, club }}
        className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3 transition-colors hover:bg-muted/60"
      >
        {crest && <img src={crest} alt="" className="size-7 object-contain" />}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Prema podacima Kornera
          </p>
          <h3 className="truncate font-display text-lg font-bold uppercase leading-tight">
            Strijelci: {club} {season.replace("-", "/")}
          </h3>
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>
      <table className="w-full table-fixed border-collapse text-sm tabular-nums">
        <tbody>
          {loading && scorers.length === 0 ? (
            <tr>
              <td className="px-4 py-4 text-muted-foreground">Učitavanje...</td>
            </tr>
          ) : (
            scorers.map((s, i) => (
              <tr key={s.name} className="border-b border-border/70 last:border-0">
                <td className="w-10 px-2 py-2.5 text-center font-semibold text-primary">{i + 1}</td>
                <td className="truncate px-2 py-2.5 font-semibold">
                  <Gate free={isFreeSeason(season)} fake="Ime Prezime">
                    {s.name}
                  </Gate>
                  {s.pens > 0 && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      ({s.pens} pen.)
                    </span>
                  )}
                </td>
                <td className="w-16 px-2 py-2.5 text-center font-bold">{s.goals}</td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot>
          <tr className="border-t-4 border-foreground/30 bg-surface font-bold">
            <td className="px-2 py-2.5" />
            <td className="px-2 py-2.5 uppercase">Ukupno</td>
            <td className="px-2 py-2.5 text-center">{scorers.reduce((a, s) => a + s.goals, 0)}</td>
          </tr>
        </tfoot>
      </table>
      <Link
        to="/arhiva/$season/$club"
        params={{ season, club }}
        className="flex items-center justify-center gap-1 border-t border-border px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-primary hover:bg-muted/60"
      >
        Cijela stranica kluba <ChevronRight className="size-3.5" />
      </Link>
    </section>
  );
}
