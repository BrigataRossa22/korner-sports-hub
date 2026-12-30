import { Fragment, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { TableSkeleton } from "@/components/TableSkeleton";
import { normClub, sameClub } from "@/lib/club-match";
import { getCupGoals, type CupGoal } from "@/lib/cupgoals.functions";
import { getCupMatches, type CupMatch } from "@/lib/cupmatches.functions";
import { useClubCrest } from "@/lib/use-club-crest";
import { Att, Gate, isFreeCupSeason } from "@/components/MemberBlur";

// Aktuelna sezona kupa. Kad počne nova sezona, promijeni ovu oznaku.
export const CURRENT_CUP_SEASON = "2026-27";

const KEY = "kup-sezona";

const BALL_URL =
  "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public/slike/lopta.webp";

export const ROUNDS: { key: string; title: string }[] = [
  { key: "Q1", title: "Q1" },
  { key: "Q2", title: "Q2" },
  { key: "1/32", title: "1/32 finala" },
  { key: "1/16", title: "1/16 finala" },
  { key: "1/8", title: "1/8 finala" },
  { key: "1/4", title: "Četvrtfinale" },
  { key: "1/2", title: "Polufinale" },
  { key: "Finale", title: "Finale" },
];

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${d.getFullYear()}.`;
}

function minuteOf(g: CupGoal): string {
  return `${g.minute}${g.extra > 0 ? `+${g.extra}` : ""}'`;
}

