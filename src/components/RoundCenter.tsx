import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getLeagueMatches, type LeagueMatch } from "@/lib/leaguematches.functions";
import { displayClub } from "@/lib/club-match";
import { useClubCrest } from "@/lib/use-club-crest";
import { useHydrated } from "@/lib/use-hydrated";
import { dayLabel, timeLabel } from "@/components/SiteHeader";

const hasResult = (m: LeagueMatch) => m.score_home !== null && m.score_away !== null;

/** Zadnje odigrano kolo i sljedeće kolo: prvo što posjetilac traži. */
function pickRounds(data: LeagueMatch[]) {
  const byRound = new Map<number, LeagueMatch[]>();
  for (const m of data) {
    if (!m.round) continue;
    byRound.set(m.round, [...(byRound.get(m.round) ?? []), m]);
  }
  const rounds = [...byRound.keys()].sort((a, b) => a - b);
  let lastRound: number | null = null;
  let nextRound: number | null = null;
  for (const r of rounds) {
    const ms = byRound.get(r) ?? [];
    const played = ms.filter(hasResult).length;
    if (played > 0) lastRound = r;
    if (nextRound === null && played < ms.length) nextRound = r;
  }
  // Ako je zadnje kolo djelimično odigrano, to je i "sljedeće" kolo; prikaži ga kao rezultate.
  return {
    last: lastRound
      ? (byRound.get(lastRound) ?? []).sort((a, b) => a.match_date.localeCompare(b.match_date))
      : [],
    lastRound,
    next:
      nextRound && nextRound !== lastRound
        ? (byRound.get(nextRound) ?? []).sort((a, b) => a.match_date.localeCompare(b.match_date))
        : [],
    nextRound: nextRound !== lastRound ? nextRound : null,
  };
}

function Row({ m, showScore }: { m: LeagueMatch; showScore: boolean }) {
  const crestFor = useClubCrest();
  const Crest = ({ club }: { club: string }) => {
    const c = crestFor(club);
    return c ? (
      <img src={c} alt="" className="size-5 shrink-0 object-contain" />
    ) : (
      <span className="size-5 shrink-0 rounded-full bg-muted" />
    );
  };
  const t = timeLabel(m.match_date);
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border px-3 py-2.5 text-[13px]">
      <span className="flex min-w-0 items-center justify-end gap-1.5 text-right font-semibold leading-tight">
        <span className="min-w-0 break-words">{displayClub(m.home)}</span>
        <Crest club={m.home} />
      </span>
      {showScore ? (
        <span className="w-14 rounded-md bg-ink px-1.5 py-0.5 text-center font-display text-sm font-bold tabular-nums text-ink-foreground">
          {m.score_home}:{m.score_away}
        </span>
      ) : (
        <span className="flex w-14 flex-col items-center text-center">
          <span className="text-[13px] font-bold tabular-nums text-primary">
            {t === "—" ? "VS" : t}
          </span>
          <span className="text-[10px] text-muted-foreground">{dayLabel(m.match_date)}</span>
        </span>
      )}
      <span className="flex min-w-0 items-center gap-1.5 text-left font-semibold leading-tight">
        <Crest club={m.away} />
        <span className="min-w-0 break-words">{displayClub(m.away)}</span>
      </span>
    </div>
  );
}

function Panel({
  kicker,
  title,
  to,
  children,
}: {
  kicker: string;
  title: string;
  to: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-end justify-between px-4 pb-2 pt-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">{kicker}</p>
          <h2 className="font-display text-xl font-bold uppercase leading-tight">{title}</h2>
        </div>
        <Link to={to as "/"} className="text-xs font-semibold uppercase tracking-wide text-primary hover:underline">
          Sve →
        </Link>
      </div>
      {children}
    </section>
  );
}

/** Blok iznad vijesti: rezultati zadnjeg kola, raspored sljedećeg i mini tabela. */
export function RoundCenter({
  standings,
}: {
  standings: { id: string; team: string; points: number; played: number }[];
}) {
  const hydrated = useHydrated();
  const crestFor = useClubCrest();
  const { data, isLoading } = useQuery({
    queryKey: ["league-matches"],
    queryFn: () => getLeagueMatches(),
    enabled: hydrated,
  });

  // Rezervisano mjesto iste visine, da stranica ne "skače" kad stignu podaci.
  if (!data) {
    return (
      <div
        aria-hidden
        className={`mb-6 grid gap-3 md:grid-cols-3 ${isLoading || !hydrated ? "animate-pulse" : ""}`}
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-64 rounded-2xl border border-border bg-muted/40" />
        ))}
      </div>
    );
  }

  const { last, lastRound, next, nextRound } = pickRounds(data);
  if (last.length === 0 && next.length === 0 && standings.length === 0) return null;

  return (
    <div className="mb-6 grid gap-3 md:grid-cols-3">
      {last.length > 0 && (
        <Panel kicker="Rezultati" title={`${lastRound}. kolo`} to="/raspored-i-rezultati">
          {last.map((m) => (
            <Row key={m.id} m={m} showScore={hasResult(m)} />
          ))}
        </Panel>
      )}
      {next.length > 0 && (
        <Panel kicker="Sljedeće" title={`${nextRound}. kolo`} to="/raspored-i-rezultati">
          {next.map((m) => (
            <Row key={m.id} m={m} showScore={false} />
          ))}
        </Panel>
      )}
      {standings.length > 0 && (
        <Panel kicker="Tabela" title="Premijer liga" to="/tabela">
          <table className="w-full text-[13px] tabular-nums">
            <tbody>
              {standings.slice(0, 6).map((s, i) => {
                const crest = crestFor(s.team);
                return (
                  <tr key={s.id} className="border-t border-border">
                    <td className="w-8 py-2 pl-4 font-semibold">{i + 1}</td>
                    <td className="py-2">
                      <span className="flex items-center gap-2">
                        {crest ? (
                          <img src={crest} alt="" className="size-5 shrink-0 object-contain" />
                        ) : (
                          <span className="size-5 shrink-0" />
                        )}
                        <span className="truncate font-semibold">{s.team}</span>
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right text-muted-foreground">{s.played}</td>
                    <td className="py-2 pl-2 pr-4 text-right text-base font-bold text-primary">
                      {s.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
