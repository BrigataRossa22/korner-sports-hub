import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { EURO_LOGO } from "@/components/EuroTables";
import { LoadError } from "@/components/RouteFallbacks";
import { TableSkeleton } from "@/components/TableSkeleton";
import { getEuroMatches, type EuroMatch } from "@/lib/euromatches.functions";
import { useClubCrest } from "@/lib/use-club-crest";
import { useOpponentCrests } from "@/lib/use-opponent-crest";

export const Route = createFileRoute("/u-evropi-klub/$club")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.club} u Evropi — Korner BiH` },
      { name: "description", content: `Evropski nastupi kluba ${params.club}: utakmice i rezultati.` },
    ],
  }),
  errorComponent: LoadError,
  component: KlubUEvropi,
});

const COMP_NAME: Record<EuroMatch["competition"], string> = {
  LP: "Liga prvaka",
  LE: "Evropska liga",
  KL: "Konferencijska liga",
  KPK: "Kup pobjednika kupova",
};

const COMP_ORDER: EuroMatch["competition"][] = ["LP", "LE", "KL", "KPK"];

function parse(score: string): [number, number] | null {
  const m = /^\s*(\d+)\s*[:\-–]\s*(\d+)/.exec(score ?? "");
  return m ? [Number(m[1]), Number(m[2])] : null;
}

// Boja ćelije rezultata (naš klub je prvi broj): pobjeda zeleno, remi žuto, poraz crveno
function legTint(score: string): string {
  const p = parse(score);
  if (!p) return "";
  if (p[0] > p[1]) return "bg-green-500/20 text-green-700 dark:text-green-400";
  if (p[0] === p[1]) return "bg-yellow-400/25 text-yellow-700 dark:text-yellow-300";
  return "bg-red-500/20 text-red-700 dark:text-red-400";
}

function KlubUEvropi() {
  const { club } = Route.useParams();
  const crestFor = useClubCrest();
  const { data, isLoading } = useQuery({
    queryKey: ["euro-matches"],
    queryFn: () => getEuroMatches(),
  });
  const [sel, setSel] = useState<EuroMatch["competition"] | "UK">("UK");

  const name = club.trim();
  // Najnovija sezona prva; unutar sezone Liga prvaka, pa Evropska liga, pa Konferencijska liga, a unutar
  // takmičenja redom kako su igrana kola (QR1, QR2, ...)
  const allRows = (data ?? [])
    .filter((r) => r.club.trim() === name)
    .sort(
      (a, b) =>
        b.season.localeCompare(a.season) ||
        COMP_ORDER.indexOf(a.competition) - COMP_ORDER.indexOf(b.competition) ||
        a.sort_order - b.sort_order,
    );

  // Biraju se samo takmičenja u kojima je klub zaista igrao
  const playedComps = COMP_ORDER.filter((c) => allRows.some((r) => r.competition === c));
  const active = sel === "UK" || playedComps.includes(sel) ? sel : "UK";
  const rows = active === "UK" ? allRows : allRows.filter((r) => r.competition === active);

  const oppCrest = useOpponentCrests(allRows.map((r) => r.opponent));
  const crest = crestFor(name) || allRows.find((r) => r.club_crest)?.club_crest || "";

  let played = 0;
  let w = 0;
  let d = 0;
  let l = 0;
  let gf = 0;
  let ga = 0;
  for (const r of rows) {
    for (const leg of [r.home, r.away]) {
      const p = parse(leg);
      if (!p) continue;
      played++;
      gf += p[0];
      ga += p[1];
      if (p[0] > p[1]) w++;
      else if (p[0] === p[1]) d++;
      else l++;
    }
  }

  const seasons = new Map<string, number>();
  for (const r of rows) seasons.set(r.season, (seasons.get(r.season) ?? 0) + 1);

  const box = (label: string, value: string | number) => (
    <div className="rounded-lg border border-border bg-card px-3 py-3 text-center">
      <p className="font-display text-2xl font-bold sm:text-3xl">{value}</p>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <Link to="/u-evropi" className="text-sm text-muted-foreground hover:underline">
        ← Nazad na Evropska takmičenja
      </Link>

      <div className="rule-top mb-5 mt-3 pt-3">
        <p className="kicker">Evropska takmičenja · sve utakmice</p>
        <div className="mt-1 flex items-center gap-3">
          {crest && <img src={crest} alt="" className="size-12 shrink-0 object-contain sm:size-16" />}
          <h1 className="font-display text-3xl uppercase sm:text-4xl">{name}</h1>
        </div>
      </div>

      {playedComps.length > 1 && (
        <div className="mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-auto">
          {[
            { key: "UK" as const, label: "Sve", logo: undefined as string | undefined },
            ...playedComps.map((c) => ({ key: c, label: COMP_NAME[c], logo: EURO_LOGO[c] })),
          ].map((o) => {
            const on = active === o.key;
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => setSel(o.key)}
                aria-pressed={on}
                className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-bold uppercase tracking-wide shadow-sm transition sm:px-4 sm:text-sm ${
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted"
                }`}
              >
                {o.logo && (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white p-0.5 dark:bg-transparent dark:p-0">
                    <img
                      src={o.logo}
                      alt=""
                      className="size-full object-contain dark:brightness-0 dark:invert"
                    />
                  </span>
                )}
                <span className="leading-tight">{o.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card">
          <TableSkeleton rows={8} cols={6} />
        </div>
      ) : allRows.length === 0 ? (
        <p className="border-y border-border py-8 text-muted-foreground">
          Nema evropskih utakmica za ovaj klub.
        </p>
      ) : (
        <>
          <section className="mb-8 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {box("Utakmica", played)}
            {box("Pobjeda", w)}
            {box("Remija", d)}
            {box("Poraza", l)}
            {box("Golova", gf)}
            {box("Primljeno", ga)}
          </section>

          <section className="rounded-lg border border-border bg-card">
            <h2 className="border-b border-border px-4 py-3 font-display text-lg font-bold uppercase">
              Sve evropske utakmice
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="px-3 py-2 text-left">Sezona</th>
                    <th className="px-3 py-2 text-left">Takmičenje</th>
                    <th className="px-3 py-2 text-left">Runda</th>
                    <th className="px-3 py-2 text-left">Protivnik</th>
                    <th className="px-3 py-2 text-center">Domaćin</th>
                    <th className="px-3 py-2 text-center">Gost</th>
                    <th className="px-3 py-2 text-center">Ukupno</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const prev = rows[i - 1];
                    const next = rows[i + 1];
                    const newSeason = !prev || prev.season !== r.season;
                    const lastOfSeason = !next || next.season !== r.season;
                    const logo = oppCrest(r.opponent);
                    const comp = EURO_LOGO[r.competition];
                    return (
                      <tr
                        key={r.id}
                        className={lastOfSeason ? "border-b-4 border-foreground/30" : "border-b border-border/60"}
                      >
                        {newSeason && (
                          <td
                            rowSpan={seasons.get(r.season)}
                            className="whitespace-nowrap border-r border-border px-3 py-2 align-middle font-semibold text-primary"
                          >
                            {r.season}
                          </td>
                        )}
                        <td className="px-3 py-2">
                          <span className="flex items-center gap-2 whitespace-nowrap">
                            {comp && (
                              <img
                                src={comp}
                                alt=""
                                className="size-5 shrink-0 object-contain dark:brightness-0 dark:invert"
                              />
                            )}
                            {COMP_NAME[r.competition]}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">{r.round}</td>
                        <td className="px-3 py-2">
                          <span className="flex items-center gap-2 whitespace-nowrap">
                            <span className="flex size-5 shrink-0 items-center justify-center">
                              {logo && (
                                <img
                                  src={logo}
                                  alt=""
                                  loading="lazy"
                                  className="size-5 object-contain"
                                  onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                  }}
                                />
                              )}
                            </span>
                            {r.opponent}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-2 text-center font-semibold ${legTint(r.home)}`}
                        >
                          {r.home || "—"}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-2 text-center font-semibold ${legTint(r.away)}`}
                        >
                          {r.away || "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-center font-bold">{r.agg || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
