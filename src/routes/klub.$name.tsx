import { useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { ClubPrvaLiga } from "@/components/ClubPrvaLiga";
import { ClubTopScorers } from "@/components/ClubTopScorers";
import { ArticleRow } from "@/components/ArticleCard";
import { LoadError } from "@/components/RouteFallbacks";
import { TableSkeleton } from "@/components/TableSkeleton";
import { getClubDetail } from "@/lib/clubdetail.functions";
import { getClubHistory } from "@/lib/clubhistory.functions";
import { getClubPrva } from "@/lib/clubprva.functions";
import { getClubInfo } from "@/lib/clubinfo.functions";
import { getCupMatches, type CupMatch } from "@/lib/cupmatches.functions";
import { getEuroMatches } from "@/lib/euromatches.functions";
import { displayClub, normClub, sameClub } from "@/lib/club-match";
import { getPublicContent } from "@/lib/content.functions";
import { useCrest } from "@/lib/use-crest";
import { useClubCrest } from "@/lib/use-club-crest";
import { useOpponentCrests } from "@/lib/use-opponent-crest";
import { Att } from "@/components/MemberBlur";

const SUPA = "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public/slike/";

// Boje samo u zaglavlju tabela sezona: P zeleno, N žuto, I crveno
const WIN = "text-green-600 dark:text-green-500";
const DRAW = "text-yellow-600 dark:text-yellow-400";
const LOSS = "text-red-600 dark:text-red-500";

export const Route = createFileRoute("/klub/$name")({
  head: ({ params }) => ({
    meta: [
      { title: `${displayClub(params.name)} — Korner BiH` },
      { name: "description", content: `${displayClub(params.name)}: utakmice, trofeji i uspjesi.` },
    ],
  }),
  errorComponent: LoadError,
  component: Klub,
});

type HonourGroup = { title: string; items: { label: string; value: string }[] };

// Tekst iz kolone "honours": red bez dvotačke je naslov takmičenja, red s dvotačkom je uspjeh
// ("Pobjednik (2): 2005-06, 2018-19"). Prazni redovi se preskaču.
function parseHonours(text: string | null | undefined): HonourGroup[] {
  const groups: HonourGroup[] = [];
  for (const raw of (text ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const i = line.indexOf(":");
    if (i === -1) {
      groups.push({ title: line, items: [] });
      continue;
    }
    if (groups.length === 0) groups.push({ title: "Uspjesi", items: [] });
    groups[groups.length - 1]!.items.push({
      label: line.slice(0, i).trim(),
      value: line.slice(i + 1).trim(),
    });
  }
  return groups.filter((g) => g.items.length > 0);
}

type Comp = "liga" | "kup" | "evropa" | "prva";

const COMP_LABEL: Record<Comp, string> = {
  liga: "Premijer liga",
  kup: "Kup BiH",
  evropa: "Evropa",
  prva: "Prva liga BiH",
};

const EURO_COMPS: { key: string; title: string }[] = [
  { key: "LP", title: "Liga prvaka" },
  { key: "LE", title: "Liga Evrope" },
  { key: "KL", title: "Konferencijska liga" },
  { key: "KPK", title: "Kup pobjednika kupova" },
];

const CUP_ORDER = ["Q1", "Q2", "1/32", "1/16", "1/8", "1/4", "1/2", "Finale"];
const CUP_TITLE: Record<string, string> = {
  Q1: "Q1",
  Q2: "Q2",
  "1/32": "1/32 finala",
  "1/16": "1/16 finala",
  "1/8": "1/8 finala",
  "1/4": "Četvrtfinale",
  "1/2": "Polufinale",
  Finale: "Finale",
};

type CompRow = {
  season: string;
  stage: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  avg: number | null;
  attSum: number;
  attCount: number;
};

const ns = (s: string) => s.replace(/[–—]/g, "-").trim();

function parseScore(score: string): [number, number] | null {
  const m = /^\s*(\d+)\s*[:\-–]\s*(\d+)/.exec(score ?? "");
  return m ? [Number(m[1]), Number(m[2])] : null;
}

// Boja ćelije rezultata (naš klub je prvi broj): pobjeda zeleno, remi žuto, poraz crveno
function legTint(score: string): string {
  const p = parseScore(score);
  if (!p) return "";
  if (p[0] > p[1]) return "bg-green-500/20";
  if (p[0] === p[1]) return "bg-yellow-400/25";
  return "bg-red-500/20";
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

// Prosjek = zbir gledalaca / broj utakmica
function wavg(sum: number, count: number): number | null {
  return count > 0 ? Math.round(sum / count) : null;
}

const fmtAvg = (n: number | null, season?: string) => <Att n={n} season={season} />;

type MobileRow = {
  season: string;
  sub?: string;
  played: number;
  w: number;
  d: number;
  l: number;
  avg: number | null;
};

function Klub() {
  const { name } = Route.useParams();
  const crestFor = useCrest();
  const clubCrest = useClubCrest();
  const [pickComp, setPickComp] = useState<Comp>("liga");
  const navigate = useNavigate();
  const router = useRouter();
  // Nazad: vraća tamo odakle si došao (vječna lista, klubovi...), a ako nema historije, na klubove
  const goBack = () => {
    if (router.history.canGoBack()) router.history.back();
    else void navigate({ to: "/klubovi" });
  };
  // Uspjesi / Trofeji / Najbolji strijelci / U Evropi jedan ispod drugog, otvara se onaj koji izabereš
  const [mobileOpen, setMobileOpen] = useState<string | null>(null);

  // Klik na sezonu otvara novu stranicu: tabela sezone gore, sve utakmice ispod
  const openSeason = (s: string) => {
    void navigate({ to: "/arhiva/$season/$club", params: { season: ns(s), club: name } });
  };

  const SeasonButton = ({ season, note }: { season: string; note?: string }) => (
    <Link
      to="/arhiva/$season/$club"
      params={{ season: ns(season), club: name }}
      title="Otvori tabelu i sve utakmice ove sezone"
      className="text-left font-semibold text-primary hover:underline"
    >
      {season}
      {note && <span className="ml-1 text-xs font-normal text-muted-foreground">{note}</span>}
    </Link>
  );

  // Kompaktna tabela za mobitel (kao "Pregled po godinama"): sezona, Ut., P, N, I, prosjek
  const MobileSeasonTable = ({ rows }: { rows: MobileRow[] }) => (
    <div className="max-h-80 overflow-auto sm:hidden">
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b border-border text-xs uppercase text-muted-foreground">
            <th className="px-3 py-2 text-left">Sezona</th>
            <th className="px-1.5 py-2 text-right">Ut.</th>
            <th className={`px-1.5 py-2 text-right ${WIN}`}>P</th>
            <th className={`px-1.5 py-2 text-right ${DRAW}`}>N</th>
            <th className={`px-1.5 py-2 text-right ${LOSS}`}>I</th>
            <th className="px-3 py-2 text-right">Prosjek</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            return (
              <tr
                key={r.season}
                onClick={() => openSeason(r.season)}
                className="cursor-pointer border-b border-border/70 last:border-0"
              >
                <td className="px-3 py-2.5">
                  <span className="text-primary">{r.season}</span>
                  {r.sub && (
                    <span className="block text-[10px] font-normal leading-tight text-muted-foreground">
                      {r.sub}
                    </span>
                  )}
                </td>
                <td className="px-1.5 py-2.5 text-right">{r.played}</td>
                <td className="px-1.5 py-2.5 text-right">{r.w}</td>
                <td className="px-1.5 py-2.5 text-right">{r.d}</td>
                <td className="px-1.5 py-2.5 text-right">{r.l}</td>
                <td className="px-3 py-2.5 text-right">{fmtAvg(r.avg, r.season)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const { data, isLoading: detailLoading } = useQuery({
    queryKey: ["club-detail", name],
    queryFn: () => getClubDetail({ data: { name } }),
  });
  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ["club-history-v2", name],
    queryFn: () => getClubHistory({ data: { name } }),
  });
  const { data: info, isLoading: infoLoading } = useQuery({
    queryKey: ["club-info", name],
    queryFn: () => getClubInfo({ data: { name } }),
  });
  const honours = parseHonours(info?.honours);
  const { data: prvaData, isLoading: prvaLoading } = useQuery({
    queryKey: ["club-prva", name],
    queryFn: () => getClubPrva({ data: { name } }),
  });
  const { data: euro } = useQuery({
    queryKey: ["euro-matches"],
    queryFn: () => getEuroMatches(),
  });
  const { data: cup } = useQuery({
    queryKey: ["cup-matches"],
    queryFn: () => getCupMatches(),
  });

  // Vijesti o klubu: oznaka iznad naslova (kicker) je klub, ili je ime kluba u naslovu
  const [allNews, setAllNews] = useState(false);
  const { data: newsContent } = useQuery({
    queryKey: ["korner-content"],
    queryFn: () => getPublicContent(),
  });
  const clubKey = normClub(name);
  const clubNews = (newsContent?.articles ?? [])
    .filter((a) => {
      if (a.kicker && a.kicker.split(/[·|\/,-]/).some((part) => sameClub(part.trim(), name))) return true;
      return clubKey.length >= 4 && ` ${normClub(a.title)} `.includes(` ${clubKey} `);
    })
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

  const crest = clubCrest(name) || crestFor(name);

  // Godina osnivanja (samo godina), slika stadiona u pozadini, podaci za klub u aktuelnoj ligi
  const foundedYear = info?.founded
    ? (/\b(\d{4})\b/.exec(info.founded)?.[1] ?? info.founded)
    : "";
  const cover = (info?.cover ?? "").trim();
  const coverUrl = cover ? (cover.startsWith("http") ? cover : `${SUPA}${cover}`) : "";
  const currentRow = (history ?? []).find((r) => r.current);

  // ---- Kup BiH po sezonama ----
  const kupRows: CompRow[] = (() => {
    const bySeason = new Map<string, CupMatch[]>();
    for (const m of cup ?? []) {
      if (!(sameClub(m.home, name) || sameClub(m.away, name))) continue;
      const s = ns(m.season);
      bySeason.set(s, [...(bySeason.get(s) ?? []), m]);
    }
    return [...bySeason.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([season, ms]) => {
        let w = 0,
          d = 0,
          l = 0,
          gf = 0,
          ga = 0,
          best = -1;
        let finalGf = 0,
          finalGa = 0,
          hasFinal = false;
        // Finale koje se igra jednom je na neutralnom terenu: ne ulazi u prosjek gledalaca
        const finalCount = ms.filter((x) => x.round === "Finale").length;
        // Penali u finalu (odlučuju pobjednika kad je ukupan rezultat izjednačen)
        let finalPf = 0,
          finalPa = 0;
        let attSum = 0,
          attCount = 0;
        for (const m of ms) {
          const isHome = sameClub(m.home, name);
          const idx = CUP_ORDER.indexOf(m.round);
          if (idx > best) best = idx;
          const neutralFinal = m.round === "Finale" && finalCount === 1;
          if (isHome && !neutralFinal && m.attendance > 0) {
            attSum += m.attendance;
            attCount++;
          }
          if (m.score_home === null || m.score_away === null) continue;
          const a = isHome ? m.score_home : m.score_away;
          const b = isHome ? m.score_away : m.score_home;
          gf += a;
          ga += b;
          if (a > b) w++;
          else if (a === b) d++;
          else l++;
          if (m.round === "Finale") {
            hasFinal = true;
            finalGf += a;
            finalGa += b;
            if (m.pen_home != null && m.pen_away != null) {
              finalPf += isHome ? m.pen_home : m.pen_away;
              finalPa += isHome ? m.pen_away : m.pen_home;
            }
          }
        }
        const lastRound = best >= 0 ? CUP_ORDER[best]! : (ms[0]?.round ?? "—");
        let stage = CUP_TITLE[lastRound] ?? lastRound;
        if (lastRound === "Finale" && hasFinal) {
          stage =
            finalGf > finalGa || (finalGf === finalGa && finalPf > finalPa)
              ? "Pobjednik"
              : "Finalista";
        }
        return {
          season,
          stage,
          played: w + d + l,
          wins: w,
          draws: d,
          losses: l,
          gf,
          ga,
          avg: wavg(attSum, attCount),
          attSum,
          attCount,
        };
      });
  })();

  // ---- Evropa po sezonama ----
  const euroRows: CompRow[] = (() => {
    const bySeason = new Map<string, NonNullable<typeof euro>>();
    for (const e of euro ?? []) {
      if (!sameClub(e.club, name)) continue;
      const s = ns(e.season);
      bySeason.set(s, [...(bySeason.get(s) ?? []), e]);
    }
    return [...bySeason.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([season, es]) => {
        let w = 0,
          d = 0,
          l = 0,
          gf = 0,
          ga = 0;
        let attSum = 0,
          attCount = 0;
        const sorted = [...es].sort((a, b) => a.sort_order - b.sort_order);
        for (const e of es) {
          if ((e.attendance ?? 0) > 0) {
            attSum += e.attendance;
            attCount++;
          }
          for (const leg of [e.home, e.away]) {
            const p = parseScore(leg);
            if (!p) continue;
            gf += p[0];
            ga += p[1];
            if (p[0] > p[1]) w++;
            else if (p[0] === p[1]) d++;
            else l++;
          }
        }
        return {
          season,
          stage: sorted[sorted.length - 1]?.round ?? "—",
          played: w + d + l,
          wins: w,
          draws: d,
          losses: l,
          gf,
          ga,
          avg: wavg(attSum, attCount),
          attSum,
          attCount,
        };
      });
  })();

  // ---- Evropa: sve utakmice kluba + statistika po takmičenju ----
  const euroAll = (euro ?? []).filter((e) => sameClub(e.club, name));
  // Isti izvor grbova kao na stranici Evropa (baza + ono što je već pronađeno)
  const oppCrest = useOpponentCrests(euroAll.map((e) => e.opponent));
  const euroSeasons = [...new Set(euroAll.map((e) => ns(e.season)))].sort((a, b) =>
    b.localeCompare(a),
  );
  const euroStats = EURO_COMPS.map(({ key, title }) => {
    const list = euroAll.filter((e) => e.competition === key);
    let w = 0,
      d = 0,
      l = 0,
      gf = 0,
      ga = 0;
    for (const e of list) {
      for (const leg of [e.home, e.away]) {
        const p = parseScore(leg);
        if (!p) continue;
        gf += p[0];
        ga += p[1];
        if (p[0] > p[1]) w++;
        else if (p[0] === p[1]) d++;
        else l++;
      }
    }
    return {
      key,
      title,
      seasons: new Set(list.map((e) => ns(e.season))).size,
      played: w + d + l,
      w,
      d,
      l,
      gf,
      ga,
      has: list.length > 0,
    };
  }).filter((s) => s.has);

  // Prikaži samo takmičenja u kojima je klub igrao
  const availableComps: Comp[] = (["liga", "kup", "evropa", "prva"] as Comp[]).filter((c) => {
    if (c === "liga") return historyLoading || (history ?? []).length > 0;
    if (c === "kup") return kupRows.length > 0;
    if (c === "evropa") return euroRows.length > 0;
    return prvaLoading || (prvaData ?? []).length > 0;
  });
  const comp: Comp = availableComps.includes(pickComp) ? pickComp : (availableComps[0] ?? "liga");

  const otherRows = comp === "kup" ? kupRows : euroRows;
  const showStage = comp === "kup";

  const sumLiga = (pick: (r: NonNullable<typeof history>[number]) => number) =>
    (history ?? []).reduce((s, r) => s + pick(r), 0);
  const ligaTotalAvg = wavg(
    sumLiga((r) => r.attSum),
    sumLiga((r) => r.attCount),
  );

  const sumOther = (pick: (r: CompRow) => number) => otherRows.reduce((s, r) => s + pick(r), 0);
  const otherTotalAvg = wavg(
    sumOther((r) => r.attSum),
    sumOther((r) => r.attCount),
  );

  // ---- Meni rubrika (Uspjesi, Trofeji, Najbolji strijelci, U Evropi) ----
  const mobileItems: { id: string; label: string; body: ReactNode }[] = [];
  if (honours.length > 0) {
    mobileItems.push({
      id: "uspjesi",
      label: "Uspjesi",
      body: (
        <div className="grid gap-x-8 gap-y-5 p-4 sm:grid-cols-2 sm:p-5">
          {honours.map((g) => (
            <div key={g.title}>
              <h3 className="font-display text-base font-bold">{g.title}</h3>
              <ul className="mt-2 space-y-1.5 border-l-2 border-primary/40 pl-3 text-sm">
                {g.items.map((it, i) => (
                  <li key={i}>
                    {it.label && <span className="font-semibold">{it.label}</span>}
                    {it.label && it.value ? ": " : ""}
                    <span className="text-muted-foreground">{it.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ),
    });
  } else if (data && data.achievements.length > 0) {
    mobileItems.push({
      id: "uspjesi",
      label: "Uspjesi",
      body: (
        <ul className="space-y-2 p-4 text-sm">
          {data.achievements.map((a) => (
            <li key={a.id} className="border-b border-border pb-2 last:border-0">
              {a.text}
            </li>
          ))}
        </ul>
      ),
    });
  }
  if (data && data.trophies.length > 0) {
    mobileItems.push({
      id: "trofeji",
      label: "Trofeji",
      body: (
        <div className="grid gap-2 p-3 sm:grid-cols-2 sm:gap-4 sm:p-4 lg:grid-cols-4">
          {data.trophies.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-3 rounded-md border border-border p-2.5 sm:block sm:p-4 sm:text-center"
            >
              {t.image && (
                <img
                  src={t.image.startsWith("http") ? t.image : `${SUPA}${t.image}`}
                  alt=""
                  className="h-12 w-10 shrink-0 object-contain sm:mx-auto sm:h-24 sm:w-auto"
                />
              )}
              <div className="min-w-0">
                <p className="font-display text-lg font-bold leading-tight sm:mt-3 sm:text-2xl">
                  {t.times}×
                </p>
                <p className="text-sm font-semibold leading-tight">{t.title}</p>
                {t.years && <p className="mt-0.5 text-xs text-muted-foreground sm:mt-1">{t.years}</p>}
              </div>
            </div>
          ))}
        </div>
      ),
    });
  }
  mobileItems.push({
    id: "strijelci",
    label: "Najbolji strijelci",
    body: (
      <div className="[&>section]:mt-0 [&>section]:rounded-none [&>section]:border-0">
        <ClubTopScorers name={name} />
      </div>
    ),
  });
  if (euroAll.length > 0) {
    mobileItems.push({
      id: "evropa",
      label: "U Evropi",
      body: (
        <div className="space-y-6 p-3 sm:p-4">
          {EURO_COMPS.map(({ key, title }) => {
            // Redom od najstarije sezone, unutar sezone po rundama
            const list = euroAll
              .filter((e) => e.competition === key)
              .sort((a, b) => ns(a.season).localeCompare(ns(b.season)) || a.sort_order - b.sort_order);
            if (list.length === 0) return null;
            const seasonCount = new Map<string, number>();
            for (const e of list) {
              const s = ns(e.season);
              seasonCount.set(s, (seasonCount.get(s) ?? 0) + 1);
            }
            const seen = new Set<string>();
            return (
              <div key={key} className="overflow-hidden rounded-md border border-border">
                <h3 className="border-b border-border bg-surface px-3 py-2.5 font-display text-base font-bold uppercase">
                  {title}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-border text-[10px] uppercase text-muted-foreground sm:text-xs">
                        <th className="px-3 py-2 text-left">Sezona</th>
                        <th className="px-2 py-2 text-left">Runda</th>
                        <th className="px-3 py-2 text-left">Protivnik</th>
                        <th className="px-2 py-2 text-center">Domaćin</th>
                        <th className="px-2 py-2 text-center">Gost</th>
                        <th className="px-3 py-2 text-center">Ukupno</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((e) => {
                        const s = ns(e.season);
                        const first = !seen.has(s);
                        seen.add(s);
                        const oppLogo = oppCrest(e.opponent) || clubCrest(e.opponent);
                        return (
                          <tr key={e.id} className="border-t border-border">
                            {first && (
                              <td
                                rowSpan={seasonCount.get(s) ?? 1}
                                className="border-r border-border bg-surface px-3 py-2.5 align-middle font-semibold text-primary"
                              >
                                {s}
                              </td>
                            )}
                            <td className="px-2 py-2.5">{e.round}</td>
                            <td className="px-3 py-2.5">
                              <span className="flex items-center gap-2.5 font-medium">
                                {oppLogo ? (
                                  <img
                                    src={oppLogo}
                                    alt=""
                                    loading="eager"
                                    decoding="async"
                                    className="size-7 shrink-0 object-contain"
                                  />
                                ) : (
                                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                                    {initials(e.opponent)}
                                  </span>
                                )}
                                {e.opponent}
                              </span>
                            </td>
                            <td className={`px-2 py-2.5 text-center ${legTint(e.home)}`}>
                              {e.home || "—"}
                            </td>
                            <td className={`px-2 py-2.5 text-center ${legTint(e.away)}`}>
                              {e.away || "—"}
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold">{e.agg || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          <div>
            <h3 className="font-display text-base font-bold uppercase">Statistika po takmičenju</h3>
            <div className="mt-2 overflow-x-auto rounded-md border border-border">
              <table className="w-full min-w-[480px] text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-border bg-surface text-[10px] uppercase text-muted-foreground sm:text-xs">
                    <th className="px-3 py-2 text-left">Takmičenje</th>
                    <th className="px-2 py-2 text-center">Sezona</th>
                    <th className="px-2 py-2 text-center">Ut.</th>
                    <th className={`px-2 py-2 text-center ${WIN}`}>P</th>
                    <th className={`px-2 py-2 text-center ${DRAW}`}>N</th>
                    <th className={`px-2 py-2 text-center ${LOSS}`}>I</th>
                    <th className="px-2 py-2 text-center">Golovi</th>
                  </tr>
                </thead>
                <tbody>
                  {euroStats.map((s) => (
                    <tr key={s.key} className="border-t border-border">
                      <td className="px-3 py-2.5 font-semibold">{s.title}</td>
                      <td className="px-2 py-2.5 text-center">{s.seasons}</td>
                      <td className="px-2 py-2.5 text-center">{s.played}</td>
                      <td className="px-2 py-2.5 text-center">{s.w}</td>
                      <td className="px-2 py-2.5 text-center">{s.d}</td>
                      <td className="px-2 py-2.5 text-center">{s.l}</td>
                      <td className="px-2 py-2.5 text-center">
                        {s.gf}:{s.ga}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-4 border-foreground/30 bg-surface font-bold">
                    <td className="px-3 py-2.5 uppercase">Ukupno</td>
                    <td className="px-2 py-2.5 text-center">{euroSeasons.length}</td>
                    <td className="px-2 py-2.5 text-center">
                      {euroStats.reduce((a, s) => a + s.played, 0)}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      {euroStats.reduce((a, s) => a + s.w, 0)}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      {euroStats.reduce((a, s) => a + s.d, 0)}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      {euroStats.reduce((a, s) => a + s.l, 0)}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      {euroStats.reduce((a, s) => a + s.gf, 0)}:{euroStats.reduce((a, s) => a + s.ga, 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      ),
    });
  }
  const newsItem: { id: string; label: string; body: ReactNode } = {
    id: "vijesti",
    label: "Vijesti",
    body:
      clubNews.length === 0 ? (
        <p className="px-4 py-5 text-sm text-muted-foreground">Za ovaj klub još nema vijesti.</p>
      ) : (
        <div className="px-4 pb-3 pt-1">
          {(allNews ? clubNews : clubNews.slice(0, 3)).map((a) => (
            <ArticleRow key={a.id} article={a} />
          ))}
          {clubNews.length > 3 && (
            <div className="flex justify-end border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setAllNews((v) => !v)}
                className="text-xs font-semibold uppercase tracking-wide text-primary hover:underline"
              >
                {allNews ? "Prikaži manje" : `Sve vijesti (${clubNews.length}) →`}
              </button>
            </div>
          )}
        </div>
      ),
  };

  // Dok se učitava klub: skeleton umjesto praznog ekrana
  if (detailLoading || historyLoading || infoLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12" role="status" aria-busy="true" aria-label="Učitavanje">
        <button type="button" onClick={goBack} className="text-sm text-muted-foreground hover:underline">
          ← Nazad
        </button>
        <section className="mb-8 mt-3 overflow-hidden rounded-2xl bg-ink">
          <div className="flex animate-pulse items-center gap-5 px-5 py-8 sm:gap-8 sm:px-8 sm:py-10">
            <div className="size-24 shrink-0 rounded-full bg-white/15 sm:size-36" />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="h-4 w-40 max-w-full rounded bg-white/15" />
              <div className="h-9 w-64 max-w-full rounded bg-white/20 sm:h-12" />
              <div className="hidden h-3 w-32 rounded bg-white/10 sm:block" />
            </div>
          </div>
        </section>
        <div className="mb-8 animate-pulse space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 rounded-lg border border-border bg-card" />
          ))}
        </div>
        <section className="mt-10 rounded-lg border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <div className="h-5 w-24 animate-pulse rounded bg-muted" />
          </div>
          <TableSkeleton rows={6} cols={10} />
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <button type="button" onClick={goBack} className="text-sm text-muted-foreground hover:underline">
        ← Nazad
      </button>

      {/* ---- Naslovni dio kluba: grb, ime, godina osnivanja | stadion, slika stadiona u pozadini ---- */}
      <section className="relative mb-8 mt-3 overflow-hidden rounded-2xl bg-ink text-white">
        {coverUrl && (
          <img
            src={coverUrl}
            alt=""
            className="absolute inset-0 size-full object-cover"
            loading="eager"
          />
        )}
        <div
          className={`absolute inset-0 ${
            coverUrl
              ? "bg-gradient-to-r from-black/85 via-black/60 to-black/30"
              : "bg-gradient-to-br from-primary/40 via-ink to-ink"
          }`}
        />
        <div className="relative flex flex-col gap-6 px-5 py-8 sm:px-8 sm:py-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5 sm:gap-8">
            {crest && (
              <img
                src={crest}
                alt=""
                className="size-24 shrink-0 object-contain drop-shadow-lg sm:size-36"
              />
            )}
            <div className="min-w-0">
              {(foundedYear || info?.stadium) && (
                <p className="text-sm text-white/80 sm:text-base">
                  {foundedYear}
                  {foundedYear && info?.stadium ? (
                    <span className="mx-2 inline-block h-3.5 w-px bg-white/50 align-middle" />
                  ) : null}
                  {info?.stadium}
                </p>
              )}
              <h1 className="mt-1 font-display text-3xl font-bold uppercase leading-tight sm:text-5xl">
                {displayClub(name)}
              </h1>
              <p className="mt-2 hidden text-xs uppercase tracking-[0.15em] text-white/60 sm:block">
                Klub · sezona 2026/27
              </p>
            </div>
          </div>

          {currentRow && (
            <dl className="hidden w-full shrink-0 divide-y divide-white/20 rounded-xl border border-white/20 bg-white/10 px-4 backdrop-blur-md sm:block lg:w-72">
              {[
                ["Trenutna pozicija", currentRow.position ?? "—"],
                ["Odigrano utakmica", currentRow.played],
                ["Pobjeda", currentRow.wins],
                ["Postignuto golova", currentRow.gf],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-center justify-between py-3">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-white/85">
                    {label}
                  </dt>
                  <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      {/* ---- Meni: Uspjesi, Trofeji, Najbolji strijelci, U Evropi (svi ekrani) ---- */}
      <div className="mb-8 space-y-2">
        {mobileItems.map((it) => {
          const isOpen = mobileOpen === it.id;
          return (
            <div key={it.id} className="overflow-hidden rounded-lg border border-border bg-card">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setMobileOpen(isOpen ? null : it.id)}
                className="flex w-full items-center justify-between px-4 py-3.5 font-display text-base font-bold uppercase sm:text-lg"
              >
                {it.label}
                <ChevronDown
                  className={`size-5 text-muted-foreground transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && <div className="border-t border-border">{it.body}</div>}
            </div>
          );
        })}
      </div>

      <section className="mt-10 rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="font-display text-lg font-bold uppercase">Sezone</h2>
          <div className="flex flex-wrap gap-2">
            {availableComps.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPickComp(c)}
                className={`rounded-md border px-3 py-1 font-display text-xs font-semibold uppercase tracking-wide ${
                  comp === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:bg-muted"
                }`}
              >
                {COMP_LABEL[c]}
              </button>
            ))}
          </div>
        </div>

        {comp === "liga" ? (
          historyLoading ? (
            <TableSkeleton rows={6} cols={10} />
          ) : !history || history.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Još nema podataka.</p>
          ) : (
            <>
              {/* ---- Mobitel: kompaktna tabela, klik otvara stranicu sezone ---- */}
              <MobileSeasonTable
                rows={history.map((r) => ({
                  season: r.season,
                  sub: [
                    r.position ? `${r.position}. mjesto` : "",
                    r.current ? "u toku" : "",
                  ]
                    .filter(Boolean)
                    .join(" · "),
                  played: r.played,
                  w: r.wins,
                  d: r.draws,
                  l: r.losses,
                  avg: r.avg,
                }))}
              />

              {/* ---- Računar: tabela ---- */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[700px] table-fixed text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
                      <th className="px-3 py-3 text-left">Sezona</th>
                      <th className="w-24 px-3 py-3 text-center">Utakmica</th>
                      <th className={`w-20 px-3 py-3 text-center ${WIN}`}>P</th>
                      <th className={`w-20 px-3 py-3 text-center ${DRAW}`}>N</th>
                      <th className={`w-20 px-3 py-3 text-center ${LOSS}`}>I</th>
                      <th className="w-24 px-3 py-3 text-center">Golova</th>
                      <th className="w-24 px-3 py-3 text-center">Primljenih</th>
                      <th className="w-24 px-3 py-3 text-center">Plasman</th>
                      <th className="w-28 px-3 py-3 text-center">Prosjek</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((r) => (
                      <tr key={r.season} className="border-t border-border">
                        <td className="px-3 py-3">
                          <SeasonButton season={r.season} note={r.current ? "(u toku)" : undefined} />
                        </td>
                        <td className="px-3 py-3 text-center">{r.played}</td>
                        <td className="px-3 py-3 text-center">{r.wins}</td>
                        <td className="px-3 py-3 text-center">{r.draws}</td>
                        <td className="px-3 py-3 text-center">{r.losses}</td>
                        <td className="px-3 py-3 text-center">{r.gf}</td>
                        <td className="px-3 py-3 text-center">{r.ga}</td>
                        <td className="px-3 py-3 text-center font-semibold">{r.position ?? "—"}</td>
                        <td className="px-3 py-3 text-center">{fmtAvg(r.avg, r.season)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-4 border-foreground/30 bg-surface font-bold">
                      <td className="px-3 py-3 uppercase">Ukupno</td>
                      <td className="px-3 py-3 text-center">{sumLiga((r) => r.played)}</td>
                      <td className="px-3 py-3 text-center">{sumLiga((r) => r.wins)}</td>
                      <td className="px-3 py-3 text-center">{sumLiga((r) => r.draws)}</td>
                      <td className="px-3 py-3 text-center">{sumLiga((r) => r.losses)}</td>
                      <td className="px-3 py-3 text-center">{sumLiga((r) => r.gf)}</td>
                      <td className="px-3 py-3 text-center">{sumLiga((r) => r.ga)}</td>
                      <td className="px-3 py-3 text-center">—</td>
                      <td className="px-3 py-3 text-center">{fmtAvg(ligaTotalAvg)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )
        ) : comp === "prva" ? (
          <ClubPrvaLiga name={name} />
        ) : otherRows.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Za ovo takmičenje još nema podataka za ovaj klub.
          </p>
        ) : (
          <>
            {/* ---- Mobitel: kompaktna tabela, klik otvara stranicu sezone ---- */}
            <MobileSeasonTable
              rows={otherRows.map((r) => ({
                season: r.season,
                sub: showStage ? r.stage : undefined,
                played: r.played,
                w: r.wins,
                d: r.draws,
                l: r.losses,
                avg: r.avg,
              }))}
            />

            {/* ---- Računar: tabela ---- */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[720px] table-fixed text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
                    <th className="px-3 py-3 text-left">Sezona</th>
                    {showStage && <th className="px-3 py-3 text-left">Najdalje</th>}
                    <th className="w-24 px-3 py-3 text-center">Utakmica</th>
                    <th className={`w-20 px-3 py-3 text-center ${WIN}`}>P</th>
                    <th className={`w-20 px-3 py-3 text-center ${DRAW}`}>N</th>
                    <th className={`w-20 px-3 py-3 text-center ${LOSS}`}>I</th>
                    <th className="w-24 px-3 py-3 text-center">Golova</th>
                    <th className="w-24 px-3 py-3 text-center">Primljenih</th>
                    <th className="w-28 px-3 py-3 text-center">Prosjek</th>
                  </tr>
                </thead>
                <tbody>
                  {otherRows.map((r) => (
                    <tr key={r.season} className="border-t border-border">
                      <td className="px-3 py-3">
                        <SeasonButton season={r.season} />
                      </td>
                      {showStage && (
                        <td className="px-3 py-3 font-semibold text-primary">{r.stage}</td>
                      )}
                      <td className="px-3 py-3 text-center">{r.played}</td>
                      <td className="px-3 py-3 text-center">{r.wins}</td>
                      <td className="px-3 py-3 text-center">{r.draws}</td>
                      <td className="px-3 py-3 text-center">{r.losses}</td>
                      <td className="px-3 py-3 text-center">{r.gf}</td>
                      <td className="px-3 py-3 text-center">{r.ga}</td>
                      <td className="px-3 py-3 text-center">{fmtAvg(r.avg, r.season)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-4 border-foreground/30 bg-surface font-bold">
                    <td className="px-3 py-3 uppercase">Ukupno</td>
                    {showStage && <td className="px-3 py-3">—</td>}
                    <td className="px-3 py-3 text-center">{sumOther((r) => r.played)}</td>
                    <td className="px-3 py-3 text-center">{sumOther((r) => r.wins)}</td>
                    <td className="px-3 py-3 text-center">{sumOther((r) => r.draws)}</td>
                    <td className="px-3 py-3 text-center">{sumOther((r) => r.losses)}</td>
                    <td className="px-3 py-3 text-center">{sumOther((r) => r.gf)}</td>
                    <td className="px-3 py-3 text-center">{sumOther((r) => r.ga)}</td>
                    <td className="px-3 py-3 text-center">{fmtAvg(otherTotalAvg)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
        <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
          Klikni na sezonu da otvoriš tabelu i sve utakmice te sezone.
        </p>
      </section>

      {/* ---- Vijesti o klubu: na dnu stranice ---- */}
      <div className="mt-8 overflow-hidden rounded-lg border border-border bg-card">
        <button
          type="button"
          aria-expanded={mobileOpen === newsItem.id}
          onClick={() => setMobileOpen(mobileOpen === newsItem.id ? null : newsItem.id)}
          className="flex w-full items-center justify-between px-4 py-3.5 font-display text-base font-bold uppercase sm:text-lg"
        >
          {newsItem.label}
          <ChevronDown
            className={`size-5 text-muted-foreground transition-transform ${
              mobileOpen === newsItem.id ? "rotate-180" : ""
            }`}
          />
        </button>
        {mobileOpen === newsItem.id && <div className="border-t border-border">{newsItem.body}</div>}
      </div>
    </div>
  );
}
