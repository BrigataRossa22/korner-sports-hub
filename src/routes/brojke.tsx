import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { TableSkeleton } from "@/components/TableSkeleton";
import { getBrojke, type TopRow } from "@/lib/brojke.functions";
import { useClubCrest } from "@/lib/use-club-crest";

export const Route = createFileRoute("/brojke")({
  head: () => ({ meta: [{ title: "Brojke — Korner BiH" }] }),
  component: BrojkePage,
});

type Mode = "liga" | "kup";

// Grbovi svih klubova za koje je igrač postigao gol (ili asistirao), redom kako je mijenjao klubove
function ClubCrests({ clubs, crestFor }: { clubs: string[]; crestFor: (club: string) => string }) {
  const seen = new Set<string>();
  const items: { src: string; name: string }[] = [];
  for (const c of clubs) {
    const src = crestFor(c);
    if (!src || seen.has(src)) continue;
    seen.add(src);
    items.push({ src, name: c });
  }
  if (items.length === 0) return null;
  return (
    <span className="flex items-center gap-1">
      {items.map((it) => (
        <img key={it.src} src={it.src} alt={it.name} title={it.name} className="size-5 shrink-0 object-contain" />
      ))}
    </span>
  );
}

function TopTable({
  title,
  unit,
  rows,
  tabs,
  linkPlayers,
  photos = true,
}: {
  title: string;
  unit: string;
  rows: TopRow[];
  tabs?: React.ReactNode;
  linkPlayers?: boolean;
  photos?: boolean;
}) {
  const crestFor = useClubCrest();
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
        <h2 className="font-display text-lg font-bold uppercase">{title}</h2>
        {tabs}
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
              return (
                <tr key={`${r.name}-${i}`} className="border-b border-border/70 last:border-0 even:bg-surface/50">
                  <td className={`px-3 py-2.5 text-center font-semibold ${rank <= 3 ? "text-primary" : ""}`}>
                    {rank}
                  </td>
                  <td className="px-2 py-2.5">
                    <span className="flex items-center gap-3">
                      {photos && <PlayerAvatar name={r.name} />}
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
                        <ClubCrests clubs={r.clubs} crestFor={crestFor} />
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
  const [mode, setMode] = useState<Mode>("liga");
  const [seasonSel, setSeasonSel] = useState("");

  // Sezone za izbor (najnovija prva); ako izabrane sezone nema u ovom takmičenju, prikazuje se ukupno
  const seasonList = data ? [...(mode === "liga" ? data.seasons : data.cupSeasons)].reverse() : [];
  // Ukupno je samo za ligu; Kup BiH se gleda po sezonama (zadano: najnovija)
  const season = seasonList.includes(seasonSel) ? seasonSel : mode === "kup" ? (seasonList[0] ?? "") : "";

  const tabs = (
    <div className="flex gap-1">
      {(["liga", "kup"] as Mode[]).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => setMode(m)}
          className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
            mode === m ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"
          }`}
        >
          {m === "liga" ? "Liga" : "Kup BiH"}
        </button>
      ))}
    </div>
  );

  const picker = (
    <label className="mb-5 flex flex-wrap items-center gap-3">
      <span className="text-xs font-semibold uppercase text-muted-foreground">Prikaz</span>
      <select
        value={season}
        onChange={(e) => setSeasonSel(e.target.value)}
        className="rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold"
      >
        {mode === "liga" && <option value="">Ukupno</option>}
        {seasonList.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );

  const cupFrom = data?.cupSeasons[0];
  const cupTo = data?.cupSeasons[data.cupSeasons.length - 1];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">Statistika</p>
      <h1 className="font-display text-3xl font-bold uppercase">Brojke</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">
        {season
          ? `Najbolji strijelci${mode === "liga" ? " i asistenti" : ""} sezone ${season}`
          : mode === "liga"
            ? "Svi ligaški golovi i asistencije od 2002-03 do 2026-27 · klikni na igrača da vidiš sve njegove golove"
            : "Svi golovi u Kupu BiH"}
        {data && !season
          ? mode === "liga"
            ? ` · u obračunu ${data.seasons.length} ${data.seasons.length === 1 ? "sezona" : "sezona"}, ${data.goalsTotal} golova`
            : cupFrom && cupTo
              ? ` · sezone ${cupFrom === cupTo ? cupFrom : `${cupFrom} do ${cupTo}`}, ${data.cupGoalsTotal} golova`
              : ""
          : ""}
      </p>

      {data && picker}

      {isLoading || !data ? (
        <div className="rounded-lg border border-border bg-card">
          <TableSkeleton rows={10} cols={3} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <TopTable
            title={
              season
                ? `Top 10 strijelaca · ${mode === "liga" ? "Liga" : "Kup BiH"} ${season}`
                : mode === "liga"
                  ? "Top 25 strijelaca · Liga"
                  : "Top 25 strijelaca · Kup BiH"
            }
            unit="Golova"
            rows={
              season
                ? ((mode === "liga" ? data.scorersBySeason : data.cupBySeason)[season] ?? [])
                : mode === "liga"
                  ? data.scorers
                  : data.cupScorers
            }
            tabs={tabs}
            linkPlayers={mode === "liga"}
            photos={!season}
          />
          <TopTable
            title={
              season && mode === "liga" ? `Top 10 asistenata · Liga ${season}` : "Top 25 asistenata · Liga"
            }
            unit="Asistencija"
            rows={season && mode === "liga" ? (data.assistsBySeason[season] ?? []) : data.assists}
            photos={!(season && mode === "liga")}
          />
        </div>
      )}
    </main>
  );
}
