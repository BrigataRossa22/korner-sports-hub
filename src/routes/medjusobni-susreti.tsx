import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { TableSkeleton } from "@/components/TableSkeleton";
import { getH2HData, getH2HScorers, type H2HGoal, type H2HMatch } from "@/lib/h2h.functions";
import { sameClub } from "@/lib/club-match";
import { useClubCrest } from "@/lib/use-club-crest";

export const Route = createFileRoute("/medjusobni-susreti")({
  head: () => ({ meta: [
      { title: "Međusobni susreti — Korner BiH" },
      { name: "description", content: "Uporedi dva kluba: omjer pobjeda, svi rezultati, strijelci, rekordi i nizovi u ligi, kupu i Superkupu BiH." },
      { property: "og:title", content: "Međusobni susreti — Korner BiH" },
      { property: "og:description", content: "Uporedi dva kluba: omjer pobjeda, svi rezultati, strijelci, rekordi i nizovi u ligi, kupu i Superkupu BiH." },
    ] }),
  component: HeadToHeadPage,
});

type Filter = "sve" | "liga" | "kup" | "superkup" | "jug";

type Venue = "sve" | "dom" | "gost";

type Tab = "rezultati" | "strijelci" | "rekordi" | "nizovi" | "posjete";

type AttFilter = "sve" | "a" | "b";

const TABS: { key: Tab; label: string }[] = [
  { key: "rezultati", label: "Rezultati" },
  { key: "strijelci", label: "Strijelci" },
  { key: "rekordi", label: "Rekordi" },
  { key: "nizovi", label: "Nizovi" },
  { key: "posjete", label: "Posjete" },
];

const FILTER_LABEL: Record<Filter, string> = {
  sve: "Sve",
  liga: "Liga",
  kup: "Kup BiH",
  superkup: "Superkup",
  jug: "Jugoslavija",
};

function fmtDate(d: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}.`;
}

// Za sortiranje: utakmice bez datuma idu po prvoj godini sezone
function sortKey(m: H2HMatch) {
  return m.date ?? `${m.season.slice(0, 4)}-07-01`;
}

// -1 = bez gledalaca (x), 0 ili nepoznato = —
function fmtAtt(n: number | null) {
  if (n == null || n === 0) return "—";
  if (n === -1) return "x";
  return n.toLocaleString("de-DE");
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

function MobileCrest({ name, crest }: { name: string; crest: string | null }) {
  return crest ? (
    <img src={crest} alt="" className="size-8 shrink-0 object-contain" />
  ) : (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
      {initials(name)}
    </span>
  );
}

function ClubSelect({
  value,
  onChange,
  label,
  crest,
  clubs,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  crest: string | null;
  clubs: string[];
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:gap-3">
      <div className="flex size-16 items-center justify-center sm:size-20">
        {crest ? (
          <img src={crest} alt="" className="size-16 object-contain sm:size-20" />
        ) : (
          <span className="size-16 sm:size-20" />
        )}
      </div>
      <label className="w-full min-w-0 text-xs font-semibold uppercase text-muted-foreground">
        {label}
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 w-full min-w-0 truncate rounded-md border border-border bg-card px-2 py-2.5 text-xs font-semibold normal-case text-foreground sm:px-3 sm:text-sm"
        >
          <option value="">Izaberi klub</option>
          {clubs.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dodatna statistika: forma, rekordi, nizovi, strijelci
// ---------------------------------------------------------------------------

type View = { m: H2HMatch; ga: number; gb: number };

type Cell = { main: string; sub?: string } | null;

const normName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

function matchLabel(m: H2HMatch): string {
  return `${m.home} – ${m.away}`;
}

function period(from: H2HMatch, to: H2HMatch): string {
  return from.season === to.season ? from.season : `${from.season} – ${to.season}`;
}

/** Najduži niz uzastopnih utakmica koje zadovoljavaju uslov (v je poredan od najstarije). */
function longest(v: View[], ok: (x: View) => boolean): Cell {
  let best = 0;
  let bestFrom = 0;
  let cur = 0;
  let curFrom = 0;
  v.forEach((x, i) => {
    if (ok(x)) {
      if (cur === 0) curFrom = i;
      cur++;
      if (cur > best) {
        best = cur;
        bestFrom = curFrom;
      }
    } else {
      cur = 0;
    }
  });
  if (best === 0) return null;
  const first = v[bestFrom]?.m;
  const last = v[bestFrom + best - 1]?.m;
  return { main: String(best), sub: first && last ? period(first, last) : undefined };
}

/** Najveća pobjeda jednog kluba, rezultat iz ugla tog kluba (po razlici golova, pa po golovima, pa novija). */
function biggestWin(v: View[], forA: boolean): Cell {
  const wins = v.filter((x) => (forA ? x.ga > x.gb : x.gb > x.ga));
  if (wins.length === 0) return null;
  const mine = (x: View) => (forA ? x.ga : x.gb);
  const theirs = (x: View) => (forA ? x.gb : x.ga);
  const diff = (x: View) => mine(x) - theirs(x);
  const goals = (x: View) => x.ga + x.gb;
  let best = wins[0] as View;
  for (const x of wins) {
    if (diff(x) > diff(best) || (diff(x) === diff(best) && goals(x) >= goals(best))) best = x;
  }
  return { main: `${mine(best)}:${theirs(best)}`, sub: best.m.season };
}

function ClubHeads({
  a,
  b,
  crestA,
  crestB,
}: {
  a: string;
  b: string;
  crestA: string | null;
  crestB: string | null;
}) {
  const head = (name: string, crest: string | null, align: "left" | "right", swatch: string) => (
    <div className={`flex min-w-0 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      {crest ? <img src={crest} alt="" className="size-7 shrink-0 object-contain" /> : null}
      <span className="min-w-0 break-words text-xs font-bold uppercase leading-tight sm:text-sm">{name}</span>
      <span className={`size-2.5 shrink-0 rounded-sm ${swatch}`} />
    </div>
  );
  return (
    <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
      {head(a, crestA, "left", "bg-primary")}
      {head(b, crestB, "right", "bg-foreground")}
    </div>
  );
}

