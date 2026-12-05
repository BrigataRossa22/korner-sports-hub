import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { EURO_LOGO, EuroTables } from "@/components/EuroTables";
import { EuroTotals } from "@/components/EuroTotals";
import { LoadError } from "@/components/RouteFallbacks";

export const Route = createFileRoute("/u-evropi")({
  head: () => ({
    meta: [
      { title: "Evropska takmičenja — Korner BiH" },
      { name: "description", content: "Bosanskohercegovački klubovi u evropskim takmičenjima." },
      { property: "og:title", content: "Evropska takmičenja — Korner BiH" },
      { property: "og:description", content: "Naši klubovi u evropskim takmičenjima." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: LoadError,
  component: UEvropi,
});

type View = "LP" | "LE" | "KL" | "KPK" | "UK";

const OPTIONS: { key: View; label: string; logo?: string }[] = [
  { key: "LP", label: "Liga prvaka", logo: EURO_LOGO.LP },
  { key: "LE", label: "Evropska liga", logo: EURO_LOGO.LE },
  { key: "KL", label: "Konferencijska liga", logo: EURO_LOGO.KL },
  { key: "KPK", label: "Kup pobjednika kupova", logo: EURO_LOGO.KPK },
  { key: "UK", label: "Ukupno" },
];

function UEvropi() {
  const [view, setView] = useState<View>("UK");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-5 pt-3">
        <p className="kicker">Statistika</p>
        <h1 className="mt-2 font-display text-3xl uppercase sm:text-4xl">Evropska takmičenja</h1>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-auto">
        {OPTIONS.map((o) => {
          const active = view === o.key;
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => setView(o.key)}
              aria-pressed={active}
              className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-bold uppercase tracking-wide shadow-sm transition sm:px-4 sm:text-sm ${
                active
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

      {view === "LP" && <EuroTables keys={["LP"]} />}
      {view === "LE" && <EuroTables keys={["LE"]} />}
      {view === "KL" && <EuroTables keys={["KL"]} />}
      {view === "KPK" && <EuroTables keys={["KPK"]} />}
      {view === "UK" && <EuroTotals />}
    </div>
  );
}
