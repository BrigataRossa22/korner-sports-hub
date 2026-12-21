import { createFileRoute } from "@tanstack/react-router";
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

type Row = {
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

// Najnoviji na vrhu
const ROWS: Row[] = [
  { season: "2024-25", winner: "Zrinjski Mostar", runnerUp: "Sarajevo", score: "0:0", pen: "4:1" },
  { season: "2023-24", winner: "Zrinjski Mostar", runnerUp: "Borac Banja Luka", score: "1:0" },
  { season: "1999-00", winner: "Željezničar", runnerUp: "Brotnjo Čitluk", legs: ["0:0", "3:1"], total: "3:1" },
  { season: "1998-99", winner: "Bosna Visoko", runnerUp: "Sarajevo", score: "2:2", pen: "5:4" },
  { season: "1997-98", winner: "Željezničar", runnerUp: "Sarajevo", score: "4:0" },
  { season: "1996-97", winner: "Sarajevo", runnerUp: "Čelik Zenica", legs: ["2:0", "1:3"], total: "3:3", tag: "pravilo gola u gostima" },
];

function Result({ r }: { r: Row }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      {r.legs ? (
        <>
          <span className="text-[11px] text-muted-foreground">
            1. meč <span className="font-semibold text-foreground">{r.legs[0]}</span>
          </span>
          <span className="text-[11px] text-muted-foreground">
            2. meč <span className="font-semibold text-foreground">{r.legs[1]}</span>
          </span>
          <span className="mt-0.5 text-sm font-bold">Ukupno {r.total}</span>
        </>
      ) : (
        <span className="text-base font-bold">{r.score}</span>
      )}
      {r.pen && (
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
          pen. {r.pen}
        </span>
      )}
      {r.tag && <span className="text-[10px] font-semibold uppercase text-muted-foreground">{r.tag}</span>}
    </div>
  );
}

function SuperkupArhiva() {
  const crestFor = useClubCrest();

  const Club = ({ name, bold }: { name: string; bold?: boolean }) => {
    const c = crestFor(name);
    return (
      <span className={`flex items-center gap-2 ${bold ? "font-semibold" : ""}`}>
        {c ? <img src={c} alt="" className="size-6 shrink-0 object-contain" /> : <span className="size-6 shrink-0" />}
        <span>{name}</span>
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-5 pt-3">
        <p className="kicker">Kup BiH</p>
        <h1 className="mt-2 font-display text-3xl uppercase sm:text-4xl">Arhiva Superkupa</h1>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[520px] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
              <th className="px-4 py-3 text-left font-semibold">Sezona</th>
              <th className="px-4 py-3 text-left font-semibold">Osvajač</th>
              <th className="px-4 py-3 text-center font-semibold">Rezultat</th>
              <th className="px-4 py-3 text-left font-semibold">Finalist</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.season} className="border-b border-border/70 last:border-0">
                <td className="whitespace-nowrap px-4 py-3 font-semibold text-primary">{r.season}</td>
                <td className="px-4 py-3">
                  <Club name={r.winner} bold />
                </td>
                <td className="px-4 py-3">
                  <Result r={r} />
                </td>
                <td className="px-4 py-3">
                  <Club name={r.runnerUp} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
