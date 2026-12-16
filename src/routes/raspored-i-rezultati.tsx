import { Fragment, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { TableSkeleton } from "@/components/TableSkeleton";
import { LoadError } from "@/components/RouteFallbacks";
import { sameClub } from "@/lib/club-match";
import { getLeagueMatches, type LeagueMatch } from "@/lib/leaguematches.functions";
import { getMatchGoals, type MatchGoal } from "@/lib/matchgoals.functions";
import { useClubCrest } from "@/lib/use-club-crest";
import { Att, CURRENT_SEASON } from "@/components/MemberBlur";

export const Route = createFileRoute("/raspored-i-rezultati")({
  head: () => ({
    meta: [
      { title: "Raspored i rezultati 2026/27 — Korner BiH" },
      { name: "description", content: "Raspored i rezultati svih kola Premijer lige BiH 2026/27." },
      { property: "og:title", content: "Raspored i rezultati 2026/27 — Korner BiH" },
      { property: "og:description", content: "Raspored i rezultati svih kola Premijer lige BiH 2026/27." },
    ],
  }),
  errorComponent: LoadError,
  component: Raspored,
});

const LIGA_LOGO =
  "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public/slike/wwin-liga-logo.png.webp";

const BALL_URL =
  "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public/slike/lopta.webp";

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}.`;
}

function minuteOf(g: MatchGoal): string {
  return `${g.minute}${g.extra > 0 ? `+${g.extra}` : ""}'`;
}

