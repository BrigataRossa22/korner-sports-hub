import { createFileRoute } from "@tanstack/react-router";
import { Crown, Trophy } from "lucide-react";
import { useClubCrest } from "@/lib/use-club-crest";

export const Route = createFileRoute("/superkup-arhiva")({
  head: () => ({
    meta: [
      { title: "Arhiva Superkupa BiH — Korner BiH" },
      { name: "description", content: "Svi osvajači Superkupa Bosne i Hercegovine: sezona, rezultat i finalist." },
      { property: "og:title", content: "Arhiva Superkupa BiH — Korner BiH" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: SuperkupArhiva,
});

type Final = {
  kind: "final";
  season: string;
  winner: string;
  runnerUp: string;
  /** Rezultat jednog meča */
  score?: string;
  /** Dva meča (rezultati iz ugla osvajača) i ukupan rezultat */
  legs?: [string, string];
  total?: string;
  /** Jedanaesterci */
  pen?: string;
  /** Kratko objašnjenje ispod rezultata */
  tag?: string;
};
type Double = { kind: "double"; season: string; winner: string };
type NotHeld = { kind: "none"; season: string };
type Row = Final | Double | NotHeld;

// Najnoviji na vrhu
const ROWS: Row[] = [
  { kind: "final", season: "2024-25", winner: "Zrinjski Mostar", runnerUp: "Sarajevo", score: "0:0", pen: "4:1" },
  { kind: "final", season: "2023-24", winner: "Zrinjski Mostar", runnerUp: "Borac Banja Luka", score: "1:0" },
  { kind: "none", season: "2001-02 — 2022-23" },
  { kind: "double", season: "2000-01", winner: "Željezničar" },
  { kind: "final", season: "1999-00", winner: "Željezničar", runnerUp: "Brotnjo Čitluk", legs: ["0:0", "3:1"], total: "3:1" },
  { kind: "final", season: "1998-99", winner: "Bosna Visoko", runnerUp: "Sarajevo", score: "2:2", pen: "5:4" },
  { kind: "final", season: "1997-98", winner: "Željezničar", runnerUp: "Sarajevo", score: "4:0" },
  { kind: "final", season: "1996-97", winner: "Sarajevo", runnerUp: "Čelik Zenica", legs: ["2:0", "1:3"], total: "3:3", tag: "pravilo gola u gostima" },
];

function Result({ r }: { r: Final }) {
  return (
    <div className="flex flex-col items-start gap-1 sm:items-center">
      {r.legs ? (
        <div className="flex flex-col items-start gap-0.5 sm:items-center">
          <span className="text-xs text-muted-foreground">
            1. meč <span className="font-semibold text-foreground">{r.legs[0]}</span>
            <span className="mx-1.5">·</span>
            2. meč <span className="font-semibold text-foreground">{r.legs[1]}</span>
          </span>
          <span className="text-lg font-bold leading-tight">Ukupno {r.total}</span>
        </div>
      ) : (
        <span className="text-2xl font-bold leading-tight">{r.score}</span>
      )}
      {r.pen && (
        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-primary">
          Jedanaesterci {r.pen}
        </span>
      )}
      {r.tag && <span className="text-[11px] font-semibold uppercase text-muted-foreground">{r.tag}</span>}
    </div>
  );
}

function SuperkupArhiva() {
  const crestFor = useClubCrest();

  const Crest = ({ name, size = "size-7" }: { name: string; size?: string }) => {
    const c = crestFor(name);
    return c ? (
      <img src={c} alt="" className={`${size} shrink-0 object-contain`} />
    ) : (
      <span className={`${size} shrink-0`} />
    );
  };

  // Broj osvojenih Superkupova (dupla kruna 2000-01 se računa kao naslov)
  const counts = new Map<string, number>();
  for (const r of ROWS) {
    if (r.kind === "none") continue;
    counts.set(r.winner, (counts.get(r.winner) ?? 0) + 1);
  }
  const honors = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "bs"));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-6 pt-3">
        <p className="kicker">Kup BiH</p>
        <h1 className="mt-2 font-display text-3xl uppercase sm:text-4xl">Arhiva Superkupa</h1>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {honors.map(([club, n]) => (
          <div key={club} className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-3">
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

      <div className="hidden grid-cols-[6rem_1fr_11rem_1fr] gap-4 px-5 pb-2 text-xs font-semibold uppercase text-muted-foreground sm:grid">
        <span>Sezona</span>
        <span>Osvajač</span>
        <span className="text-center">Rezultat</span>
        <span>Finalist</span>
      </div>

      <ul className="space-y-3">
        {ROWS.map((r) => {
          if (r.kind === "none") {
            return (
              <li
                key={r.season}
                className="rounded-xl border border-dashed border-border bg-muted/40 px-5 py-4 text-center"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{r.season}</p>
                <p className="mt-0.5 text-sm font-semibold text-muted-foreground">Superkup se nije igrao</p>
              </li>
            );
          }
          if (r.kind === "double") {
            return (
              <li
                key={r.season}
                className="flex items-center gap-4 rounded-xl border border-primary/30 bg-primary/5 px-5 py-4"
              >
                <Crown className="size-6 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">{r.season}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-base font-bold">
                    <Crest name={r.winner} />
                    {r.winner} osvojio duplu krunu
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Prvenstvo i Kup u istoj sezoni, pa Superkup nije igran.
                  </p>
                </div>
              </li>
            );
          }
          return (
            <li
              key={r.season}
              className="rounded-xl border border-border bg-card px-5 py-4 sm:grid sm:grid-cols-[6rem_1fr_11rem_1fr] sm:items-center sm:gap-4"
            >
              <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-primary sm:mb-0">
                <Trophy className="size-4 sm:hidden" />
                {r.season}
              </p>
              <div className="flex items-center gap-2.5 font-semibold">
                <Crest name={r.winner} />
                <span>{r.winner}</span>
              </div>
              <div className="my-3 sm:my-0">
                <Result r={r} />
              </div>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <Crest name={r.runnerUp} size="size-6" />
                <span className="text-sm">
                  <span className="mr-1 text-[10px] font-semibold uppercase sm:hidden">Finalist:</span>
                  {r.runnerUp}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
