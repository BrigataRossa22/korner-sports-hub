import { Link, useNavigate } from "@tanstack/react-router";
import { TableLegend } from "@/components/TableLegend";
import type { StandingDTO } from "@/lib/content.functions";
import { toneOf, TONE_BG, type Tone } from "@/lib/relegation";
import { useCrest } from "@/lib/use-crest";

const resultStyle: Record<string, string> = {
  W: "bg-primary text-primary-foreground",
  D: "bg-muted text-muted-foreground",
  L: "bg-destructive text-destructive-foreground",
};

// Tekuća sezona: klik na klub otvara sve njegove utakmice (isto kao arhiva sezona)
const CURRENT_SEASON = "2026-27";

// Na mobitelu: # i grb ostaju zaglavljeni lijevo, a ime kluba klizi ispod grba
const stickyHead = "sticky z-20 bg-surface sm:static sm:bg-transparent";
const stickyCell = "sticky z-10 bg-card sm:static sm:bg-transparent";
const stickyTone = (t: Exclude<Tone, "">) => `sticky z-10 ${TONE_BG[t]} sm:static sm:bg-transparent`;

export function StandingsTable({
  standings,
  mode = "ukupno",
}: {
  standings: StandingDTO[];
  mode?: "ukupno" | "dom" | "gost";
}) {
  const crestFor = useCrest();
  const navigate = useNavigate();
  return (
    <div className="overflow-x-auto border-y border-border">
      <table className="w-full min-w-[600px] border-collapse text-sm tabular-nums sm:min-w-[660px]">
        <thead>
          <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
            <th
              scope="col"
              className={`${stickyHead} left-0 w-8 min-w-8 px-1 py-3 text-center font-semibold sm:w-10 sm:px-2`}
            >
              #
            </th>
            <th
              scope="col"
              className={`${stickyHead} left-8 w-11 min-w-11 border-r border-border px-1 py-3 sm:w-10 sm:min-w-0 sm:border-r-0 sm:px-0`}
            />
            <th scope="col" className="w-28 min-w-28 px-1 py-3 text-left font-semibold sm:w-auto sm:min-w-36 sm:px-2">
              Klub
            </th>
            {/* Bod odmah poslije kluba, samo na mobitelu */}
            <th scope="col" className="w-11 px-1 py-3 text-center font-semibold sm:hidden" title="Bodovi">
              Bod
            </th>
            <th scope="col" className="w-9 px-0.5 py-3 text-center font-semibold sm:w-10 sm:px-1" title="Odigrano">Ut</th>
            <th scope="col" className="w-9 px-0.5 py-3 text-center font-semibold sm:w-10 sm:px-1" title="Pobjede">P</th>
            <th scope="col" className="w-9 px-0.5 py-3 text-center font-semibold sm:w-10 sm:px-1" title="Neriješeno">N</th>
            <th scope="col" className="w-9 px-0.5 py-3 text-center font-semibold sm:w-10 sm:px-1" title="Porazi">I</th>
            <th scope="col" className="w-16 px-1 py-3 text-center font-semibold" title="Postignuti i primljeni golovi">Golovi</th>
            <th scope="col" className="w-10 px-0.5 py-3 text-center font-semibold sm:w-12 sm:px-1" title="Gol-razlika">GR</th>
            <th scope="col" className="w-32 px-1 py-3 text-center font-semibold sm:w-36">Forma</th>
            <th scope="col" className="hidden w-12 px-2 py-3 text-center font-semibold sm:table-cell" title="Bodovi">Bod</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((row, index) => {
            const knownGoals = row.played === 0 || row.goalsFor !== 0 || row.goalsAgainst !== 0;
            const crest = crestFor(row.team) || row.crest;
            // Boje (prvak, Evropa, ispadanje) samo u ukupnoj tabeli
            const tone: Tone = mode === "ukupno" ? toneOf(CURRENT_SEASON, index + 1) : "";
            return (
              <tr
                key={row.id}
                onClick={() =>
                  navigate({
                    to: "/arhiva/$season/$club",
                    params: { season: CURRENT_SEASON, club: row.team },
                  })
                }
                className={`cursor-pointer border-b border-border/70 last:border-0 ${
                  tone ? TONE_BG[tone] : "hover:bg-muted/40 sm:even:bg-surface/50"
                }`}
              >
                <td
                  className={`${tone ? stickyTone(tone) : stickyCell} left-0 w-8 min-w-8 px-1 py-2.5 text-center font-semibold text-primary sm:px-2 sm:py-3`}
                >
                  {index + 1}
                </td>
                <td
                  className={`${tone ? stickyTone(tone) : stickyCell} left-8 w-11 min-w-11 border-r border-border px-1 py-2.5 sm:w-10 sm:min-w-0 sm:border-r-0 sm:px-0 sm:py-3`}
                >
                  <Link
                    to="/arhiva/$season/$club"
                    params={{ season: CURRENT_SEASON, club: row.team }}
                    title={row.team}
                    aria-label={row.team}
                    className="flex items-center justify-center sm:justify-start"
                  >
                    {crest ? (
                      <img src={crest} alt="" className="size-7 shrink-0 object-contain sm:size-6" />
                    ) : (
                      <span className="size-7 shrink-0 sm:size-6" />
                    )}
                  </Link>
                </td>
                <th
                  scope="row"
                  className="w-28 min-w-28 max-w-28 px-1 py-2.5 text-left font-semibold text-foreground sm:w-auto sm:min-w-36 sm:max-w-none sm:px-2 sm:py-3"
                >
                  <Link
                    to="/arhiva/$season/$club"
                    params={{ season: CURRENT_SEASON, club: row.team }}
                    title={row.team}
                    className="block truncate text-[13px] hover:underline sm:overflow-visible sm:text-sm"
                  >
                    {row.team}
                  </Link>
                </th>
                <td className="px-1 py-2.5 text-center font-bold text-primary sm:hidden">{row.points}</td>
                <td className="px-0.5 py-2.5 text-center sm:px-1 sm:py-3">{row.played}</td>
                <td className="px-0.5 py-2.5 text-center sm:px-1 sm:py-3">{row.wins}</td>
                <td className="px-0.5 py-2.5 text-center sm:px-1 sm:py-3">{row.draws}</td>
                <td className="px-0.5 py-2.5 text-center sm:px-1 sm:py-3">{row.losses}</td>
                <td className="whitespace-nowrap px-1 py-2.5 text-center sm:py-3">
                  {knownGoals ? `${row.goalsFor}:${row.goalsAgainst}` : "—"}
                </td>
                <td className="px-0.5 py-2.5 text-center sm:px-1 sm:py-3">
                  {knownGoals
                    ? (row.goalsFor - row.goalsAgainst > 0 ? "+" : "") + (row.goalsFor - row.goalsAgainst)
                    : "—"}
                </td>
                <td className="px-1 py-2.5 sm:py-3">
                  <div
                    className="flex items-center justify-center gap-1"
                    aria-label={row.recentForm ? `Forma: ${row.recentForm}` : "Forma nije unesena"}
                  >
                    {row.recentForm ? (
                      row.recentForm
                        .slice(-5)
                        .split("")
                        .map((result, i) => (
                          <span
                            key={i}
                            title={result === "W" ? "Pobjeda" : result === "D" ? "Neriješeno" : "Poraz"}
                            className={`flex size-5 items-center justify-center rounded-sm text-[11px] font-bold ${
                              resultStyle[result] ?? "bg-muted text-muted-foreground"
                            }`}
                          >
                            {result === "W" ? "P" : result === "D" ? "N" : "I"}
                          </span>
                        ))
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </div>
                </td>
                <td className="hidden px-2 py-3 text-center font-bold text-primary sm:table-cell">{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {mode === "ukupno" ? (
        <TableLegend season={CURRENT_SEASON} positions={standings.map((_, i) => i + 1)} current />
      ) : null}
    </div>
  );
}
