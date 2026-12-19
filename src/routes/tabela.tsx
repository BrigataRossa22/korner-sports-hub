import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { StandingsTable } from "@/components/StandingsTable";
import { TableSkeleton } from "@/components/TableSkeleton";
import { TopPlayers } from "@/components/TopPlayers";
import { Attendance } from "@/components/Attendance";
import { LoadError } from "@/components/RouteFallbacks";
import { getPublicContent, type StandingDTO } from "@/lib/content.functions";
import { getLeagueMatches, type LeagueMatch } from "@/lib/leaguematches.functions";
import { sameClub } from "@/lib/club-match";

const LIGA_LOGO =
  "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public/slike/wwin-liga-logo.png.webp";

export const Route = createFileRoute("/tabela")({
  loader: () => getPublicContent(),
  head: () => ({
    meta: [
      { title: "Premijer liga 2026/27 — Korner BiH" },
      { name: "description", content: "Poredak klubova Premijer lige BiH: bodovi, gol-razlika i forma na jednom mjestu." },
      { property: "og:title", content: "Premijer liga 2026/27 — Korner BiH" },
      { property: "og:description", content: "Poredak klubova Premijer lige BiH: bodovi, gol-razlika i forma na jednom mjestu." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: LoadError,
  component: Tabela,
});

type Mode = "ukupno" | "dom" | "gost";

const MODES: { key: Mode; label: string }[] = [
  { key: "ukupno", label: "Ukupno" },
  { key: "dom", label: "Domaćin" },
  { key: "gost", label: "Gost" },
];

/** Tabela samo od domaćih ili samo od gostujućih utakmica, računata iz odigranih utakmica sezone. */
function splitTable(standings: StandingDTO[], matches: LeagueMatch[], side: "dom" | "gost"): StandingDTO[] {
  const rows = standings.map((s) => ({
    ...s,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    points: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    recentForm: "",
  }));
  const played = matches
    .filter((m) => m.score_home != null && m.score_away != null)
    .sort((x, y) => x.match_date.localeCompare(y.match_date));
  for (const m of played) {
    const name = side === "dom" ? m.home : m.away;
    const row = rows.find((r) => sameClub(r.team, name));
    if (!row) continue;
    const gf = side === "dom" ? (m.score_home as number) : (m.score_away as number);
    const ga = side === "dom" ? (m.score_away as number) : (m.score_home as number);
    row.played += 1;
    row.goalsFor += gf;
    row.goalsAgainst += ga;
    if (gf > ga) {
      row.wins += 1;
      row.points += 3;
      row.recentForm += "W";
    } else if (gf === ga) {
      row.draws += 1;
      row.points += 1;
      row.recentForm += "D";
    } else {
      row.losses += 1;
      row.recentForm += "L";
    }
  }
  return rows
    .map((r) => ({ ...r, recentForm: r.recentForm.slice(-5) }))
    .sort(
      (x, y) =>
        y.points - x.points ||
        y.goalsFor - y.goalsAgainst - (x.goalsFor - x.goalsAgainst) ||
        y.goalsFor - x.goalsFor ||
        x.team.localeCompare(y.team, "bs"),
    );
}

function Tabela() {
  const { standings } = Route.useLoaderData();
  const [mode, setMode] = useState<Mode>("ukupno");

  const { data: matches, isLoading } = useQuery({
    queryKey: ["league-matches"],
    queryFn: () => getLeagueMatches(),
    staleTime: 5 * 60 * 1000,
    enabled: mode !== "ukupno",
  });

  const shown = useMemo(() => {
    if (mode === "ukupno") return standings;
    return splitTable(standings, matches ?? [], mode);
  }, [mode, standings, matches]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-5 pt-3">
        <h1 className="flex items-center gap-3 font-display text-3xl uppercase sm:text-4xl">
          <img src={LIGA_LOGO} alt="WWIN liga" className="h-10 w-auto shrink-0 object-contain sm:h-14" />
          Premijer liga 2026/27
        </h1>
        <div className="mt-4 inline-grid grid-cols-3 overflow-hidden rounded-md border border-border">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMode(m.key)}
              className={`px-4 py-2 text-xs font-bold uppercase transition-colors sm:px-6 sm:text-sm ${
                mode === m.key ? "bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-surface"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {standings.length ? (
        mode !== "ukupno" && isLoading ? (
          <div className="border-y border-border">
            <TableSkeleton rows={Math.max(standings.length, 8)} cols={5} />
          </div>
        ) : (
          <StandingsTable standings={shown} mode={mode} />
        )
      ) : (
        <p className="border-y border-border py-8 text-muted-foreground">Tabela još nije unesena.</p>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Ut: utakmice · P: pobjede · N: neriješeno · I: porazi · GR: gol-razlika · Bod: bodovi. Forma: P pobjeda · N neriješeno · I poraz.
        {mode === "dom" ? " Domaća tabela računa samo utakmice odigrane kao domaćin." : ""}
        {mode === "gost" ? " Gostujuća tabela računa samo utakmice odigrane kao gost." : ""}
      </p>

      <TopPlayers />
      <Attendance />
    </div>
  );
}
