import { useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { ROUNDS, RoundTable } from "@/components/CupMatches";
import { LoadError } from "@/components/RouteFallbacks";
import { TableLegend } from "@/components/TableLegend";
import { TableSkeleton } from "@/components/TableSkeleton";
import { sameClub } from "@/lib/club-match";
import { getPublicContent } from "@/lib/content.functions";
import { getCupGoals } from "@/lib/cupgoals.functions";
import { getCupMatches } from "@/lib/cupmatches.functions";
import { getEuroMatches, type EuroMatch } from "@/lib/euromatches.functions";
import { getLeagueMatches } from "@/lib/leaguematches.functions";
import { getMatchGoals } from "@/lib/matchgoals.functions";
import { toneOf, TONE_BG } from "@/lib/relegation";
import { compareGroups } from "@/lib/season-groups";
import { getSeasonGoals, type SeasonGoal } from "@/lib/seasongoals.functions";
import { getSeasonMatches, type SeasonMatch } from "@/lib/seasonmatches.functions";
import { getSeasonStandings } from "@/lib/seasons.functions";
import { useClubCrest } from "@/lib/use-club-crest";
import { Att, Gate, isFreeSeason } from "@/components/MemberBlur";

export const Route = createFileRoute("/arhiva/$season/$club")({
  head: ({ params }) => ({
    meta: [{ title: `${params.club} ${params.season} — Korner BiH` }],
  }),
  errorComponent: LoadError,
  component: ArhivaKlub,
});

// Tekuća sezona: utakmice i golovi su u tabelama club_matches i match_goals
const CURRENT_SEASON = "2026-27";

const BALL_URL =
  "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public/slike/lopta.webp";

type Tab = "liga" | "kup" | "evropa";

const TAB_LABEL: Record<Tab, string> = { liga: "Liga", kup: "Kup BiH", evropa: "Evropa" };

const COMPETITIONS: { key: EuroMatch["competition"]; title: string }[] = [
  { key: "LP", title: "Liga prvaka" },
  { key: "LE", title: "Liga Evrope" },
  { key: "KL", title: "Konferencijska liga" },
  { key: "KPK", title: "Kup pobjednika kupova" },
];

const WIN = "text-green-600 dark:text-green-500";
const DRAW = "text-yellow-600 dark:text-yellow-400";
const LOSS = "text-red-600 dark:text-red-500";

const ns = (s: string) => s.replace(/[–—]/g, "-").trim();

function flagSrc(flag: string): string {
  if (!flag) return "";
  return flag.startsWith("http") ? flag : `https://flagcdn.com/w40/${flag.toLowerCase()}.png`;
}

type StRow = {
  id: string;
  position: number;
  team: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  points: number;
  penalty: number;
  grp: string;
};

// Tabela sezone (prilagođena mobitelu); klub u fokusu je istaknut
function SeasonTable({
  list,
  season,
  isMine,
  mark = false,
}: {
  list: StRow[];
  season: string;
  isMine: (team: string) => boolean;
  mark?: boolean;
}) {
  const crestFor = useClubCrest(season);
  return (
    <>
    <table className="w-full table-fixed border-collapse text-xs tabular-nums sm:text-sm">
      <thead>
        <tr className="border-b border-border bg-surface text-[10px] uppercase text-muted-foreground sm:text-xs">
          <th className="w-7 px-1 py-2 text-center sm:w-10 sm:px-2 sm:py-2.5">#</th>
          <th className="px-1 py-2 text-left sm:px-2 sm:py-2.5">Klub</th>
          <th className="w-7 px-0.5 py-2 text-center sm:w-10 sm:px-1 sm:py-2.5">Ut</th>
          <th className={`w-7 px-0.5 py-2 text-center sm:w-10 sm:px-1 sm:py-2.5 ${WIN}`}>P</th>
          <th className={`w-7 px-0.5 py-2 text-center sm:w-10 sm:px-1 sm:py-2.5 ${DRAW}`}>N</th>
          <th className={`w-7 px-0.5 py-2 text-center sm:w-10 sm:px-1 sm:py-2.5 ${LOSS}`}>I</th>
          <th className="hidden w-16 px-1 py-2.5 text-center sm:table-cell">Golovi</th>
          <th className="hidden w-12 px-1 py-2.5 text-center sm:table-cell">GR</th>
          <th className="w-9 px-1 py-2 text-center sm:w-12 sm:px-2 sm:py-2.5">Bod</th>
        </tr>
      </thead>
      <tbody>
        {list.map((r) => {
          const me = isMine(r.team);
          const crest = crestFor(r.team);
          const gd = r.gf - r.ga;
          const tone = mark ? toneOf(season, r.position) : "";
          return (
            <tr
              key={r.id}
              className={`border-b border-border/70 last:border-0 ${
                tone ? TONE_BG[tone] : me ? "bg-primary/10" : ""
              } ${me ? "font-bold" : ""}`}
            >
              <td
                className={`px-1 py-2 text-center sm:px-2 sm:py-2.5 ${
                  me ? "border-l-4 border-primary text-primary" : "border-l-4 border-transparent font-semibold"
                }`}
              >
                {r.position}
              </td>
              <td className="px-1 py-2 sm:px-2 sm:py-2.5">
                <Link
                  to="/arhiva/$season/$club"
                  params={{ season, club: r.team }}
                  replace
                  className="flex min-w-0 items-center gap-1.5 hover:underline sm:gap-2"
                >
                  {crest ? (
                    <img src={crest} alt="" className="size-5 shrink-0 object-contain sm:size-6" />
                  ) : (
                    <span className="size-5 shrink-0 sm:size-6" />
                  )}
                  <span className="truncate">{r.team}</span>
                  {r.penalty > 0 && (
                    <span
                      className="shrink-0 text-[10px] font-medium text-muted-foreground sm:text-xs"
                      title="Oduzeti bodovi"
                    >
                      (−{r.penalty})
                    </span>
                  )}
                </Link>
              </td>
              <td className="px-0.5 py-2 text-center sm:px-1 sm:py-2.5">{r.played}</td>
              <td className="px-0.5 py-2 text-center sm:px-1 sm:py-2.5">{r.wins}</td>
              <td className="px-0.5 py-2 text-center sm:px-1 sm:py-2.5">{r.draws}</td>
              <td className="px-0.5 py-2 text-center sm:px-1 sm:py-2.5">{r.losses}</td>
              <td className="hidden whitespace-nowrap px-1 py-2.5 text-center sm:table-cell">
                {r.gf}:{r.ga}
              </td>
              <td className="hidden px-1 py-2.5 text-center sm:table-cell">
                {gd > 0 ? "+" : ""}
                {gd}
              </td>
              <td className="px-1 py-2 text-center font-bold text-primary sm:px-2 sm:py-2.5">
                {r.points}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
    {mark && (
      <TableLegend
        season={season}
        positions={list.map((r) => r.position)}
        current={season === CURRENT_SEASON}
      />
    )}
    </>
  );
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}.`;
}

function minuteOf(g: SeasonGoal): string {
  return `${g.minute}${g.extra > 0 ? `+${g.extra}` : ""}'`;
}

function tagOf(g: SeasonGoal): string {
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

function ArhivaKlub() {
  const router = useRouter();
  const { season, club } = Route.useParams();
  const crestFor = useClubCrest();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<Tab | "">("");

  const isCurrent = season === CURRENT_SEASON;

  const { data: pastData, isLoading: pastLoading } = useQuery({
    queryKey: ["season-matches", season],
    queryFn: () => getSeasonMatches({ data: { season } }),
    enabled: !isCurrent,
  });
  const { data: pastGoals } = useQuery({
    queryKey: ["season-goals", season],
    queryFn: () => getSeasonGoals({ data: { season } }),
    enabled: !isCurrent,
  });
  const { data: curMatches, isLoading: curLoading } = useQuery({
    queryKey: ["league-matches"],
    queryFn: () => getLeagueMatches(),
    enabled: isCurrent,
  });
  const { data: curGoals } = useQuery({
    queryKey: ["match-goals"],
    queryFn: () => getMatchGoals(),
    enabled: isCurrent,
  });

  const { data: pastStand } = useQuery({
    queryKey: ["season-standings"],
    queryFn: () => getSeasonStandings(),
    enabled: !isCurrent,
  });
  const { data: curContent } = useQuery({
    queryKey: ["korner-content"],
    queryFn: () => getPublicContent(),
    enabled: isCurrent,
  });
  const { data: cup } = useQuery({ queryKey: ["cup-matches"], queryFn: () => getCupMatches() });
  const { data: cupGoals } = useQuery({ queryKey: ["cup-goals"], queryFn: () => getCupGoals() });
  const { data: euro } = useQuery({ queryKey: ["euro-matches"], queryFn: () => getEuroMatches() });

  const isLoading = isCurrent ? curLoading : pastLoading;

  // Tekuću sezonu pretvaramo u isti oblik kao arhivu, pa se prikazuje potpuno isto
  const data: SeasonMatch[] | undefined = isCurrent
    ? curMatches?.map((m) => ({
        id: m.id,
        season,
        round: m.round,
        match_date: m.match_date,
        home: m.home,
        away: m.away,
        score_home: m.score_home,
        score_away: m.score_away,
        attendance: m.attendance,
      }))
    : pastData;
  const goalsData: SeasonGoal[] | undefined = isCurrent
    ? curGoals?.map((g) => ({
        id: g.id,
        season,
        round: g.round,
        home: g.home,
        away: g.away,
        side: sameClub(g.team, g.home) ? ("H" as const) : ("A" as const),
        player: g.player,
        minute: g.minute,
        extra: g.extra,
        kind: g.kind === "penalty" ? ("p" as const) : g.kind === "own" ? ("o" as const) : ("g" as const),
      }))
    : pastGoals;

  // Isti klub pod različitim imenima ("Slavija" i "Slavija Sarajevo") se prepoznaje kao isti
  const isMine = (name: string) => sameClub(name, club);
  const mine = (data ?? []).filter((m) => isMine(m.home) || isMine(m.away));

  // Tabela sezone (arhiva ili tekuća tabela)
  const stRows: StRow[] = isCurrent
    ? (curContent?.standings ?? []).map((t, i) => ({
        id: t.id,
        position: i + 1,
        team: t.team,
        played: t.played,
        wins: t.wins,
        draws: t.draws,
        losses: t.losses,
        gf: t.goalsFor,
        ga: t.goalsAgainst,
        points: t.points,
        penalty: 0,
        grp: "",
      }))
    : (pastStand ?? [])
        .filter((r) => ns(r.season) === ns(season))
        .map((r) => ({
          id: r.id,
          position: r.position,
          team: r.team,
          played: r.played,
          wins: r.wins,
          draws: r.draws,
          losses: r.losses,
          gf: r.goals_for,
          ga: r.goals_against,
          points: r.points,
          penalty: r.penalty ?? 0,
          grp: r.grp ?? "",
        }));
  // Samo grupe (tabele) u kojima se klub nalazi
  const clubGroups = [...new Set(stRows.filter((r) => isMine(r.team)).map((r) => r.grp))].sort(
    compareGroups,
  );
  const lastGroup = clubGroups[clubGroups.length - 1];
  const finishRow =
    lastGroup === undefined ? null : (stRows.find((r) => r.grp === lastGroup && isMine(r.team)) ?? null);

  // Kup i Evropa za ovu sezonu
  const cupRows = (cup ?? []).filter(
    (m) => ns(m.season) === ns(season) && (isMine(m.home) || isMine(m.away)),
  );
  const euroRows = (euro ?? [])
    .filter((e) => ns(e.season) === ns(season) && isMine(e.club))
    .sort((a, b) => a.sort_order - b.sort_order);
  const known = new Set(ROUNDS.map((r) => r.key));
  const extraRounds = [...new Set(cupRows.map((m) => m.round).filter((r) => !known.has(r)))];
  const cupOrder = [...ROUNDS, ...extraRounds.map((r) => ({ key: r, title: r }))];

  const available: Tab[] = [];
  if (mine.length > 0) available.push("liga");
  if (cupRows.length > 0) available.push("kup");
  if (euroRows.length > 0) available.push("evropa");
  const active: Tab | "" = tab !== "" && available.includes(tab) ? tab : (available[0] ?? "");
  const showLeague = active === "liga" || available.length === 0;
  const goals = goalsData ?? [];

  let w = 0,
    d = 0,
    l = 0,
    gf = 0,
    ga = 0;
  const resultOf = (m: SeasonMatch): "W" | "D" | "L" | null => {
    if (m.score_home === null || m.score_away === null) return null;
    const home = isMine(m.home);
    const a = home ? m.score_home : m.score_away;
    const b = home ? m.score_away : m.score_home;
    return a > b ? "W" : a === b ? "D" : "L";
  };
  for (const m of mine) {
    const r = resultOf(m);
    if (!r) continue;
    const home = isMine(m.home);
    gf += home ? m.score_home! : m.score_away!;
    ga += home ? m.score_away! : m.score_home!;
    if (r === "W") w++;
    else if (r === "D") d++;
    else l++;
  }

  // Strijelci kluba u ovoj sezoni (autogolovi se ne računaju)
  const scorers = (() => {
    const map = new Map<string, { name: string; goals: number; pens: number }>();
    for (const g of goals) {
      if (g.kind === "o") continue;
      const team = g.side === "H" ? g.home : g.away;
      if (!isMine(team)) continue;
      const name = g.player.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const cur = map.get(key) ?? { name, goals: 0, pens: 0 };
      cur.goals++;
      if (g.kind === "p") cur.pens++;
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, "bs"));
  })();

  const pill: Record<string, string> = {
    W: "bg-green-500/30 text-green-700 dark:text-green-300",
    D: "bg-yellow-400/30 text-yellow-700 dark:text-yellow-300",
    L: "bg-red-500/25 text-red-700 dark:text-red-300",
  };

  const goalsOf = (m: SeasonMatch): SeasonGoal[] =>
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

  const Crest = ({ name }: { name: string }) => {
    const c = crestFor(name);
    return c ? (
      <img src={c} alt="" className="size-8 shrink-0 object-contain sm:size-7" />
    ) : (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground sm:size-7">
        {initials(name)}
      </span>
    );
  };

  const crest = crestFor(club);

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-4 sm:py-12">
      <button
        type="button"
        onClick={() => {
          // Vrati na stranicu s koje si došao (tabela, klub...); ako nema historije, na klub
          if (router.history.canGoBack()) router.history.back();
          else void router.navigate({ to: "/klub/$name", params: { name: club } });
        }}
        className="text-sm text-muted-foreground hover:underline"
      >
        ← Nazad
      </button>
      <div className="rule-top mb-4 mt-3 flex items-center gap-3 pt-3 sm:mb-5 sm:gap-4">
        {crest && <img src={crest} alt="" className="size-12 shrink-0 object-contain sm:size-16" />}
        <div className="min-w-0">
          <p className="kicker">Sezona {season}</p>
          <h1 className="mt-1 font-display text-2xl uppercase leading-tight sm:text-4xl">{club}</h1>
          {finishRow && (
            <p className="mt-1 text-sm font-semibold text-primary">
              {isCurrent ? "Trenutno" : "Završio"} {finishRow.position}. mjesto · {finishRow.points} bodova
            </p>
          )}
          {mine.length > 0 && (
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {w} pobjeda · {d} neriješeno · {l} poraza · golovi {gf}:{ga}
            </p>
          )}
        </div>
      </div>

      {clubGroups.length > 0 &&
        clubGroups.map((g) => (
          <section key={g || "liga"} className="mb-5 overflow-hidden rounded-lg border border-border bg-card sm:mb-6">
            <h2 className="border-b border-border px-3 py-2.5 font-display text-base font-bold uppercase sm:px-4 sm:py-3 sm:text-lg">
              {g ? g : `Tabela ${season}`}
            </h2>
            <SeasonTable
              list={stRows.filter((r) => r.grp === g).sort((a, b) => a.position - b.position)}
              season={season}
              isMine={isMine}
              mark={g === ""}
            />
          </section>
        ))}

      {available.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {available.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md border px-4 py-1.5 font-display text-sm font-semibold uppercase tracking-wide ${
                active === t
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:bg-muted"
              }`}
            >
              {TAB_LABEL[t]}
            </button>
          ))}
        </div>
      )}

      {active === "kup" &&
        cupOrder.map(({ key, title }) => {
          const list = cupRows.filter((m) => m.round === key);
          return list.length ? (
            <RoundTable key={key} title={title} rows={list} goals={cupGoals ?? []} />
          ) : null;
        })}

      {active === "evropa" &&
        COMPETITIONS.map(({ key, title }) => {
          const list = euroRows.filter((e) => e.competition === key);
          if (list.length === 0) return null;
          return (
            <section key={key} className="mb-4 rounded-lg border border-border bg-card">
              <h3 className="border-b border-border px-4 py-3 font-display text-lg font-bold uppercase">
                {title}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-sm tabular-nums">
                  <thead>
                    <tr className="text-xs uppercase text-muted-foreground">
                      <th className="px-4 py-2 text-left">Runda</th>
                      <th className="px-4 py-2 text-left">Protivnik</th>
                      <th className="px-4 py-2 text-center">Domaćin</th>
                      <th className="px-4 py-2 text-center">Gost</th>
                      <th className="px-4 py-2 text-center">Ukupno</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((e) => {
                      const oppLogo = crestFor(e.opponent);
                      const flag = oppLogo ? "" : flagSrc(e.opponent_flag);
                      return (
                        <tr key={e.id} className="border-t border-border">
                          <td className="px-4 py-3">{e.round}</td>
                          <td className="px-4 py-3">
                            <span className="flex items-center gap-2 font-medium">
                              {oppLogo && (
                                <img
                                  src={oppLogo}
                                  alt=""
                                  loading="lazy"
                                  className="size-6 shrink-0 object-contain"
                                />
                              )}
                              {flag && <img src={flag} alt="" className="h-4 w-6 shrink-0 object-cover" />}
                              {e.opponent}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">{e.home || "—"}</td>
                          <td className="px-4 py-3 text-center">{e.away || "—"}</td>
                          <td className="px-4 py-3 text-center font-bold">{e.agg || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

      {showLeague && (
      <section className="rounded-lg border border-border bg-card">
        <h2 className="border-b border-border px-4 py-3 font-display text-lg font-bold uppercase">
          Utakmice
        </h2>
        {isLoading ? (
          <TableSkeleton rows={8} cols={3} />
        ) : mine.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Za ovu sezonu još nema utakmica.</p>
        ) : (
          <div>
            <div className="grid grid-cols-[3.25rem_1fr_4.75rem] items-center gap-2 px-3 py-2 text-xs uppercase text-muted-foreground sm:grid-cols-[4.5rem_1fr_6rem]">
              <span>Kolo</span>
              <span className="text-center">Utakmica</span>
              <span className="text-right">Gledalaca</span>
            </div>

            {mine.map((m) => {
              const r = resultOf(m);
              const mg = goalsOf(m);
              const canOpen = mg.length > 0;
              const isOpen = canOpen && open.has(m.id);
              const att = <Att n={m.attendance} season={season} />;

              return (
                <div key={m.id} className="border-t border-border">
                  <div
                    className={`grid grid-cols-[3.25rem_1fr_4.75rem] items-center gap-2 px-3 py-3 sm:grid-cols-[4.5rem_1fr_6rem] ${
                      canOpen ? "cursor-pointer hover:bg-muted/40" : ""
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
                    <div>
                      <p className="text-base font-bold leading-none tabular-nums">
                        {m.round ?? "—"}
                      </p>
                      <p className="mt-1 text-[10px] leading-tight text-muted-foreground tabular-nums">
                        {fmtDate(m.match_date)}
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-2 sm:gap-3">
                      <span
                        className="flex flex-1 items-center justify-end gap-2 text-right"
                        title={m.home}
                      >
                        <span
                          className={`hidden sm:inline ${isMine(m.home) ? "font-bold" : "font-medium"}`}
                        >
                          {m.home}
                        </span>
                        <Crest name={m.home} />
                      </span>
                      <span
                        className={`min-w-14 rounded-md px-2 py-1 text-center text-sm font-bold tabular-nums ${
                          r ? pill[r] : "text-muted-foreground"
                        }`}
                      >
                        {m.score_home !== null && m.score_away !== null
                          ? `${m.score_home}:${m.score_away}`
                          : "–"}
                      </span>
                      <span className="flex flex-1 items-center gap-2" title={m.away}>
                        <Crest name={m.away} />
                        <span
                          className={`hidden sm:inline ${isMine(m.away) ? "font-bold" : "font-medium"}`}
                        >
                          {m.away}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-1 text-right text-sm tabular-nums">
                      <span>{att}</span>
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
                            const who = (
                              <span>
                                <span className="font-semibold">
                                  <Gate free={isFreeSeason(season)} fake="Ime Prezime">
                                    {g.player}
                                  </Gate>
                                </span>
                                <span className="text-muted-foreground">{tagOf(g)}</span>
                              </span>
                            );
                            return (
                              <li
                                key={g.id}
                                className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3"
                              >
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
                    </div>
                  )}
                </div>
              );
            })}

            <div className="flex items-center justify-center gap-5 border-t border-border px-3 py-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-green-500" />
                Pobjeda
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-yellow-400" />
                Remi
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-red-500" />
                Poraz
              </span>
            </div>
          </div>
        )}
      </section>
      )}

      {showLeague && scorers.length > 0 && (
        <section className="mt-6 overflow-hidden rounded-lg border border-border bg-card">
          <h2 className="border-b border-border px-4 py-3 font-display text-lg font-bold uppercase">
            Strijelci
          </h2>
          <table className="w-full table-fixed border-collapse text-sm tabular-nums">
            <thead>
              <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
                <th className="w-10 px-2 py-2.5 text-center">#</th>
                <th className="px-2 py-2.5 text-left">Igrač</th>
                <th className="w-24 px-2 py-2.5 text-center">Golova</th>
              </tr>
            </thead>
            <tbody>
              {scorers.map((s, i) => (
                <tr key={s.name} className="border-b border-border/70 last:border-0">
                  <td className="px-2 py-2.5 text-center font-semibold text-primary">{i + 1}</td>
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
                  <td className="px-2 py-2.5 text-center font-bold">{s.goals}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-4 border-foreground/30 bg-surface font-bold">
                <td className="px-2 py-2.5" />
                <td className="px-2 py-2.5 uppercase">Ukupno</td>
                <td className="px-2 py-2.5 text-center">{scorers.reduce((a, s) => a + s.goals, 0)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
      )}
    </div>
  );
}
