import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/komentatori")({
  head: () => ({
    meta: [
      { title: "Komentari — Panel Korner BiH" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: KomentatoriPage,
});

type Row = {
  user_id: string;
  email: string | null;
  approved: boolean;
  created_at: string;
  approved_at: string | null;
  nick: string;
};

// Tabele comment_approvals i profiles nisu u generisanim tipovima
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (t: string) => (supabase as unknown as { from: (t: string) => any }).from(t);

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "";

function KomentatoriPage() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["comment-approvals"],
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await db("comment_approvals")
        .select("user_id, email, approved, created_at, approved_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      const rows = (data ?? []) as Omit<Row, "nick">[];
      const nicks = new Map<string, string>();
      try {
        const { data: profs } = await db("profiles")
          .select("user_id, nick")
          .in(
            "user_id",
            rows.map((r) => r.user_id),
          );
        for (const p of (profs ?? []) as { user_id: string; nick: string | null }[]) {
          nicks.set(p.user_id, p.nick ?? "");
        }
      } catch {
        /* nadimci su dodatak */
      }
      return rows.map((r) => ({ ...r, nick: nicks.get(r.user_id) ?? "" }));
    },
  });

  async function setApproved(r: Row, approved: boolean) {
    const { error } = await db("comment_approvals")
      .update({ approved, approved_at: approved ? new Date().toISOString() : null })
      .eq("user_id", r.user_id);
    if (error) {
      toast.error("Promjena nije uspjela.");
      return;
    }
    toast.success(approved ? "Profil potvrđen, može komentarisati." : "Komentarisanje isključeno.");
    await qc.invalidateQueries({ queryKey: ["comment-approvals"] });
  }

  async function remove(r: Row) {
    if (!window.confirm(`Ukloniti ${r.email ?? "ovaj profil"} sa spiska?`)) return;
    const { error } = await db("comment_approvals").delete().eq("user_id", r.user_id);
    if (error) {
      toast.error("Brisanje nije uspjelo.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["comment-approvals"] });
  }

  if (q.isLoading) return <p className="text-sm text-muted-foreground">Učitavam...</p>;
  if (q.isError)
    return (
      <p className="rounded-md border border-border bg-card p-4 text-sm text-muted-foreground">
        Spisak se nije učitao. Provjeri da je pokrenut SQL za komentare u Supabaseu.
      </p>
    );

  const rows = q.data ?? [];
  const pending = rows.filter((r) => !r.approved);
  const approved = rows.filter((r) => r.approved);

  const Item = ({ r }: { r: Row }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate font-semibold">{r.nick || "(još bez nadimka)"}</p>
        <p className="truncate text-sm text-muted-foreground">{r.email ?? "—"}</p>
        <p className="text-xs text-muted-foreground">
          Registrovan {fmt(r.created_at)}
          {r.approved && r.approved_at ? ` · potvrđen ${fmt(r.approved_at)}` : ""}
        </p>
      </div>
      <div className="flex gap-2">
        {r.approved ? (
          <Button size="sm" variant="outline" onClick={() => void setApproved(r, false)}>
            <X className="size-4" /> Isključi
          </Button>
        ) : (
          <Button size="sm" onClick={() => void setApproved(r, true)}>
            <Check className="size-4" /> Potvrdi
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => void remove(r)} aria-label="Ukloni">
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Komentari: potvrda profila</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Besplatni profili mogu komentarisati tek kad ih potvrdiš. Članovi i urednici ne trebaju
          potvrdu.
        </p>
      </div>

      <section>
        <h2 className="border-b border-border pb-2 font-display text-lg font-bold uppercase">
          Čekaju potvrdu ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Nema profila koji čekaju.</p>
        ) : (
          <ul className="divide-y divide-border">
            {pending.map((r) => (
              <Item key={r.user_id} r={r} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="border-b border-border pb-2 font-display text-lg font-bold uppercase">
          Potvrđeni ({approved.length})
        </h2>
        {approved.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Još nema potvrđenih profila.</p>
        ) : (
          <ul className="divide-y divide-border">
            {approved.map((r) => (
              <Item key={r.user_id} r={r} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
