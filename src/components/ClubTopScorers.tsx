import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TableSkeleton } from "@/components/TableSkeleton";
import { getClubTopScorers, type ScorerComp } from "@/lib/clubscorers.functions";
import { Gate } from "@/components/MemberBlur";

const COMPS: { id: ScorerComp; label: string; note: string; empty: string }[] = [
  {
    id: "liga",
    label: "Liga",
    note: "Samo ligaški golovi za ovaj klub, bez autogolova.",
    empty: "Još nema podataka o strijelcima u ligi.",
  },
  {
    id: "kup",
    label: "Kup",
    note: "Samo golovi u Kupu BiH za ovaj klub, bez autogolova.",
    empty: "Još nema podataka o strijelcima u Kupu.",
  },
];

// Mjesto u tabeli: isti broj golova = isto mjesto
function withRank<T extends { goals: number }>(rows: T[]) {
  let rank = 0;
  let prev = -1;
  return rows.map((r, i) => {
    if (r.goals !== prev) {
      rank = i + 1;
      prev = r.goals;
    }
    return { ...r, rank };
  });
}

// Tri prva mjesta dobijaju istaknutu značku, ostali običan broj
const BADGE: Record<number, string> = {
  1: "bg-primary text-primary-foreground",
  2: "bg-foreground/85 text-background",
  3: "bg-foreground/60 text-background",
};

/** Najbolji strijelci kluba u ligi i Kupu BiH. */
export function ClubTopScorers({ name }: { name: string }) {
  const [comp, setComp] = useState<ScorerComp>("liga");
  const cfg = COMPS.find((c) => c.id === comp) ?? COMPS[0];

  const { data, isLoading } = useQuery({
    queryKey: ["club-top-scorers", name, comp],
    queryFn: () => getClubTopScorers({ data: { name, comp } }),
    staleTime: 60 * 60 * 1000,
  });

  const ranked = withRank<{ name: string; goals: number }>(data?.scorers ?? []).slice(0, 10);
  const max = Math.max(1, ...ranked.map((r) => r.goals));

  return (
    <section className="mt-10 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-3 pt-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Top 10</p>
          <h2 className="font-display text-2xl font-bold uppercase leading-tight">
            Najbolji strijelci
          </h2>
        </div>
        <div className="flex rounded-full bg-muted p-1">
          {COMPS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setComp(c.id)}
              className={`rounded-full px-5 py-1.5 font-display text-xs font-semibold uppercase tracking-wide transition-colors ${
                comp === c.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} cols={3} />
      ) : ranked.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">{cfg.empty}</p>
      ) : (
        <ol className="px-3 pb-2">
          {ranked.map((r, i) => (
            <li
              key={`${r.name}-${i}`}
              className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/60"
            >
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums ${
                  BADGE[r.rank] ?? "bg-muted text-muted-foreground"
                }`}
              >
                {r.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold leading-tight">
                  <Gate fake="Ime Prezime">{r.name}</Gate>
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.max(6, Math.round((r.goals / max) * 100))}%` }}
                  />
                </div>
              </div>
              <span className="shrink-0 rounded-lg bg-primary/10 px-2.5 py-1 font-display text-lg font-bold tabular-nums text-primary">
                <Gate fake="99">{r.goals}</Gate>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">{cfg.note}</p>
    </section>
  );
}
