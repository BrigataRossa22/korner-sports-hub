import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { TableSkeleton } from "@/components/TableSkeleton";
import { useClubCrest } from "@/lib/use-club-crest";
import { getBrojke, type TopRow } from "@/lib/brojke.functions";

export const Route = createFileRoute("/brojke")({
  head: () => ({ meta: [
      { title: "Brojke — Korner BiH" },
      { name: "description", content: "Rekordi, najbolji strijelci i statistika bosanskohercegovačkog fudbala kroz sezone." },
      { property: "og:title", content: "Brojke — Korner BiH" },
      { property: "og:description", content: "Rekordi, najbolji strijelci i statistika bosanskohercegovačkog fudbala kroz sezone." },
    ] }),
  component: BrojkePage,
});

function TopTable({
  title,
  unit,
  rows,
  linkPlayers,
  photos = true,
}: {
  title: string;
  unit: string;
  rows: TopRow[];
  linkPlayers?: boolean;
  photos?: boolean;
}) {
  const crestFor = useClubCrest();
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
        <h2 className="font-display text-lg font-bold uppercase">{title}</h2>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-muted-foreground">Još nema podataka.</p>
      ) : (
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border text-xs uppercase text-muted-foreground">
              <th className="w-12 px-3 py-2 text-center">#</th>
              <th className="px-2 py-2 text-left">Igrač</th>
              <th className="w-24 px-3 py-2 text-right">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const rank = i + 1;
              // Grbovi svih klubova igrača (u sezoni samo klubovi iz te sezone), bez ponavljanja
              const seen = new Set<string>();
              const crests: { club: string; crest: string }[] = [];
              for (const club of r.clubs) {
                const c = crestFor(club);
                if (c && !seen.has(c)) {
                  seen.add(c);
                  crests.push({ club, crest: c });
                }
              }
              return (
                <tr key={`${r.name}-${i}`} className="border-b border-border/70 last:border-0 even:bg-surface/50">
                  <td className={`px-3 py-2.5 text-center font-semibold ${rank <= 3 ? "text-primary" : ""}`}>
                    {rank}
                  </td>
                  <td className="px-2 py-2.5">
                    <span className="flex items-center gap-3">
                      {photos && <PlayerAvatar name={r.name} />}
                      {crests.length > 0 ? (
                        <span className="flex shrink-0 items-center gap-1">
                          {crests.map((c) => (
                            <img key={c.crest} src={c.crest} alt="" title={c.club} className="size-6 shrink-0 object-contain" />
                          ))}
                        </span>
                      ) : (
                        <span className="size-6 shrink-0" />
                      )}
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {linkPlayers ? (
                          <Link
                            to="/igrac/$name"
                            params={{ name: r.name }}
                            title="Prikaži sve golove"
                            className={`font-semibold hover:underline ${rank <= 3 ? "text-primary" : ""}`}
                          >
                            {r.name}
                          </Link>
                        ) : (
                          <span className={`font-semibold ${rank <= 3 ? "text-primary" : ""}`}>{r.name}</span>
                        )}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right text-base font-bold">{r.count}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function BrojkePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["brojke-v4"],
    queryFn: () => getBrojke(),
    staleTime: 60 * 60 * 1000,
  });
  const [seasonSel, setSeasonSel] = useState("");

  // Sezone za izbor (najnovija prva); ako izabrane sezone nema, prikazuje se ukupno
  const seasonList = data ? [...data.seasons].reverse() : [];
  const season = seasonList.includes(seasonSel) ? seasonSel : "";
  // Za sezone 2002-03 do 2008-09 nema podataka o asistencijama
  const noAssists = season !== "" && season <= "2008-09";

  const picker = (
    <label className="mb-5 flex flex-wrap items-center gap-3">
      <span className="text-xs font-semibold uppercase text-muted-foreground">Prikaz</span>
      <select
        value={season}
        onChange={(e) => setSeasonSel(e.target.value)}
        className="rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold"
      >
        <option value="">Ukupno</option>
        {seasonList.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">Statistika</p>
      <h1 className="font-display text-3xl font-bold uppercase">Brojke</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">
        {season
          ? `Najbolji strijelci${noAssists ? "" : " i asistenti"} sezone ${season}`
          : "Svi ligaški golovi i asistencije od 2002-03 do 2026-27 · klikni na igrača da vidiš sve njegove golove"}
        {data && !season
          ? ` · u obračunu ${data.seasons.length} ${data.seasons.length === 1 ? "sezona" : "sezona"}, ${data.goalsTotal} golova · asistencije se vode od 2009-10`
          : ""}
      </p>

      {data && picker}

      {isLoading || !data ? (
        <div className="rounded-lg border border-border bg-card">
          <TableSkeleton rows={10} cols={3} />
        </div>
      ) : (
        <div className={`grid gap-6 ${noAssists ? "" : "lg:grid-cols-2"}`}>
          <TopTable
            title={season ? `Top 10 strijelaca · Liga ${season}` : "Top 25 strijelaca · Liga"}
            unit="Golova"
            rows={season ? (data.scorersBySeason[season] ?? []) : data.scorers}
            linkPlayers
            photos={!season}
          />
          {!noAssists && (
            <TopTable
              title={season ? `Top 10 asistenata · Liga ${season}` : "Top 25 asistenata · Liga"}
              unit="Asistencija"
              rows={season ? (data.assistsBySeason[season] ?? []) : data.assists}
              photos={!season}
            />
          )}
        </div>
      )}
    </main>
  );
}
