import { isEurope, isRelegated, TONE_BG } from "@/lib/relegation";

// Mali natpis ispod tabele: šta znače zelena, plava i crvena boja
export function TableLegend({
  season,
  positions,
  current = false,
}: {
  season: string;
  positions: number[];
  current?: boolean;
}) {
  const hasChamp = positions.includes(1);
  const hasEuro = positions.some((p) => isEurope(season, p));
  const hasRel = positions.some((p) => isRelegated(season, p));
  if (!hasChamp && !hasEuro && !hasRel) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border px-3 py-2 text-xs text-muted-foreground">
      {hasChamp && (
        <span className="flex items-center gap-2">
          <span className={`size-3 rounded-sm ring-1 ring-green-300 dark:ring-green-800 ${TONE_BG.champ}`} />
          {current ? "Lider" : "Prvak"}
        </span>
      )}
      {hasEuro && (
        <span className="flex items-center gap-2">
          <span className={`size-3 rounded-sm ring-1 ring-sky-300 dark:ring-sky-800 ${TONE_BG.euro}`} />
          Evropa
        </span>
      )}
      {hasRel && (
        <span className="flex items-center gap-2">
          <span className={`size-3 rounded-sm ring-1 ring-red-300 dark:ring-red-800 ${TONE_BG.rel}`} />
          {current ? "Zona ispadanja" : "Ispali iz lige"}
        </span>
      )}
    </p>
  );
}
