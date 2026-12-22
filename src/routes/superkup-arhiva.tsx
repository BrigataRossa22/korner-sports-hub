import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Crown, Trophy } from "lucide-react";
import { useClubCrest } from "@/lib/use-club-crest";
import { getSuperkup, type SuperkupMatch } from "@/lib/superkup.functions";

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
const BALL_URL =
  "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public/slike/lopta.webp";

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

function KornerSpinner() {
  return (
    <div className="flex flex-col items-center gap-3 py-6" role="status" aria-label="Učitavanje">
      <div className="relative size-14">
        <span className="absolute inset-0 rounded-full border-4 border-primary/15" />
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-primary" />
        <span className="absolute inset-2 flex items-center justify-center rounded-full bg-primary font-display text-lg font-bold text-primary-foreground">
          K
        </span>
      </div>
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Učitavanje</span>
    </div>
  );
}

function SuperkupSkeleton() {
  return (
    <ul className="space-y-4" aria-hidden="true">
      {[0, 1].map((i) => (
        <li key={i} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border bg-surface/60 px-5 py-3">
            <span className="h-5 w-24 animate-pulse rounded bg-muted" />
            <span className="h-5 w-36 animate-pulse rounded bg-muted" />
          </div>
          <div className="flex items-center gap-3 px-5 py-5">
            <span className="h-4 w-16 animate-pulse rounded bg-muted" />
            <span className="mx-auto flex items-center gap-3">
              <span className="size-7 animate-pulse rounded-full bg-muted" />
              <span className="h-8 w-16 animate-pulse rounded-md bg-muted" />
              <span className="size-7 animate-pulse rounded-full bg-muted" />
            </span>
            <span className="h-4 w-12 animate-pulse rounded bg-muted" />
          </div>
          <div className="space-y-2 border-t border-border bg-muted/50 px-5 py-4">
            <span className="mx-auto block h-3 w-40 animate-pulse rounded bg-muted" />
            <span className="mx-auto block h-3 w-56 animate-pulse rounded bg-muted" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function SuperkupArhiva() {
  const crestFor = useClubCrest();
  const { data, isLoading, isError } = useQuery({ queryKey: ["superkup"], queryFn: () => getSuperkup() });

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
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface/60 px-4 py-3 sm:px-5">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold uppercase">
              <Trophy className="size-4 text-primary" />
              {f.season}
            </h2>
            {f.winner && (
              <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-primary sm:text-sm">
                <Crown className="size-4 shrink-0" />
                <Crest name={f.winner} size="size-5" />
                <span className="truncate">{f.winner}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-[3.75rem_1fr_4.5rem] items-center gap-2 px-3 py-2 text-xs uppercase text-muted-foreground sm:grid-cols-[6rem_1fr_6rem] sm:px-5">
            <span>Datum</span>
            <span className="text-center">Utakmica</span>
            <span className="text-right">Gledalaca</span>
          </div>

          {f.matches.map((m) => {
            const goals = [...m.superkup_goals].sort(
              (x, y) => (x.minute ?? 0) + (x.extra ?? 0) / 100 - ((y.minute ?? 0) + (y.extra ?? 0) / 100),
            );
            const date = fmtDate(m.match_date);
            const hasPen = m.pen_home != null && m.pen_away != null;
            return (
              <div key={m.id} className="border-t border-border">
                <div className="grid grid-cols-[3.75rem_1fr_4.5rem] items-center gap-2 px-3 py-3 sm:grid-cols-[6rem_1fr_6rem] sm:px-5">
                  <span className="text-[10px] leading-tight tabular-nums text-muted-foreground sm:text-xs">
                    {date ?? "—"}
                    <span className="block text-[9px] font-semibold uppercase sm:text-[10px]">{matchLabel(f, m)}</span>
                  </span>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
                    <span className="flex items-center justify-end gap-2 text-right text-xs font-medium sm:text-sm">
                      <span className="hidden sm:inline">{m.home}</span>
                      <Crest name={m.home} size="size-7 sm:size-6" />
                    </span>
                    <span className="flex min-w-14 flex-col items-center">
                      <span className="w-full rounded-md bg-muted px-2 py-1 text-center text-sm font-bold tabular-nums">
                        {m.score_home != null && m.score_away != null ? `${m.score_home}:${m.score_away}` : "–"}
                      </span>
                      {hasPen && (
                        <span className="mt-0.5 whitespace-nowrap text-[9px] font-semibold uppercase text-muted-foreground">
                          pen. {m.pen_home}:{m.pen_away}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2 text-xs font-medium sm:text-sm">
                      <Crest name={m.away} size="size-7 sm:size-6" />
                      <span className="hidden sm:inline">{m.away}</span>
                    </span>
                  </div>

                  <span className="text-right text-sm tabular-nums">
                    {m.attendance != null ? fmtNum(m.attendance) : ""}
                  </span>
                </div>

                {(m.stadium || goals.length > 0) && (
                  <div className="bg-muted/50 px-3 pb-4 pt-3 sm:px-5">
                    <p className="mb-2 text-center text-xs font-semibold text-muted-foreground">
                      {m.home} – {m.away}
                      {m.stadium ? ` · ${m.stadium}` : ""}
                    </p>
                    {goals.length > 0 && (
                      <div className="relative">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground/30"
                        />
                        <ul className="space-y-2 text-xs sm:text-sm">
                          {goals.map((g) => {
                            const isHome = g.side === "H";
                            const minute = (
                              <span className="font-semibold tabular-nums">
                                {g.minute != null ? `${g.minute}${g.extra ? `+${g.extra}` : ""}'` : ""}
                              </span>
                            );
                            const who = (
                              <span>
                                <span className="font-semibold">{g.player}</span>
                                <span className="text-muted-foreground">
                                  {g.kind === "p" ? " (pen.)" : g.kind === "o" ? " (autogol)" : ""}
                                </span>
                              </span>
                            );
                            return (
                              <li key={g.id} className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                                <div className="min-w-0 text-right">{isHome ? who : minute}</div>
                                <span className="relative z-10 flex min-w-8 justify-center">
                                  <span className="rounded-full bg-muted p-0.5">
                                    <img src={BALL_URL} alt="" className="size-5 object-contain" />
                                  </span>
                                </span>
                                <div className="min-w-0 text-left">{isHome ? minute : who}</div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {f.twoLegs && (
            <p className="border-t border-border bg-surface/60 px-5 py-2 text-center text-xs font-semibold uppercase text-muted-foreground">
              Ukupno {f.left} {f.aggLeft}:{f.aggRight} {f.right}
              {f.how === "away" ? " · pravilo gola u gostima" : ""}
            </p>
          )}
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
        <>
          <KornerSpinner />
          <SuperkupSkeleton />
        </>
      ) : isError ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Podaci trenutno nisu dostupni. Pokušaj ponovo.</p>
      ) : (
        <ul className="space-y-4">{items.map((i) => i.node)}</ul>
      )}
    </div>
  );
}
