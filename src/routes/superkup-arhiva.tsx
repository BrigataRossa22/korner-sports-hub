import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { CalendarDays, Crown, MapPin, Trophy, Users } from "lucide-react";
import { useClubCrest } from "@/lib/use-club-crest";
import { getSuperkup, type SuperkupGoal, type SuperkupMatch } from "@/lib/superkup.functions";

export const Route = createFileRoute("/superkup-arhiva")({
  head: () => ({
    meta: [
      { title: "Arhiva Superkupa BiH — Korner BiH" },
      {
        name: "description",
        content: "Svi osvajači Superkupa Bosne i Hercegovine: rezultati, strijelci, posjeta i finalisti.",
      },
      { property: "og:title", content: "Arhiva Superkupa BiH — Korner BiH" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: SuperkupArhiva,
});

// Sezone bez utakmice u bazi (dupla kruna i godine bez Superkupa)
type Special = { kind: "double"; season: string; winner: string } | { kind: "none"; season: string };
const SPECIAL: Special[] = [
  { kind: "none", season: "2001-02 — 2022-23" },
  { kind: "double", season: "2000-01", winner: "Željezničar" },
];
// Gdje se specijalni redovi ubacuju: iza ove sezone (najnoviji na vrhu)
const SPECIAL_AFTER = "2023-24";

type Final = {
  season: string;
  matches: SuperkupMatch[];
  left: string; // osvajač (ili domaćin prvog meča ako nema pobjednika)
  right: string;
  winner: string | null;
  how: "agg" | "pen" | "away" | null;
  twoLegs: boolean;
  aggLeft: number;
  aggRight: number;
  penLeft: number | null;
  penRight: number | null;
};

function goalsFor(m: SuperkupMatch, team: string) {
  if (m.score_home == null || m.score_away == null) return 0;
  return m.home === team ? m.score_home : m.score_away;
}

function buildFinal(season: string, ms: SuperkupMatch[]): Final {
  const matches = [...ms].sort((a, b) => a.leg - b.leg);
  const a = matches[0].home;
  const b = matches[0].away;
  const aggA = matches.reduce((s, m) => s + goalsFor(m, a), 0);
  const aggB = matches.reduce((s, m) => s + goalsFor(m, b), 0);
  const last = [...matches].reverse().find((m) => m.pen_home != null && m.pen_away != null);
  const penA = last ? (last.home === a ? last.pen_home : last.pen_away) : null;
  const penB = last ? (last.home === b ? last.pen_home : last.pen_away) : null;

  let winner: string | null = null;
  let how: Final["how"] = null;
  if (aggA !== aggB) {
    winner = aggA > aggB ? a : b;
    how = "agg";
  } else if (penA != null && penB != null && penA !== penB) {
    winner = penA > penB ? a : b;
    how = "pen";
  } else if (matches.length > 1) {
    const awayA = matches.filter((m) => m.away === a).reduce((s, m) => s + goalsFor(m, a), 0);
    const awayB = matches.filter((m) => m.away === b).reduce((s, m) => s + goalsFor(m, b), 0);
    if (awayA !== awayB) {
      winner = awayA > awayB ? a : b;
      how = "away";
    }
  }
  const left = winner ?? a;
  const right = left === a ? b : a;
  return {
    season,
    matches,
    left,
    right,
    winner,
    how,
    twoLegs: matches.length > 1,
    aggLeft: left === a ? aggA : aggB,
    aggRight: left === a ? aggB : aggA,
    penLeft: left === a ? penA : penB,
    penRight: left === a ? penB : penA,
  };
}

const fmtNum = (n: number) => n.toLocaleString("de-DE");
const fmtDate = (d: string | null) => {
  if (!d) return null;
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}.`;
};

function matchLabel(f: Final, m: SuperkupMatch) {
  if (!f.twoLegs) return "Finale";
  return `${m.leg}. meč`;
}

function ScorerList({ goals, align }: { goals: SuperkupGoal[]; align: "left" | "right" }) {
  if (goals.length === 0) return <div />;
  return (
    <ul className={`space-y-1 text-sm ${align === "right" ? "text-right" : "text-left"}`}>
      {goals.map((g) => (
        <li key={g.id} className="leading-snug">
          <span className="font-medium">{g.player}</span>
          <span className="ml-1.5 tabular-nums text-muted-foreground">
            {g.minute != null ? `${g.minute}${g.extra ? `+${g.extra}` : ""}'` : ""}
            {g.kind === "p" ? " (p)" : g.kind === "o" ? " (ag)" : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SuperkupArhiva() {
  const crestFor = useClubCrest();
  const { data, isLoading } = useQuery({ queryKey: ["superkup"], queryFn: () => getSuperkup() });

  const Crest = ({ name, size = "size-7" }: { name: string; size?: string }) => {
    const c = crestFor(name);
    return c ? <img src={c} alt="" className={`${size} shrink-0 object-contain`} /> : <span className={`${size} shrink-0`} />;
  };

  const bySeason = new Map<string, SuperkupMatch[]>();
  for (const m of data ?? []) {
    const arr = bySeason.get(m.season) ?? [];
    arr.push(m);
    bySeason.set(m.season, arr);
  }
  const finals = [...bySeason.entries()]
    .map(([season, ms]) => buildFinal(season, ms))
    .sort((x, y) => y.season.localeCompare(x.season));

  // Broj osvojenih Superkupova (dupla kruna 2000-01 se računa kao naslov)
  const counts = new Map<string, number>();
  for (const f of finals) if (f.winner) counts.set(f.winner, (counts.get(f.winner) ?? 0) + 1);
  for (const s of SPECIAL) if (s.kind === "double") counts.set(s.winner, (counts.get(s.winner) ?? 0) + 1);
  const honors = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "bs"));

  type Item = { key: string; node: ReactNode };
  const items: Item[] = [];
  const pushSpecial = () => {
    for (const s of SPECIAL) {
      items.push({
        key: s.season,
        node:
          s.kind === "none" ? (
            <li key={s.season} className="rounded-2xl border border-dashed border-border bg-muted/40 px-5 py-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{s.season}</p>
              <p className="mt-0.5 text-sm font-semibold text-muted-foreground">Superkup se nije igrao</p>
            </li>
          ) : (
            <li key={s.season} className="flex items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 px-5 py-4">
              <Crown className="size-6 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{s.season}</p>
                <p className="mt-0.5 flex items-center gap-2 text-base font-bold">
                  <Crest name={s.winner} />
                  {s.winner} osvojio duplu krunu
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">Prvenstvo i Kup u istoj sezoni, pa Superkup nije igran.</p>
              </div>
            </li>
          ),
      });
    }
  };

  let specialDone = false;
  for (const f of finals) {
    if (!specialDone && f.season < SPECIAL_AFTER) {
      pushSpecial();
      specialDone = true;
    }
    items.push({
      key: f.season,
      node: (
        <li key={f.season} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface/60 px-5 py-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <Trophy className="size-3.5" />
              {f.season}
            </span>
            {f.how === "away" && (
              <span className="text-[11px] font-semibold uppercase text-muted-foreground">pravilo gola u gostima</span>
            )}
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 py-5 sm:gap-6">
            <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-end sm:text-right">
              <span className="order-2 text-sm font-bold sm:order-1 sm:text-base">{f.left}</span>
              <span className="order-1 sm:order-2">
                <Crest name={f.left} size="size-11 sm:size-12" />
              </span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <span className="text-3xl font-bold leading-none tabular-nums sm:text-4xl">
                {f.aggLeft}:{f.aggRight}
              </span>
              {f.twoLegs && (
                <span className="text-[11px] font-semibold uppercase text-muted-foreground">ukupno</span>
              )}
              {f.penLeft != null && f.penRight != null && (
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-primary">
                  Jedanaesterci {f.penLeft}:{f.penRight}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-start sm:text-left">
              <span>
                <Crest name={f.right} size="size-11 sm:size-12" />
              </span>
              <span className="text-sm font-medium text-muted-foreground sm:text-base">{f.right}</span>
            </div>
          </div>

          {f.winner && (
            <p className="-mt-1 flex items-center justify-center gap-1.5 pb-4 text-xs font-semibold text-primary">
              <Crown className="size-3.5" />
              Osvajač Superkupa: {f.winner}
            </p>
          )}

          <div className="divide-y divide-border border-t border-border">
            {f.matches.map((m) => {
              const goals = [...m.superkup_goals].sort(
                (x, y) => (x.minute ?? 0) + (x.extra ?? 0) / 100 - ((y.minute ?? 0) + (y.extra ?? 0) / 100),
              );
              const teamOf = (g: SuperkupGoal) => (g.side === "H" ? m.home : m.away);
              const leftGoals = goals.filter((g) => teamOf(g) === f.left);
              const rightGoals = goals.filter((g) => teamOf(g) === f.right);
              const date = fmtDate(m.match_date);
              return (
                <div key={m.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-bold uppercase text-foreground">{matchLabel(f, m)}</span>
                    <span className="font-semibold text-foreground">
                      {m.home} {m.score_home}:{m.score_away} {m.away}
                      {m.pen_home != null && m.pen_away != null ? ` (${m.pen_home}:${m.pen_away} p)` : ""}
                    </span>
                    {date && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3.5" />
                        {date}
                      </span>
                    )}
                    {m.stadium && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {m.stadium}
                      </span>
                    )}
                    {m.attendance != null && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {fmtNum(m.attendance)} gledatelja
                      </span>
                    )}
                  </div>
                  {goals.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-6 rounded-xl bg-muted/40 px-4 py-3">
                      <ScorerList goals={leftGoals} align="left" />
                      <ScorerList goals={rightGoals} align="right" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </li>
      ),
    });
  }
  if (!specialDone) pushSpecial();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-6 pt-3">
        <p className="kicker">Kup BiH</p>
        <h1 className="mt-2 font-display text-3xl uppercase sm:text-4xl">Arhiva Superkupa</h1>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {honors.map(([club, n]) => (
          <div key={club} className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 shadow-sm">
            <Crest name={club} size="size-9" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight">{club}</p>
              <p className="text-xs text-muted-foreground">
                {n} {n === 1 ? "naslov" : "naslova"}
              </p>
            </div>
          </div>
        ))}
      </div>

      {isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Učitavanje…</p>
      ) : (
        <ul className="space-y-4">{items.map((i) => i.node)}</ul>
      )}
    </div>
  );
}
