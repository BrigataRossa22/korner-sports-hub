import { createFileRoute } from "@tanstack/react-router";
import { CupMatches } from "@/components/CupMatches";

export const Route = createFileRoute("/kup-arhiva")({
  head: () => ({
    meta: [
      { title: "Kup BiH, arhiva sezona — Korner BiH" },
      { name: "description", content: "Sve sezone Kupa BiH: rezultati po kolima, strijelci i finalisti." },
      { property: "og:title", content: "Kup BiH, arhiva sezona — Korner BiH" },
      { property: "og:description", content: "Sve sezone Kupa BiH: rezultati po kolima, strijelci i finalisti." },
    ],
  }),
  component: () => (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="rule-top mb-2 pt-3">
        <p className="kicker">Kup BiH</p>
        <h1 className="mt-2 font-display text-3xl uppercase sm:text-4xl">Arhiva sezona</h1>
      </div>
      <CupMatches scope="archive" />
    </div>
  ),
});