function tagOf(g: MatchGoal): string {
  return g.kind === "penalty" ? " (pen.)" : g.kind === "own" ? " (autogol)" : "";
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

function Ball() {
  return <img src={BALL_URL} alt="" className="size-5 object-contain" />;
}

function GoalText({ g }: { g: MatchGoal }) {
  return (
    <span>
      <span className="font-semibold">{g.player}</span>
      {g.assist && g.kind !== "own" && (
        <span className="text-muted-foreground"> ({g.assist})</span>
      )}
      <span className="text-muted-foreground">{tagOf(g)}</span>
    </span>
  );
}

function Raspored() {
  const { data, isLoading } = useQuery({
    queryKey: ["league-matches"],
    queryFn: () => getLeagueMatches(),
  });
  const { data: goalsData } = useQuery({
    queryKey: ["match-goals"],
    queryFn: () => getMatchGoals(),
  });
  const crestFor = useClubCrest();
  // null = automatski aktuelno kolo; inače ono koje je korisnik izabrao ("all" = sva kola)
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const rows = data ?? [];
  const goals = goalsData ?? [];

  const groups = new Map<number, LeagueMatch[]>();
  for (const m of rows) {
    const r = m.round ?? 0;
    groups.set(r, [...(groups.get(r) ?? []), m]);
  }
  const rounds = [...groups.keys()].sort((a, b) => a - b);

  // Aktuelno kolo: prvo kolo koje još ima utakmicu od danas nadalje; ako ih nema, posljednje kolo
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const lastDate = (r: number) =>
    Math.max(...(groups.get(r) ?? []).map((m) => new Date(m.match_date).getTime() || 0));
  const current = rounds.find((r) => r > 0 && lastDate(r) >= todayStart.getTime()) ?? rounds[rounds.length - 1];
  const active =
    sel === "all" || (sel !== null && rounds.some((r) => String(r) === sel)) ? sel! : String(current ?? "");
  const shown = active === "all" ? rounds : rounds.filter((r) => String(r) === active);
  const idx = rounds.findIndex((r) => String(r) === active);
  const go = (d: number) => {
    const next = rounds[idx + d];
    if (next !== undefined) setSel(String(next));
  };

  const goalsOf = (m: LeagueMatch) =>
    m.round === null
      ? []
      : goals
          .filter((g) => g.round === m.round && sameClub(g.home, m.home) && sameClub(g.away, m.away))
          .sort((a, b) => a.minute - b.minute || a.extra - b.extra);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const attText = (n: number) => <Att n={n} season={CURRENT_SEASON} />;

  const Crest = ({ club }: { club: string }) => {
    const c = crestFor(club);
    return c ? (
      <img src={c} alt="" className="size-6 shrink-0 object-contain" />
    ) : (
      <span className="size-6 shrink-0" />
    );
  };

  // Veći grb za mobitel; ako grba nema, krug s inicijalima
  const MobileCrest = ({ club }: { club: string }) => {
    const c = crestFor(club);
    return c ? (
      <img src={c} alt="" className="size-8 shrink-0 object-contain" />
    ) : (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
        {initials(club)}
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-5 pt-3">
        <p className="kicker">Raspored i rezultati</p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl uppercase sm:text-4xl">
          <img src={LIGA_LOGO} alt="Premijer liga" className="h-10 w-auto shrink-0 object-contain sm:h-14" />
          Premijer liga 2026/27
        </h1>
      </div>

      {rounds.length > 0 && (
        <div className="mb-5 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={idx <= 0}
            aria-label="Prethodno kolo"
            title="Prethodno kolo"
            className="flex size-10 items-center justify-center rounded-md border border-border bg-card hover:bg-muted disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-card"
          >
            <ChevronLeft className="size-5" />
          </button>
          <select
            id="kolo"
            aria-label="Kolo"
            value={active}
            onChange={(e) => setSel(e.target.value)}
            className="h-10 min-w-36 rounded-md border border-border bg-card px-3 text-center text-sm font-bold uppercase"
          >
            <option value="all">Sva kola</option>
            {rounds.map((r) => (
              <option key={r} value={r}>
                {r === 0 ? "Bez kola" : `${r}. kolo`}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={idx < 0 || idx >= rounds.length - 1}
            aria-label="Sljedeće kolo"
            title="Sljedeće kolo"
            className="flex size-10 items-center justify-center rounded-md border border-border bg-card hover:bg-muted disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-card"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card">
          <TableSkeleton rows={6} cols={4} />
        </div>
      ) : rounds.length === 0 ? (
        <p className="border-y border-border py-8 text-muted-foreground">Još nema utakmica.</p>
      ) : (
        shown.map((r) => (
          <section key={r} className="mb-8 rounded-lg border border-border bg-card">
            <h2 className="border-b border-border px-4 py-3 font-display text-lg font-bold uppercase">
              {r === 0 ? "Bez kola" : `${r}. kolo`}
            </h2>

            {/* ---- Mobitel: grbovi, rezultat i klik na strijelce ---- */}
            <div className="sm:hidden">
              <div className="grid grid-cols-[3.75rem_1fr_4rem] items-center gap-2 px-3 py-2 text-xs uppercase text-muted-foreground">
                <span>Datum</span>
                <span className="text-center">Utakmica</span>
                <span className="text-right">Gledalaca</span>
              </div>

              {groups.get(r)!.map((m) => {
                const mg = goalsOf(m);
                const hasResult = m.score_home !== null && m.score_away !== null;
                const goalless = hasResult && m.score_home === 0 && m.score_away === 0;
                const canOpen = mg.length > 0 || (hasResult && !goalless);
                const isOpen = canOpen && open.has(m.id);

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
                      </span>

                      <div className="flex items-center justify-center gap-2">
                        <span className="flex flex-1 justify-end" title={m.home}>
                          <MobileCrest club={m.home} />
                        </span>
                        <span className="min-w-14 rounded-md bg-muted px-2 py-1 text-center text-sm font-bold tabular-nums">
                          {hasResult ? `${m.score_home}:${m.score_away}` : "–"}
                        </span>
                        <span className="flex flex-1" title={m.away}>
                          <MobileCrest club={m.away} />
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-1 text-sm tabular-nums">
                        <span>{attText(m.attendance)}</span>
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
                          {m.home} – {m.away}
                        </p>
                        {mg.length === 0 ? (
                          <p className="text-center text-sm text-muted-foreground">
                            Strijelci još nisu uneseni.
                          </p>
                        ) : (
                          <div className="relative">
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground/30"
                            />
                            <ul className="space-y-2 text-xs">
                              {mg.map((g) => {
                                const isHome = sameClub(g.team, m.home);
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
                                        <Ball />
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
                        )}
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
                  {groups.get(r)!.map((m) => {
                    const mg = goalsOf(m);
                    const hasResult = m.score_home !== null && m.score_away !== null;
                    const goalless = hasResult && m.score_home === 0 && m.score_away === 0;
                    const canOpen = mg.length > 0 || (hasResult && !goalless);
                    const isOpen = canOpen && open.has(m.id);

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
                          <td className="whitespace-nowrap px-4 py-3">{fmtDate(m.match_date)}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="flex flex-1 items-center justify-end gap-2 text-right font-medium">
                                {m.home}
                                <Crest club={m.home} />
                              </span>
                              <span className="min-w-14 text-center font-bold">
                                {hasResult ? `${m.score_home}:${m.score_away}` : "–"}
                              </span>
                              <span className="flex flex-1 items-center gap-2 font-medium">
                                <Crest club={m.away} />
                                {m.away}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="inline-flex items-center justify-end gap-2">
                              {attText(m.attendance)}
                              <span className="inline-flex size-4 shrink-0 items-center justify-center">
                                {canOpen && (
                                  <ChevronDown
                                    className={`size-4 transition-transform ${
                                      isOpen
                                        ? "rotate-180 text-primary-foreground"
                                        : "text-muted-foreground"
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
                              {mg.length === 0 ? (
                                <p className="text-center text-sm text-muted-foreground">
                                  Strijelci još nisu uneseni.
                                </p>
                              ) : (
                                <div className="relative">
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground/30"
                                  />
                                  <ul className="space-y-2 text-xs">
                                    {mg.map((g) => {
                                      const isHome = sameClub(g.team, m.home);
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
                                              <Ball />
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
                              )}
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
        ))
      )}
    </div>
  );
}
