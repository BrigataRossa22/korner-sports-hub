import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { FavCrest } from "@/components/FavCrest";
import { TableSkeleton } from "@/components/TableSkeleton";
import { getTransfers, type TransferDTO, type TransferStatus } from "@/lib/transfers.functions";

export const Route = createFileRoute("/transferi")({
  head: () => ({
    meta: [
      { title: "Transferi — Korner BiH" },
      {
        name: "description",
        content: "Transferi bh. klubova: potvrđeni dolasci i odlasci igrača te glasine, sa iznosima odštete.",
      },
      { property: "og:title", content: "Transferi — Korner BiH" },
      {
        property: "og:description",
        content: "Potvrđeni transferi i glasine iz bh. fudbala: igrač, klub iz kojeg i u koji ide, odšteta.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TransferiPage,
});

const TABS: { id: TransferStatus; label: string; note: string; empty: string }[] = [
  {
    id: "potvrdjeno",
    label: "Potvrđeno",
    note: "Transferi koje su klubovi službeno potvrdili.",
    empty: "Još nema potvrđenih transfera.",
  },
  {
    id: "glasina",
    label: "Glasine",
    note: "Nepotvrđeno: informacije iz medija i izvora, mogu biti netačne.",
    empty: "Trenutno nema glasina.",
  },
];

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}.${m}.${y}.` : iso;
};

function Row({ t }: { t: TransferDTO }) {
  const rumour = t.status === "glasina";
  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-bold leading-tight">{t.player}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            {t.fromClub && <FavCrest club={t.fromClub} className="size-5" />}
            <span className="text-foreground">{t.fromClub || "Nepoznato"}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-primary" />
          <span className="inline-flex items-center gap-1.5">
            {t.toClub && <FavCrest club={t.toClub} className="size-5" />}
            <span className="text-foreground">{t.toClub || "Nepoznato"}</span>
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span
          className={`rounded-lg px-2.5 py-1 font-display text-sm font-bold uppercase tracking-wide ${
            rumour ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-primary/10 text-primary"
          }`}
        >
          {t.fee || "Nepoznato"}
        </span>
      </div>
    </li>
  );
}

function TransferiPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["transfers"],
    queryFn: () => getTransfers(),
    staleTime: 60 * 1000,
  });
  const [tab, setTab] = useState<TransferStatus>("potvrdjeno");
  const [q, setQ] = useState("");

  const counts = useMemo(() => {
    const c = { potvrdjeno: 0, glasina: 0 };
    for (const t of data ?? []) {
      if (t.status === "potvrdjeno") c.potvrdjeno += 1;
      else c.glasina += 1;
    }
    return c;
  }, [data]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? []).filter(
      (t) =>
        t.status === tab &&
        (!needle ||
          `${t.player} ${t.fromClub} ${t.toClub}`.toLowerCase().includes(needle)),
    );
  }, [data, tab, q]);

  // Transferi grupisani po datumu (najnoviji datum prvi, redoslijed unutar dana ostaje kako je upisan)
  const groups = useMemo(() => {
    const out: { date: string; items: TransferDTO[] }[] = [];
    for (const t of rows) {
      const last = out[out.length - 1];
      if (last && last.date === t.date) last.items.push(t);
      else out.push({ date: t.date, items: [t] });
    }
    return out;
  }, [rows]);

  const cfg = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">WWin liga</p>
      <h1 className="font-display text-4xl font-bold uppercase leading-tight">Transferi</h1>
      <p className="mt-2 text-muted-foreground">
        Ko dolazi, ko odlazi i za koliko. Potvrđeni transferi i glasine na jednom mjestu.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-full bg-muted p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-5 py-1.5 font-display text-sm font-semibold uppercase tracking-wide transition-colors ${
                tab === t.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label} <span className="opacity-70">({counts[t.id]})</span>
            </button>
          ))}
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Traži igrača ili klub"
          className="h-10 w-full rounded-full border border-border bg-card px-4 text-sm sm:w-64"
        />
      </div>

      <p className="mt-3 text-sm text-muted-foreground">{cfg.note}</p>

      <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {isLoading ? (
          <TableSkeleton rows={6} cols={3} />
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            {q.trim() ? "Nema rezultata za ovu pretragu." : cfg.empty}
          </p>
        ) : (
          <div>
            {groups.map((g) => (
              <section key={g.date}>
                <div className="flex items-center gap-3 border-y border-border bg-muted/50 px-4 py-2 first:border-t-0">
                  <span className="font-display text-sm font-bold uppercase tracking-wide text-primary">
                    {fmtDate(g.date)}
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>
                <ul className="divide-y divide-border">
                  {g.items.map((t) => (
                    <Row key={t.id} t={t} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