function tagOf(g: CupGoal): string {
  return g.kind === "p" ? " (pen.)" : g.kind === "o" ? " (autogol)" : "";
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

function GoalText({ g }: { g: CupGoal }) {
  return (
    <span>
      <span className="font-semibold">
        <Gate free={isFreeCupSeason(g.season)} fake="Ime Prezime">
          {g.player}
        </Gate>
      </span>
      <span className="text-muted-foreground">{tagOf(g)}</span>
    </span>
  );
}

/** Za prikaz: bez dodataka "(novi)" / "(stari)" koji u bazi služe samo za razlikovanje klubova. */
const shown = (n: string) => n.replace(/\s*\((novi|stari)\)\s*/gi, " ").trim();

function Team({ name, crest, align }: { name: string; crest: string; align: "left" | "right" }) {
  const img = crest ? (
    <img src={crest} alt="" className="size-6 shrink-0 object-contain" />
  ) : (
    <span className="size-6 shrink-0" />
  );
  return (
    <span
      className={`flex flex-1 items-center gap-2 font-medium ${
        align === "right" ? "justify-end text-right" : "justify-start text-left"
      }`}
    >
      {align === "right" ? (
        <>
          {shown(name)}
          {img}
        </>
      ) : (
        <>
          {img}
          {shown(name)}
        </>
      )}
    </span>
  );
}

// Grb za mobitel; ako ga nema, krug s inicijalima
function MobileCrest({ name, crest }: { name: string; crest: string }) {
  return crest ? (
    <img src={crest} alt="" className="size-8 shrink-0 object-contain" />
  ) : (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
      {initials(name)}
    </span>
  );
}

type Leg = { leg: 1 | 2; aggregate: string | null };

/** Za parove koji se igraju dva puta u istoj rundi: koji je meč i ukupan rezultat. */
function legInfo(rows: CupMatch[]): Map<string, Leg> {
  const byPair = new Map<string, CupMatch[]>();
  for (const m of rows) {
    const key = [normClub(m.home), normClub(m.away)].sort().join("|");
    byPair.set(key, [...(byPair.get(key) ?? []), m]);
  }

  const out = new Map<string, Leg>();
  for (const legs of byPair.values()) {
    if (legs.length !== 2) continue;
    const [first, second] = [...legs].sort((a, b) => a.match_date.localeCompare(b.match_date));
    if (!first || !second) continue;

    let aggregate: string | null = null;
    if (
      first.score_home !== null &&
      first.score_away !== null &&
      second.score_home !== null &&
      second.score_away !== null
    ) {
      const h = second.score_home + first.score_away;
      const a = second.score_away + first.score_home;
      aggregate = `${h}:${a}`;
    }
    out.set(first.id, { leg: 1, aggregate: null });
    out.set(second.id, { leg: 2, aggregate });
  }
  return out;
}

export function RoundTable({
  title,
  rows,
  goals,
}: {
  title: string;
  rows: CupMatch[];
  goals: CupGoal[];
}) {
  const crestFor = useClubCrest(rows[0]?.season);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const legs = legInfo(rows);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const goalsOf = (m: CupMatch) =>
    goals
      .filter(
        (g) =>
          g.season === m.season &&
          g.round === m.round &&
          sameClub(g.home, m.home) &&
          sameClub(g.away, m.away),
      )
      .sort((a, b) => a.minute - b.minute || a.extra - b.extra);

  const attText = (n: number, s: string) => <Att cup n={n} season={s} />;

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <h2 className="border-b border-border bg-surface/60 px-4 py-3 font-display text-lg font-bold uppercase">
        {title}
      </h2>

      {/* ---- Mobitel: grbovi, rezultat i klik na strijelce ---- */}
      <div className="sm:hidden">
        <div className="grid grid-cols-[3.75rem_1fr_4rem] items-center gap-2 px-3 py-2 text-xs uppercase text-muted-foreground">
          <span>Datum</span>
          <span className="text-center">Utakmica</span>
          <span className="text-right">Gledalaca</span>
        </div>

        {rows.map((m) => {
          const mg = goalsOf(m);
          const canOpen = mg.length > 0;
          const isOpen = canOpen && open.has(m.id);
          const leg = legs.get(m.id);
          const hasPen = m.pen_home != null && m.pen_away != null;

          return (
            <div key={m.id} className="border-t border-border">
              <div
                className={`grid grid-cols-[3.75rem_1fr_4rem] items-center gap-2 px-3 py-3 ${
                  canOpen ? "cursor-pointer" : ""
                } ${isOpen ? "bg-muted" : ""}`}
                role={canOpen ? "button" : undefined}
                tabIndex={canOpen ? 0 : undefined}
                aria-expanded={canOpen ? isOpen : undefined}
                onClick={canOpen ? () => toggle(m.id) : undefined}
                onKeyDown={
                  canOpen
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggle(m.id);
                        }
                      }
                    : undefined
                }
              >
                <span className="text-[10px] leading-tight text-muted-foreground tabular-nums">
                  {fmtDate(m.match_date)}
                  {leg && (
                    <span className="block text-[9px] font-semibold uppercase">
                      {leg.leg}. meč
                    </span>
                  )}
                </span>

                <div className="flex items-center justify-center gap-2">
                  <span className="flex flex-1 justify-end" title={shown(m.home)}>
                    <MobileCrest name={m.home} crest={m.home_crest || crestFor(m.home)} />
                  </span>
                  <span className="flex min-w-14 flex-col items-center">
                    <span className="w-full rounded-md bg-muted px-2 py-1 text-center text-sm font-bold tabular-nums">
                      {m.score_home !== null && m.score_away !== null
                        ? `${m.score_home}:${m.score_away}`
                        : "–"}
                    </span>
                    {hasPen && (
                      <span className="mt-0.5 whitespace-nowrap text-[9px] font-semibold uppercase text-muted-foreground">
                        pen. {m.pen_home}:{m.pen_away}
                      </span>
                    )}
                    {leg?.aggregate && (
                      <span className="mt-0.5 whitespace-nowrap text-[9px] font-semibold uppercase text-muted-foreground">
                        ukupno {leg.aggregate}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-1" title={shown(m.away)}>
                    <MobileCrest name={m.away} crest={m.away_crest || crestFor(m.away)} />
                  </span>
                </div>

                <div className="flex items-center justify-end gap-1 text-sm tabular-nums">
                  <span>{attText(m.attendance, m.season)}</span>
                  <span className="inline-flex size-4 shrink-0 items-center justify-center">
                    {canOpen && (
                      <ChevronDown
                        className={`size-4 text-muted-foreground transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    )}
                  </span>
                </div>
              </div>

              {isOpen && (
                <div className="bg-muted px-3 pb-4 pt-1">
                  <p className="mb-3 text-center text-xs font-semibold text-muted-foreground">
                    {shown(m.home)} – {shown(m.away)}
                  </p>
                  <div className="relative">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground/30"
                    />
                    <ul className="space-y-2 text-xs">
                      {mg.map((g) => {
                        const isHome = g.side === "H";
                        const minute = (
                          <span className="font-semibold tabular-nums">{minuteOf(g)}</span>
                        );
                        return (
                          <li
                            key={g.id}
                            className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3"
                          >
                            <div className="min-w-0 text-right">
                              {isHome ? <GoalText g={g} /> : minute}
                            </div>
                            <span className="relative z-10 flex min-w-8 justify-center">
                              <span className="rounded-full bg-muted p-0.5">
                                <img src={BALL_URL} alt="" className="size-5 object-contain" />
                              </span>
                            </span>
                            <div className="min-w-0 text-left">
                              {isHome ? minute : <GoalText g={g} />}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ---- Računar: tabela kao do sada ---- */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[560px] text-sm tabular-nums">
          <thead>
            <tr className="text-xs uppercase text-muted-foreground">
              <th className="px-4 py-2 text-left">Datum</th>
              <th className="px-4 py-2 text-center">Utakmica</th>
              <th className="px-4 py-2 text-right">Gledalaca</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const mg = goalsOf(m);
              const canOpen = mg.length > 0;
              const isOpen = canOpen && open.has(m.id);
              const leg = legs.get(m.id);
              const hasPen = m.pen_home != null && m.pen_away != null;
              const rowStyle = isOpen
                ? "bg-primary text-primary-foreground"
                : canOpen
                  ? "hover:bg-muted/40"
                  : "";

              return (
                <Fragment key={m.id}>
                  <tr
                    className={`border-t border-border ${canOpen ? "cursor-pointer" : ""} ${rowStyle}`}
                    onClick={canOpen ? () => toggle(m.id) : undefined}
                    onKeyDown={
                      canOpen
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggle(m.id);
                            }
                          }
                        : undefined
                    }
                    tabIndex={canOpen ? 0 : undefined}
                    aria-expanded={canOpen ? isOpen : undefined}
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      {fmtDate(m.match_date)}
                      {leg && (
                        <span className="block text-[10px] font-semibold uppercase opacity-70">
                          {leg.leg}. meč
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Team name={m.home} crest={m.home_crest || crestFor(m.home)} align="right" />
                        <span className="flex min-w-14 flex-col items-center whitespace-nowrap">
                          <span className="font-bold">
                            {m.score_home !== null && m.score_away !== null
                              ? `${m.score_home}:${m.score_away}`
                              : "–"}
                          </span>
                          {hasPen && (
                            <span className="text-[10px] font-semibold uppercase opacity-70">
                              pen. {m.pen_home}:{m.pen_away}
                            </span>
                          )}
                          {leg?.aggregate && (
                            <span className="text-[10px] font-semibold uppercase opacity-70">
                              ukupno {leg.aggregate}
                            </span>
                          )}
                        </span>
                        <Team name={m.away} crest={m.away_crest || crestFor(m.away)} align="left" />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center justify-end gap-2">
                        {attText(m.attendance, m.season)}
                        <span className="inline-flex size-4 shrink-0 items-center justify-center">
                          {canOpen && (
                            <ChevronDown
                              className={`size-4 transition-transform ${
                                isOpen ? "rotate-180 text-primary-foreground" : "text-muted-foreground"
                              }`}
                            />
                          )}
                        </span>
                      </span>
                    </td>
                  </tr>

                  {isOpen && (
                    <tr className="text-foreground">
                      <td className="bg-muted" />
                      <td className="bg-muted px-4 py-4">
                        <div className="relative">
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground/30"
                          />
                          <ul className="space-y-2 text-xs">
                            {mg.map((g) => {
                              const isHome = g.side === "H";
                              const minute = (
                                <span className="font-semibold tabular-nums">{minuteOf(g)}</span>
                              );
                              return (
                                <li
                                  key={g.id}
                                  className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3"
                                >
                                  <div className="min-w-0 text-right">
                                    {isHome ? <GoalText g={g} /> : minute}
                                  </div>
                                  <span className="relative z-10 flex min-w-14 justify-center">
                                    <span className="rounded-full bg-muted p-0.5">
                                      <img src={BALL_URL} alt="" className="size-5 object-contain" />
                                    </span>
                                  </span>
                                  <div className="min-w-0 text-left">
                                    {isHome ? minute : <GoalText g={g} />}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </td>
                      <td className="bg-muted" />
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** < 1/16 finala > : listanje po krugovima takmičenja */
function RoundNav({
  options,
  active,
  onPick,
}: {
  options: { key: string; title: string }[];
  active: string;
  onPick: (key: string) => void;
}) {
  const idx = options.findIndex((o) => o.key === active);
  const go = (d: number) => {
    const next = options[idx + d];
    if (next) onPick(next.key);
  };
  const btn =
    "flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card hover:bg-muted disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-card";
  return (
    <div className="mt-6 flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => go(-1)}
        disabled={idx <= 0}
        aria-label="Prethodni krug"
        title="Prethodni krug"
        className={btn}
      >
        <ChevronLeft className="size-5" />
      </button>
      <select
        aria-label="Krug takmičenja"
        value={active}
        onChange={(e) => onPick(e.target.value)}
        className="h-10 min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-center text-sm font-bold uppercase sm:max-w-xs sm:min-w-48 sm:flex-none"
      >
        <option value="all">Svi krugovi</option>
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.title}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => go(1)}
        disabled={idx < 0 || idx >= options.length - 1}
        aria-label="Sljedeći krug"
        title="Sljedeći krug"
        className={btn}
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}

type CrestFn = ReturnType<typeof useClubCrest>;

/** Top 10 strijelaca jedne sezone Kupa BiH (autogolovi se ne računaju). */
function CupScorers({ season, goals, crestFor }: { season: string; goals: CupGoal[]; crestFor: CrestFn }) {
  const map = new Map<string, { player: string; club: string; goals: number; pens: number }>();
  for (const g of goals) {
    if (g.season !== season || g.kind === "o") continue;
    const club = g.side === "H" ? g.home : g.away;
    const key = `${g.player}|${normClub(club)}`;
    const e = map.get(key) ?? { player: g.player, club, goals: 0, pens: 0 };
    e.goals += 1;
    if (g.kind === "p") e.pens += 1;
    map.set(key, e);
  }
  const rows = [...map.values()]
    .sort((a, b) => b.goals - a.goals || a.pens - b.pens || a.player.localeCompare(b.player, "bs"))
    .slice(0, 10);

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <h2 className="border-b border-border bg-surface/60 px-4 py-3 font-display text-lg font-bold uppercase">
        Najbolji strijelci Kupa {season}
      </h2>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Strijelci za ovu sezonu još nisu uneseni.</p>
      ) : (
        <ol>
          {rows.map((r, i) => {
            const crest = crestFor(r.club);
            return (
              <li
                key={`${r.player}|${r.club}`}
                className={`flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0 ${
                  i === 0 ? "bg-primary/5" : ""
                }`}
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    i === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {i + 1}
                </span>
                {crest ? (
                  <img src={crest} alt="" className="size-8 shrink-0 object-contain" />
                ) : (
                  <span className="size-8 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    <Gate free={isFreeCupSeason(season)} fake="Ime Prezime">
                      {r.player}
                    </Gate>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{shown(r.club)}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="inline-flex min-w-10 items-center justify-center rounded-full bg-primary/10 px-3 py-1 text-lg font-bold tabular-nums text-primary">
                    {r.goals}
                  </span>
                  {r.pens > 0 && (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">od toga {r.pens} pen.</span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
        Autogolovi se ne računaju.
      </p>
    </section>
  );
}

type Scope = "current" | "archive" | "all";

export function CupMatches({ scope = "all" }: { scope?: Scope }) {
  const { data, isLoading } = useQuery({
    queryKey: ["cup-matches"],
    queryFn: () => getCupMatches(),
  });
  const { data: goalsData } = useQuery({
    queryKey: ["cup-goals"],
    queryFn: () => getCupGoals(),
  });
  const rows = data ?? [];
  const goals = goalsData ?? [];

  const allSeasons = [...new Set(rows.map((m) => m.season))].sort((a, b) => b.localeCompare(a));
  const seasons =
    scope === "archive" ? allSeasons.filter((s) => s !== CURRENT_CUP_SEASON) : allSeasons;

  const [view, setView] = useState<"utakmice" | "statistika">("utakmice");
  const [picked, setPicked] = useState("");
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) setPicked(saved);
    } catch {
      /* ignoriši */
    }
  }, []);
  const choose = (s: string) => {
    setPicked(s);
    try {
      sessionStorage.setItem(KEY, s);
    } catch {
      /* ignoriši */
    }
  };

  const season =
    scope === "current"
      ? CURRENT_CUP_SEASON
      : seasons.includes(picked)
        ? picked
        : (seasons[0] ?? "");
  const seasonIdx = seasons.indexOf(season);
  const inSeason = rows.filter((m) => m.season === season);
  const crestForSeason = useClubCrest(season);

  const known = new Set(ROUNDS.map((r) => r.key));
  const extra = [...new Set(inSeason.map((m) => m.round).filter((r) => !known.has(r)))];
  const order = [...ROUNDS, ...extra.map((r) => ({ key: r, title: r }))];

  // Krugovi koji u ovoj sezoni postoje; otvara se posljednji do kojeg se došlo u takmičenju
  const available = order.filter((o) => inSeason.some((m) => m.round === o.key));
  const [roundSel, setRoundSel] = useState<{ season: string; key: string } | null>(null);
  const lastKey = available[available.length - 1]?.key ?? "all";
  const activeRound =
    roundSel && roundSel.season === season && (roundSel.key === "all" || available.some((o) => o.key === roundSel.key))
      ? roundSel.key
      : scope === "current"
        ? lastKey
        : "all";
  const shownRounds = activeRound === "all" ? available : available.filter((o) => o.key === activeRound);
  const roundNav =
    available.length > 1 ? (
      <RoundNav options={available} active={activeRound} onPick={(key) => setRoundSel({ season, key })} />
    ) : null;

  if (isLoading) {
    return (
      <div className="mt-10 rounded-lg border border-border bg-card">
        <TableSkeleton rows={6} cols={3} />
      </div>
    );
  }

  if (scope === "current") {
    return (
      <div>
        {inSeason.length === 0 ? (
          <p className="mt-4 rounded-lg border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
            Utakmice Kupa BiH za sezonu {season} još nisu unesene.
          </p>
        ) : (
          <>
            {roundNav}
            {shownRounds.map(({ key, title }) => {
              const list = inSeason.filter((m) => m.round === key);
              return list.length ? <RoundTable key={key} title={title} rows={list} goals={goals} /> : null;
            })}
          </>
        )}
      </div>
    );
  }

  if (seasons.length === 0) {
    return (
      <p className="mt-10 rounded-lg border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
        Za Kup BiH još nema unesenih sezona.
      </p>
    );
  }

  return (
    <div className="mx-auto mt-8 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold uppercase">Kup BiH {season}</h2>
        <div className="flex items-center gap-2">
          <label htmlFor="kup-sezona" className="text-xs font-semibold uppercase text-muted-foreground">
            Sezona
          </label>
          <button
            type="button"
            onClick={() => choose(seasons[seasonIdx + 1])}
            disabled={seasonIdx < 0 || seasonIdx >= seasons.length - 1}
            aria-label="Prethodna sezona"
            title="Prethodna sezona"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card hover:bg-muted disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-card"
          >
            <ChevronLeft className="size-4" />
          </button>
          <select
            id="kup-sezona"
            value={season}
            onChange={(e) => choose(e.target.value)}
            className="rounded-full border border-border bg-card px-4 py-1.5 text-sm font-semibold"
          >
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => choose(seasons[seasonIdx - 1])}
            disabled={seasonIdx <= 0}
            aria-label="Sljedeća sezona"
            title="Sljedeća sezona"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card hover:bg-muted disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-card"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-muted p-1 sm:inline-grid">
        {(
          [
            { key: "utakmice", label: "Sve utakmice" },
            { key: "statistika", label: "Statistika" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setView(t.key)}
            className={`rounded-full px-5 py-2 text-xs font-bold uppercase transition-colors sm:px-8 sm:text-sm ${
              view === t.key
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {view === "statistika" ? (
        <CupScorers season={season} goals={goals} crestFor={crestForSeason} />
      ) : (
        <>
          {roundNav}
          {shownRounds.map(({ key, title }) => {
            const list = inSeason.filter((m) => m.round === key);
            return list.length ? <RoundTable key={key} title={title} rows={list} goals={goals} /> : null;
          })}
        </>
      )}
    </div>
  );
}