function TabBar<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (k: T) => void;
}) {
  // Sve kartice uvijek stoje u jednom redu iste širine (bez klizanja), i na mobitelu
  return (
    <div
      className="mt-6 grid border-b border-border"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={`-mb-px border-b-2 px-0.5 py-3 text-center text-[11px] font-bold uppercase tracking-tight transition-colors sm:px-4 sm:text-sm sm:tracking-normal ${
            value === t.key
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        <span className="h-3.5 w-1 rounded-full bg-primary" />
        {title}
      </p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function ScoreBox({ value, sub }: { value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-primary/10 px-5 py-3 text-center text-primary">
      <p className="text-4xl font-bold tabular-nums leading-none">{value}</p>
      {sub ? <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function StreakCard({ label, left, right }: { label: string; left: Cell; right: Cell }) {
  const na = left ? Number(left.main) : 0;
  const nb = right ? Number(right.main) : 0;
  const sum = na + nb;
  const wa = sum ? (na / sum) * 100 : 50;
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        <span className="h-3.5 w-1 rounded-full bg-primary" />
        {label}
      </p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <span className="text-5xl font-bold tabular-nums leading-none text-primary">{left ? left.main : "—"}</span>
        <span className="text-5xl font-bold tabular-nums leading-none">{right ? right.main : "—"}</span>
      </div>
      <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-border">
        <div className="bg-primary" style={{ width: `${wa}%` }} />
        <div className="bg-foreground" style={{ width: `${100 - wa}%` }} />
      </div>
      <div className="mt-2 flex justify-between gap-3 text-[11px] leading-snug text-muted-foreground">
        <span>{left?.sub ?? ""}</span>
        <span className="text-right">{right?.sub ?? ""}</span>
      </div>
    </div>
  );
}

type Scorer = { name: string; goals: number; pens: number };

function topScorers(goals: H2HGoal[], club: string): Scorer[] {
  const map = new Map<string, { names: Map<string, number>; goals: number; pens: number }>();
  for (const g of goals) {
    if (!sameClub(g.team, club)) continue;
    const k = normName(g.player);
    if (!k) continue;
    const e = map.get(k) ?? { names: new Map<string, number>(), goals: 0, pens: 0 };
    e.goals += 1;
    if (g.pen) e.pens += 1;
    e.names.set(g.player, (e.names.get(g.player) ?? 0) + 1);
    map.set(k, e);
  }
  const out: Scorer[] = [];
  for (const e of map.values()) {
    let best = "";
    let bestN = -1;
    for (const [n, c] of e.names) {
      if (c > bestN || (c === bestN && n.length > best.length)) {
        best = n;
        bestN = c;
      }
    }
    out.push({ name: best, goals: e.goals, pens: e.pens });
  }
  return out.sort((x, y) => y.goals - x.goals || x.name.localeCompare(y.name, "bs")).slice(0, 5);
}

function ScorerList({ club, crest, list }: { club: string; crest: string | null; list: Scorer[] }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center gap-2">
        {crest ? <img src={crest} alt="" className="size-6 shrink-0 object-contain" /> : null}
        <p className="min-w-0 break-words text-sm font-bold uppercase leading-tight">{club}</p>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nema upisanih strijelaca.</p>
      ) : (
        <ol>
          {list.map((p, i) => (
            <li
              key={p.name}
              className="flex items-center gap-3 border-t border-border/70 py-2 first:border-t-0"
            >
              <span
                className={`w-4 text-center text-sm font-bold ${i === 0 ? "text-primary" : "text-muted-foreground"}`}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 break-words text-sm font-semibold leading-tight">{p.name}</span>
              {p.pens > 0 ? (
                <span className="shrink-0 text-[11px] text-muted-foreground">({p.pens} pen.)</span>
              ) : null}
              <span className="w-6 shrink-0 text-right text-base font-bold tabular-nums text-primary">
                {p.goals}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function HeadToHeadPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["h2h-data-v3"],
    queryFn: () => getH2HData(),
    staleTime: 60 * 60 * 1000,
  });
  const crestFor = useClubCrest();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [filter, setFilter] = useState<Filter>("sve");
  const [venue, setVenue] = useState<Venue>("sve");
  const [tab, setTab] = useState<Tab>("rezultati");
  const [attFilter, setAttFilter] = useState<AttFilter>("sve");

  const clubs = data?.clubs ?? [];

  const pairReady = !!a && !!b && a !== b && !sameClub(a, b);
  const { data: goalData, isLoading: goalsLoading } = useQuery({
    queryKey: ["h2h-scorers", a, b],
    queryFn: () => getH2HScorers({ data: { a, b } }),
    enabled: pairReady,
    staleTime: 60 * 60 * 1000,
  });

  const all = useMemo(() => {
    if (!data || !a || !b || a === b || sameClub(a, b)) return [] as H2HMatch[];
    return data.matches
      .filter(
        (m) =>
          (sameClub(m.home, a) && sameClub(m.away, b)) ||
          (sameClub(m.home, b) && sameClub(m.away, a)),
      )
      .sort((x, y) => sortKey(y).localeCompare(sortKey(x)));
  }, [data, a, b]);

  // "Jugoslavija" se nudi samo kad za ovaj par klubova postoje takve utakmice
  const hasJug = all.some((m) => m.comp === "jug");
  // "Superkup" se nudi samo kad su ova dva kluba igrala Superkup
  const hasSuperkup = all.some((m) => m.comp === "superkup");
  const filters: Filter[] = ["sve", "liga", "kup"];
  if (hasSuperkup) filters.push("superkup");
  if (hasJug) filters.push("jug");
  const activeFilter: Filter = filters.includes(filter) ? filter : "sve";

  // Takmičenje (Sve / Liga / Kup...), pa teren iz ugla Kluba 1:
  // Domaćin = samo utakmice u kojima je Klub 1 domaćin, Gost = samo one u kojima je Klub 1 gost
  const shown = useMemo(() => {
    const byComp = activeFilter === "sve" ? all : all.filter((m) => m.comp === activeFilter);
    if (venue === "dom") return byComp.filter((m) => sameClub(m.home, a));
    if (venue === "gost") return byComp.filter((m) => sameClub(m.away, a));
    return byComp;
  }, [all, activeFilter, venue, a]);

  const stats = useMemo(() => {
    let winsA = 0;
    let winsB = 0;
    let draws = 0;
    let goalsA = 0;
    let goalsB = 0;
    for (const m of shown) {
      const aHome = sameClub(m.home, a);
      const ga = aHome ? m.sh : m.sa;
      const gb = aHome ? m.sa : m.sh;
      goalsA += ga;
      goalsB += gb;
      if (ga > gb) winsA++;
      else if (gb > ga) winsB++;
      else draws++;
    }
    return { winsA, winsB, draws, goalsA, goalsB };
  }, [shown, a]);

  // Forma, rekordi i nizovi (iz ugla Kluba 1), za trenutno izabrani filter
  const insights = useMemo(() => {
    const asc = [...shown].sort((x, y) => sortKey(x).localeCompare(sortKey(y)));
    const v: View[] = asc.map((m) => {
      const aHome = sameClub(m.home, a);
      return { m, ga: aHome ? m.sh : m.sa, gb: aHome ? m.sa : m.sh };
    });

    const form = v.slice(-5).map((x) => (x.ga > x.gb ? "P" : x.ga < x.gb ? "I" : "N"));

    // utakmica s najviše golova
    let mostGoals: View | null = null;
    for (const x of v) if (!mostGoals || x.ga + x.gb >= mostGoals.ga + mostGoals.gb) mostGoals = x;

    // posjete
    const withAtt = v.filter((x) => x.m.att != null && x.m.att > 0);
    let topAtt: View | null = null;
    for (const x of withAtt) if (!topAtt || (x.m.att ?? 0) > (topAtt.m.att ?? 0)) topAtt = x;
    const avgAtt = withAtt.length
      ? Math.round(withAtt.reduce((sum, x) => sum + (x.m.att ?? 0), 0) / withAtt.length)
      : 0;

    return {
      first: v[0]?.m ?? null,
      last: v[v.length - 1]?.m ?? null,
      form,
      mostGoals,
      topAtt,
      avgAtt,
      bigA: biggestWin(v, true),
      bigB: biggestWin(v, false),
      winsA: longest(v, (x) => x.ga > x.gb),
      winsB: longest(v, (x) => x.gb > x.ga),
      unbeatenA: longest(v, (x) => x.ga >= x.gb),
      unbeatenB: longest(v, (x) => x.gb >= x.ga),
      winlessA: longest(v, (x) => x.ga <= x.gb),
      winlessB: longest(v, (x) => x.gb <= x.ga),
      drawsRun: longest(v, (x) => x.ga === x.gb),
      attSorted: [...withAtt].sort((x, y) => (y.m.att ?? 0) - (x.m.att ?? 0)),
    };
  }, [shown, a]);

  // Strijelci u izabranim utakmicama (isti filter takmičenja i terena kao gore)
  const scorers = useMemo(() => {
    const comps: Array<"liga" | "kup" | "superkup"> =
      activeFilter === "sve"
        ? ["liga", "kup", "superkup"]
        : activeFilter === "liga" || activeFilter === "kup" || activeFilter === "superkup"
          ? [activeFilter]
          : [];
    const goals = (goalData ?? []).filter((g) => {
      if (!comps.includes(g.comp)) return false;
      if (venue === "dom") return sameClub(g.home, a);
      if (venue === "gost") return sameClub(g.away, a);
      return true;
    });
    return { a: topScorers(goals, a), b: topScorers(goals, b), count: goals.length };
  }, [goalData, activeFilter, venue, a, b]);

  // Boja rezultata iz ugla Kluba 1
  const pillClass = (m: H2HMatch): string => {
    const aHome = sameClub(m.home, a);
    const ga = aHome ? m.sh : m.sa;
    const gb = aHome ? m.sa : m.sh;
    if (ga > gb) return "bg-primary/15 text-primary";
    if (ga < gb) return "bg-destructive/15 text-destructive";
    return "bg-muted text-foreground";
  };

  const ready = a && b && a !== b;
  const crestA = a ? crestFor(a) : null;
  const crestB = b ? crestFor(b) : null;
  const total = shown.length;
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  const totalGoals = stats.goalsA + stats.goalsB;
  const avg = total ? (totalGoals / total).toFixed(2).replace(".", ",") : "0";

  // Najposjećenije utakmice po izabranom filteru (Sve / Klub 1 domaćin / Klub 2 domaćin)
  const attList = insights.attSorted
    .filter((x) =>
      attFilter === "sve" ? true : attFilter === "a" ? sameClub(x.m.home, a) : sameClub(x.m.home, b),
    )
    .slice(0, 5);
  const attMax = Math.max(1, attList[0]?.m.att ?? 1);
  const drawsRunN = insights.drawsRun ? Number(insights.drawsRun.main) : 0;

  const chip = (key: AttFilter, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setAttFilter(key)}
      className={`rounded-full border px-3 py-1.5 text-left text-xs font-semibold leading-tight ${
        attFilter === key
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:bg-surface"
      }`}
    >
      {label}
    </button>
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">Statistika</p>
      <h1 className="mb-6 font-display text-3xl font-bold uppercase">Međusobni susreti</h1>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card">
          <TableSkeleton rows={6} cols={4} />
        </div>
      ) : (
        <>
          {/* Klub 1 i Klub 2 su jedan pored drugog i na mobitelu */}
          <div className="flex items-start gap-2 sm:gap-4">
            <ClubSelect value={a} onChange={setA} label="Klub 1" crest={crestA} clubs={clubs} />
            <div className="flex shrink-0 items-center justify-center pt-3 sm:pt-24">
              <button
                type="button"
                onClick={() => {
                  setA(b);
                  setB(a);
                }}
                className="rounded-md border border-border px-2.5 py-2 text-sm font-semibold hover:bg-surface sm:px-3"
                title="Zamijeni klubove"
              >
                ⇄
              </button>
            </div>
            <ClubSelect value={b} onChange={setB} label="Klub 2" crest={crestB} clubs={clubs} />
          </div>

          {!ready && (
            <p className="mt-8 border-y border-border py-8 text-center text-muted-foreground">
              {a && a === b ? "Izaberi dva različita kluba." : "Izaberi dva kluba da vidiš njihov međusobni omjer."}
            </p>
          )}

          {ready && (
            <>
              <div className="mt-8 grid grid-cols-2 gap-3 sm:max-w-md">
                <label className="min-w-0 text-xs font-semibold uppercase text-muted-foreground">
                  Takmičenje
                  <select
                    value={activeFilter}
                    onChange={(e) => setFilter(e.target.value as Filter)}
                    className="mt-1 w-full min-w-0 truncate rounded-md border border-border bg-card px-2 py-2.5 text-sm font-semibold normal-case text-foreground sm:px-3"
                  >
                    {filters.map((f) => (
                      <option key={f} value={f}>
                        {FILTER_LABEL[f]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="min-w-0 text-xs font-semibold uppercase text-muted-foreground">
                  Teren
                  <select
                    value={venue}
                    onChange={(e) => setVenue(e.target.value as Venue)}
                    className="mt-1 w-full min-w-0 truncate rounded-md border border-border bg-card px-2 py-2.5 text-sm font-semibold normal-case text-foreground sm:px-3"
                  >
                    <option value="sve">Sve</option>
                    <option value="dom">Domaćin ({a})</option>
                    <option value="gost">Gost ({a})</option>
                  </select>
                </label>
              </div>

              <section className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <div className="border-b border-border bg-surface px-4 py-4">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                      {crestA ? (
                        <img src={crestA} alt="" className="size-14 object-contain sm:size-16" />
                      ) : (
                        <span className="flex size-14 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground sm:size-16">
                          {initials(a)}
                        </span>
                      )}
                      <span className="min-w-0 break-words text-sm font-bold uppercase leading-tight">{a}</span>
                    </div>
                    <span className="font-display text-xl font-bold italic text-muted-foreground">VS</span>
                    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                      {crestB ? (
                        <img src={crestB} alt="" className="size-14 object-contain sm:size-16" />
                      ) : (
                        <span className="flex size-14 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground sm:size-16">
                          {initials(b)}
                        </span>
                      )}
                      <span className="min-w-0 break-words text-sm font-bold uppercase leading-tight">{b}</span>
                    </div>
                  </div>
                  <p className="mt-3 text-center text-xs font-semibold uppercase text-muted-foreground">
                    {total} utakmica
                  </p>
                </div>

                <div className="px-4 py-5">
                  <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Pobjede i neriješeno
                  </p>
                  <div className="grid grid-cols-3 items-end text-center">
                    <div>
                      <p className="text-5xl font-bold tabular-nums text-primary">{stats.winsA}</p>
                      <p className="mt-1 text-xs font-semibold uppercase text-muted-foreground">Pobjeda</p>
                    </div>
                    <div>
                      <p className="text-5xl font-bold tabular-nums">{stats.draws}</p>
                      <p className="mt-1 text-xs font-semibold uppercase text-muted-foreground">Neriješeno</p>
                    </div>
                    <div>
                      <p className="text-5xl font-bold tabular-nums text-primary">{stats.winsB}</p>
                      <p className="mt-1 text-xs font-semibold uppercase text-muted-foreground">Pobjeda</p>
                    </div>
                  </div>

                  <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-border">
                    <div className="bg-primary" style={{ width: `${pct(stats.winsA)}%` }} />
                    <div className="bg-muted-foreground/40" style={{ width: `${pct(stats.draws)}%` }} />
                    <div className="bg-foreground" style={{ width: `${pct(stats.winsB)}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground">
                    <span>{Math.round(pct(stats.winsA))}%</span>
                    <span>{Math.round(pct(stats.draws))}%</span>
                    <span>{Math.round(pct(stats.winsB))}%</span>
                  </div>
                </div>

                <div className="border-t border-border px-4 py-5">
                  <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Golovi
                  </p>
                  <div className="flex items-center justify-center gap-4">
                    <p className="text-5xl font-bold tabular-nums text-primary">{stats.goalsA}</p>
                    <span className="text-3xl font-bold text-muted-foreground">:</span>
                    <p className="text-5xl font-bold tabular-nums text-primary">{stats.goalsB}</p>
                  </div>
                  <p className="mt-3 text-center text-sm text-muted-foreground">
                    Ukupno {totalGoals} golova · prosjek {avg} po utakmici
                  </p>
                </div>

                {insights.form.length > 0 && (
                  <div className="border-t border-border px-4 py-4">
                    <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Forma: posljednjih {insights.form.length} susreta ({a})
                    </p>
                    <div className="flex items-center justify-center gap-1.5">
                      {insights.form.map((f, i) => (
                        <span
                          key={i}
                          title={f === "P" ? "Pobjeda" : f === "I" ? "Poraz" : "Neriješeno"}
                          className={`flex size-8 items-center justify-center rounded-md text-sm font-bold ${
                            f === "P"
                              ? "bg-primary text-primary-foreground"
                              : f === "I"
                                ? "bg-destructive text-white"
                                : "bg-muted-foreground/40 text-foreground"
                          }`}
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-center text-[11px] text-muted-foreground">
                      P pobjeda · N neriješeno · I poraz · najnoviji susret je desno
                    </p>
                  </div>
                )}
              </section>

              {shown.length === 0 ? (
                <p className="mt-6 border-y border-border py-8 text-center text-muted-foreground">
                  Nema utakmica između ova dva kluba u bazi.
                </p>
              ) : (
                <>
                  <TabBar tabs={TABS} value={tab} onChange={setTab} />

                  {tab === "strijelci" && (
                    <section className="mt-4 space-y-3">
                      <h2 className="font-display text-xl font-bold">Najbolji strijelci</h2>
                      {activeFilter === "jug" ? (
                        <p className="rounded-2xl border border-border bg-card shadow-sm px-4 py-6 text-sm text-muted-foreground">
                          Za jugoslavenske utakmice nemamo upisane strijelce.
                        </p>
                      ) : goalsLoading ? (
                        <p className="rounded-2xl border border-border bg-card shadow-sm px-4 py-6 text-sm text-muted-foreground">
                          Učitavam strijelce…
                        </p>
                      ) : (
                        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                          <div className="grid gap-6 px-4 py-4 sm:grid-cols-2 sm:gap-8">
                            <ScorerList club={a} crest={crestA} list={scorers.a} />
                            <ScorerList club={b} crest={crestB} list={scorers.b} />
                          </div>
                          <p className="border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
                            Pet najboljih strijelaca svakog kluba u ovim međusobnim utakmicama. Računaju se samo
                            utakmice za koje su strijelci upisani u bazu; autogolovi se ne broje.
                          </p>
                        </div>
                      )}
                    </section>
                  )}

                  {tab === "rekordi" && (
                    <section className="mt-4 space-y-3">
                      <h2 className="font-display text-xl font-bold">Rekordi međusobnih susreta</h2>
                      <ClubHeads a={a} b={b} crestA={crestA} crestB={crestB} />

                      <InfoCard title="Najubjedljivija pobjeda">
                        <div className="grid grid-cols-2 gap-2">
                          {insights.bigA ? (
                            <div className="rounded-xl bg-gradient-to-br from-primary to-primary/75 px-3 py-4 text-center text-primary-foreground shadow-sm">
                              <p className="text-4xl font-bold tabular-nums leading-none">{insights.bigA.main}</p>
                              <p className="mt-1.5 text-xs font-medium opacity-80">{insights.bigA.sub}</p>
                            </div>
                          ) : (
                            <div className="rounded-xl bg-muted px-3 py-4 text-center text-2xl font-bold text-muted-foreground">
                              —
                            </div>
                          )}
                          {insights.bigB ? (
                            <div className="rounded-xl bg-gradient-to-br from-foreground to-foreground/75 px-3 py-4 text-center text-background shadow-sm">
                              <p className="text-4xl font-bold tabular-nums leading-none">{insights.bigB.main}</p>
                              <p className="mt-1.5 text-xs font-medium opacity-80">{insights.bigB.sub}</p>
                            </div>
                          ) : (
                            <div className="rounded-xl bg-muted px-3 py-4 text-center text-2xl font-bold text-muted-foreground">
                              —
                            </div>
                          )}
                        </div>
                      </InfoCard>

                      <InfoCard title="Najviše golova u jednoj utakmici">
                        {insights.mostGoals ? (
                          <div className="flex items-center gap-4">
                            <ScoreBox value={String(insights.mostGoals.ga + insights.mostGoals.gb)} />
                            <div className="min-w-0 text-sm">
                              <p className="break-words font-semibold leading-tight">
                                {matchLabel(insights.mostGoals.m)}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {insights.mostGoals.m.sh}:{insights.mostGoals.m.sa} · {insights.mostGoals.m.season}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">—</p>
                        )}
                      </InfoCard>

                      <InfoCard title="Prvi evidentirani susret">
                        {insights.first ? (
                          <div className="flex items-center justify-between gap-3">
                            <span className="min-w-0 break-words text-sm font-semibold leading-tight">
                              {matchLabel(insights.first)}
                            </span>
                            <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1.5 text-sm font-bold tabular-nums text-primary">
                              {insights.first.season}
                            </span>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">—</p>
                        )}
                      </InfoCard>
                    </section>
                  )}

                  {tab === "nizovi" && (
                    <section className="mt-4 space-y-3">
                      <h2 className="font-display text-xl font-bold">Najduži nizovi</h2>
                      <ClubHeads a={a} b={b} crestA={crestA} crestB={crestB} />
                      <StreakCard label="Najduži niz pobjeda" left={insights.winsA} right={insights.winsB} />
                      <StreakCard
                        label="Najduži niz bez poraza"
                        left={insights.unbeatenA}
                        right={insights.unbeatenB}
                      />
                      <StreakCard
                        label="Najduži niz bez pobjede"
                        left={insights.winlessA}
                        right={insights.winlessB}
                      />
                      {insights.drawsRun && drawsRunN > 1 ? (
                        <div className="rounded-2xl border border-border bg-card p-5 text-center shadow-sm">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Najduži niz neriješenih utakmica</p>
                          <p className="mt-2 text-4xl font-bold tabular-nums leading-none">{insights.drawsRun.main}</p>
                          {insights.drawsRun.sub ? (
                            <p className="mt-2 text-[11px] text-muted-foreground">{insights.drawsRun.sub}</p>
                          ) : null}
                        </div>
                      ) : null}
                      <p className="rounded-2xl border border-border bg-surface px-4 py-3 text-xs text-muted-foreground">
                        Broj označava uzastopne međusobne utakmice, a ispod je period u kojem se niz desio.
                      </p>
                    </section>
                  )}

                  {tab === "posjete" && (
                    <section className="mt-4 space-y-3">
                      <h2 className="font-display text-xl font-bold">Posjećenost međusobnih susreta</h2>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Rekordna posjeta</p>
                          <p className="mt-2 text-3xl font-bold tabular-nums text-primary">
                            {insights.topAtt ? fmtAtt(insights.topAtt.m.att) : "—"}
                          </p>
                          {insights.topAtt ? (
                            <p className="mt-1 break-words text-[11px] leading-snug text-muted-foreground">
                              {matchLabel(insights.topAtt.m)} · {insights.topAtt.m.season}
                            </p>
                          ) : null}
                        </div>
                        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Prosječna posjeta</p>
                          <p className="mt-2 text-3xl font-bold tabular-nums text-primary">
                            {insights.avgAtt ? fmtAtt(insights.avgAtt) : "—"}
                          </p>
                          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">gledalaca po utakmici</p>
                        </div>
                      </div>

                      <h3 className="pt-2 font-display text-lg font-bold">Najposjećenije utakmice</h3>
                      <div className="flex flex-wrap gap-2">
                        {chip("sve", "Sve")}
                        {chip("a", `${a} domaćin`)}
                        {chip("b", `${b} domaćin`)}
                      </div>

                      {attList.length === 0 ? (
                        <p className="rounded-2xl border border-border bg-card shadow-sm px-4 py-6 text-sm text-muted-foreground">
                          Nema upisanih posjeta.
                        </p>
                      ) : (
                        <ol className="space-y-2">
                          {attList.map((x, i) => (
                            <li
                              key={`${x.m.season}-${x.m.date ?? ""}-${i}`}
                              className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 shadow-sm"
                            >
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                                {i + 1}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block break-words text-sm font-semibold leading-tight">
                                  {x.m.home} {x.m.sh}:{x.m.sa} {x.m.away}
                                </span>
                                <span className="block text-[11px] text-muted-foreground">
                                  {x.m.date ? fmtDate(x.m.date) : x.m.season}
                                </span>
                                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-border">
                                  <span
                                    className="block h-full rounded-full bg-primary"
                                    style={{ width: `${Math.max(4, ((x.m.att ?? 0) / attMax) * 100)}%` }}
                                  />
                                </span>
                              </span>
                              <span className="shrink-0 text-base font-bold tabular-nums">{fmtAtt(x.m.att)}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </section>
                  )}

                  {tab === "rezultati" && (
                    <>
                      {/* ---- Mobitel: grbovi, obojen rezultat (iz ugla Kluba 1) ---- */}
                      <div className="mt-6 border-y border-border sm:hidden">
                        <div className="grid grid-cols-[3.75rem_1fr_3.5rem] items-center gap-2 bg-surface px-3 py-2 text-xs uppercase text-muted-foreground">
                          <span>Datum</span>
                          <span className="text-center">Utakmica</span>
                          <span className="text-right">Posjeta</span>
                        </div>

                        {shown.map((m, i) => (
                          <div key={i} className="border-t border-border px-3 py-3">
                            <div className="grid grid-cols-[3.75rem_1fr_3.5rem] items-center gap-2">
                              <span className="text-[10px] leading-tight text-muted-foreground tabular-nums">
                                {fmtDate(m.date)}
                              </span>

                              <div className="flex items-center justify-center gap-2">
                                <span className="flex flex-1 justify-end" title={m.home}>
                                  <MobileCrest name={m.home} crest={crestFor(m.home)} />
                                </span>
                                <span
                                  className={`min-w-14 rounded-md px-2 py-1 text-center text-sm font-bold tabular-nums ${pillClass(m)}`}
                                >
                                  {m.sh}:{m.sa}
                                </span>
                                <span className="flex flex-1" title={m.away}>
                                  <MobileCrest name={m.away} crest={crestFor(m.away)} />
                                </span>
                              </div>

                              <span className="text-right text-xs tabular-nums text-muted-foreground">
                                {fmtAtt(m.att)}
                              </span>
                            </div>

                            <p className="mt-1 text-center text-[10px] text-muted-foreground">
                              {m.season}
                              {m.comp === "kup" ? " · Kup BiH" : ""}
                              {m.comp === "superkup" ? " · Superkup" : ""}
                              {m.comp === "jug" ? " · Jugoslavija" : ""}
                            </p>
                          </div>
                        ))}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-3 py-3 text-[10px] uppercase text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <span className="size-2.5 rounded-sm bg-primary/15 ring-1 ring-primary/40" />
                            Pobjeda {a}
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="size-2.5 rounded-sm bg-muted ring-1 ring-border" />
                            Remi
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="size-2.5 rounded-sm bg-destructive/15 ring-1 ring-destructive/40" />
                            Poraz {a}
                          </span>
                        </div>
                      </div>

                      {/* ---- Računar: tabela ---- */}
                      <div className="mt-6 hidden overflow-x-auto border-y border-border sm:block">
                        <table className="w-full min-w-[700px] border-collapse text-sm tabular-nums">
                          <thead>
                            <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
                              <th className="px-2 py-3 text-left">Datum</th>
                              <th className="px-2 py-3 text-left">Sezona</th>
                              <th className="px-2 py-3 text-right">Domaćin</th>
                              <th className="w-16 px-2 py-3 text-center">Rez.</th>
                              <th className="px-2 py-3 text-left">Gost</th>
                              <th className="w-20 px-2 py-3 text-right">Posjeta</th>
                            </tr>
                          </thead>
                          <tbody>
                            {shown.map((m, i) => {
                              const ch = crestFor(m.home);
                              const ca = crestFor(m.away);
                              return (
                                <tr key={i} className="border-b border-border/70 last:border-0 even:bg-surface/50">
                                  <td className="whitespace-nowrap px-2 py-3">{fmtDate(m.date)}</td>
                                  <td className="whitespace-nowrap px-2 py-3 text-muted-foreground">
                                    {m.season}
                                    {m.comp === "kup" ? (
                                      <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase text-foreground">
                                        Kup
                                      </span>
                                    ) : null}
                                    {m.comp === "superkup" ? (
                                      <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase text-foreground">
                                        Superkup
                                      </span>
                                    ) : null}
                                    {m.comp === "jug" ? (
                                      <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase text-foreground">
                                        Jug.
                                      </span>
                                    ) : null}
                                  </td>
                                  <td className="px-2 py-3 text-right font-semibold">
                                    <span className="inline-flex items-center justify-end gap-2">
                                      {m.home}
                                      {ch ? <img src={ch} alt="" className="size-5 object-contain" /> : null}
                                    </span>
                                  </td>
                                  <td className="px-2 py-3 text-center font-bold text-primary">
                                    {m.sh}:{m.sa}
                                  </td>
                                  <td className="px-2 py-3 text-left font-semibold">
                                    <span className="inline-flex items-center gap-2">
                                      {ca ? <img src={ca} alt="" className="size-5 object-contain" /> : null}
                                      {m.away}
                                    </span>
                                  </td>
                                  <td className="px-2 py-3 text-right text-muted-foreground">{fmtAtt(m.att)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
