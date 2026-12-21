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
  result: string;
  runnerUp: string;
  note?: string;
};

// Najnoviji na vrhu
const ROWS: Row[] = [
  { season: "2024-25", winner: "Zrinjski Mostar", result: "0:0, 4:1 pen.", runnerUp: "Sarajevo", note: "Odlučili jedanaesterci" },
  { season: "2023-24", winner: "Zrinjski Mostar", result: "1:0", runnerUp: "Borac Banja Luka" },
  { season: "1999-00", winner: "Željezničar", result: "0:0, 3:1", runnerUp: "Brotnjo Čitluk" },
  { season: "1998-99", winner: "Bosna Visoko", result: "2:2, 5:4 pen.", runnerUp: "Sarajevo", note: "Odlučili jedanaesterci" },
  { season: "1997-98", winner: "Željezničar", result: "4:0", runnerUp: "Sarajevo" },
  { season: "1996-97", winner: "Sarajevo", result: "2:0, 1:3", runnerUp: "Čelik Zenica", note: "Odlučilo pravilo gola u gostima" },
];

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
        <table className="w-full min-w-[560px] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
              <th className="px-4 py-3 text-left font-semibold">Sezona</th>
              <th className="px-4 py-3 text-left font-semibold">Osvajač</th>
              <th className="px-4 py-3 text-center font-semibold">Rezultat</th>
              <th className="px-4 py-3 text-left font-semibold">Finalist</th>
              <th className="hidden px-4 py-3 text-left font-semibold sm:table-cell">Napomene</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.season} className="border-b border-border/70 last:border-0">
                <td className="whitespace-nowrap px-4 py-3 font-semibold text-primary">{r.season}</td>
                <td className="px-4 py-3">
                  <Club name={r.winner} bold />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-center font-bold">
                  {r.result}
                  {r.note && <span className="block text-[10px] font-semibold uppercase text-muted-foreground sm:hidden">{r.note}</span>}
                </td>
                <td className="px-4 py-3">
                  <Club name={r.runnerUp} />
                </td>
                <td className="hidden px-4 py-3 text-xs text-muted-foreground sm:table-cell">{r.note ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Kod dvomeča rezultati su navedeni redom po mečevima; "pen." označava jedanaesterce.
      </p>
    </div>
  );
}
