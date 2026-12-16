import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { importLeagueData, type ImportPreview } from "@/lib/import.functions";

export const Route = createFileRoute("/_authenticated/admin/uvoz")({
  head: () => ({
    meta: [
      { title: "Uvoz — Panel Korner BiH" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UvozPage,
});

const MATCH_EXAMPLE = `# kolo | datum | domaćin | gost | rezultat | posjeta
18 | 2026-11-08 17:00 | Sarajevo | Borac Banja Luka | 2:1 | 3500
18 | 2026-11-08 19:00 | Zrinjski Mostar | Velež Mostar | | `;

const GOAL_EXAMPLE = `# kolo | domaćin | gost | ekipa | strijelac | minuta | asistent | vrsta (g, p, o)
18 | Sarajevo | Borac Banja Luka | Sarajevo | Ime Prezime | 37 | Drugi Igrač | g
18 | Sarajevo | Borac Banja Luka | Borac Banja Luka | Neko Treći | 90+2 | | p`;

function UvozPage() {
  const run = useServerFn(importLeagueData);
  const queryClient = useQueryClient();
  const [matches, setMatches] = useState("");
  const [goals, setGoals] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(save: boolean) {
    setBusy(true);
    try {
      const res = await run({ data: { matches, goals, save } });
      setPreview(res);
      if (res.saved) {
        toast.success("Podaci su snimljeni.");
        await queryClient.invalidateQueries();
      } else if (res.errors.length > 0) {
        toast.error(`Ima ${res.errors.length} grešaka. Ispravi ih pa pokušaj ponovo.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Uvoz nije uspio.");
    } finally {
      setBusy(false);
    }
  }

  const empty = matches.trim() === "" && goals.trim() === "";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold uppercase">Uvoz utakmica i strijelaca</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Zalijepi redove, klikni „Pregled" da vidiš šta će se desiti, pa „Snimi". Ništa se ne snima dok
        ima grešaka. Nazivi „FK Sarajevo" i „FK Borac" se sami prevode u „Sarajevo" i „Borac Banja
        Luka". Postojeća utakmica (isto kolo, domaćin i gost) se ažurira, a već upisani golovi se
        preskaču.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-1 font-display text-sm font-bold uppercase tracking-wide">Utakmice</h2>
          <Textarea
            value={matches}
            onChange={(e) => setMatches(e.target.value)}
            placeholder={MATCH_EXAMPLE}
            rows={10}
            className="font-mono text-xs"
          />
        </div>
        <div>
          <h2 className="mb-1 font-display text-sm font-bold uppercase tracking-wide">Golovi</h2>
          <Textarea
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            placeholder={GOAL_EXAMPLE}
            rows={10}
            className="font-mono text-xs"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={busy || empty} onClick={() => go(false)}>
          Pregled
        </Button>
        <Button
          type="button"
          disabled={busy || empty || !preview || preview.errors.length > 0 || preview.saved}
          onClick={() => go(true)}
        >
          Snimi
        </Button>
      </div>

      {preview && (
        <div className="mt-6 space-y-4 text-sm">
          {preview.errors.length > 0 && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
              <p className="font-semibold text-destructive">Greške ({preview.errors.length})</p>
              <ul className="mt-1 list-disc pl-5">
                {preview.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {preview.matches.length > 0 && (
            <div>
              <p className="font-semibold">
                Utakmice: {preview.matches.length} ({preview.matches.filter((m) => !m.exists).length} novih,{" "}
                {preview.matches.filter((m) => m.exists).length} se ažurira)
              </p>
              <ul className="mt-1 space-y-0.5">
                {preview.matches.map((m, i) => (
                  <li key={i} className="tabular-nums">
                    {m.round}. kolo · {m.date} · {m.home}{" "}
                    {m.scoreHome === null ? "–" : `${m.scoreHome}:${m.scoreAway}`} {m.away}
                    {m.attendance > 0 ? ` · ${m.attendance}` : ""}{" "}
                    <span className="text-muted-foreground">{m.exists ? "(ažurira se)" : "(nova)"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {preview.goals.length > 0 && (
            <div>
              <p className="font-semibold">
                Golovi: {preview.goals.length} ({preview.goals.filter((g) => g.duplicate).length} već postoji)
              </p>
              <ul className="mt-1 space-y-0.5">
                {preview.goals.map((g, i) => (
                  <li key={i} className={g.duplicate ? "text-muted-foreground line-through" : ""}>
                    {g.round}. kolo · {g.home}–{g.away} · {g.player} {g.minute}
                    {g.extra ? `+${g.extra}` : ""}'{g.assist ? ` (asist. ${g.assist})` : ""}
                    {g.kind === "penalty" ? " · penal" : g.kind === "own" ? " · autogol" : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {preview.saved && <p className="font-semibold text-primary">Snimljeno.</p>}
        </div>
      )}
    </div>
  );
}
