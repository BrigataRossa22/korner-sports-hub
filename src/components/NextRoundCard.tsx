import { useState } from "react";
import { displayClub } from "@/lib/club-match";
import { useClubCrest } from "@/lib/use-club-crest";
import { H2HDialog, dayLabel, timeLabel, useTicker } from "@/components/SiteHeader";

/** Sljedeće kolo kao kartica (u desnoj koloni, iznad tabele): zelena traka, pa utakmice jedna ispod druge. */
export function NextRoundCard() {
  const ticker = useTicker();
  const crestFor = useClubCrest();
  const [selected, setSelected] = useState<string | null>(null);
  if (!ticker) return null;
  const sel = ticker.matches.find((m) => m.id === selected) ?? null;

  const Crest = ({ club }: { club: string }) => {
    const c = crestFor(club);
    return c ? (
      <img src={c} alt="" className="size-6 shrink-0 object-contain" />
    ) : (
      <span className="size-6 shrink-0 rounded-full bg-muted" />
    );
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="h-2 bg-gradient-to-r from-[#1f5c38] via-[#2f7d4f] to-[#5fae7f]" />
      <div className="px-4 pb-1 pt-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#2f7d4f]">Raspored</p>
        <h3 className="font-display text-2xl font-bold uppercase leading-tight">
          {ticker.round}. kolo
        </h3>
      </div>

      <div>
        {ticker.matches.map((m) => {
          const t = timeLabel(m.match_date);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelected(m.id)}
              aria-label={`${displayClub(m.home)} – ${displayClub(m.away)}`}
              className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-1.5 border-t border-border px-2.5 py-3 text-[13px]"
            >
              <span className="flex min-w-0 items-center justify-end gap-1.5 text-right font-semibold leading-tight">
                <span className="min-w-0 break-words">{displayClub(m.home)}</span>
                <Crest club={m.home} />
              </span>
              <span className="flex w-14 shrink-0 flex-col items-center text-center">
                <span className="rounded-md bg-[#eaf3ec] px-1.5 py-0.5 text-[13px] font-bold tabular-nums text-[#2f7d4f] dark:bg-white/10 dark:text-[#7fd0a0]">
                  {t === "—" ? "VS" : t}
                </span>
                <span className="mt-1 text-[10px] text-muted-foreground">{dayLabel(m.match_date)}</span>
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-left font-semibold leading-tight">
                <Crest club={m.away} />
                <span className="min-w-0 break-words">{displayClub(m.away)}</span>
              </span>
            </button>
          );
        })}
      </div>

      {sel && <H2HDialog home={sel.home} away={sel.away} onClose={() => setSelected(null)} />}
    </section>
  );
}
