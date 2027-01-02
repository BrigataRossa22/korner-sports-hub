import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  deleteTransfer,
  getTransfers,
  saveTransfer,
  type TransferInput,
} from "@/lib/transfers.functions";

export const Route = createFileRoute("/_authenticated/admin/transferi")({
  head: () => ({
    meta: [{ title: "Transferi — Panel Korner BiH" }, { name: "robots", content: "noindex" }],
  }),
  component: TransferiAdmin,
});

const today = () => new Date().toISOString().slice(0, 10);

const emptyTransfer = (): TransferInput => ({
  player: "",
  fromClub: "",
  toClub: "",
  fee: "",
  status: "potvrdjeno",
  date: today(),
});

function TransferRow({ transfer, onSaved }: { transfer: TransferInput; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveTransfer);
  const remove = useServerFn(deleteTransfer);
  const [form, setForm] = useState(transfer);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof TransferInput>(key: K, value: TransferInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(next?: TransferInput) {
    const payload = next ?? form;
    setBusy(true);
    try {
      await save({ data: payload });
      toast.success("Transfer sačuvan.");
      await queryClient.invalidateQueries({ queryKey: ["transfers"] });
      if (!payload.id) setForm(emptyTransfer());
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Čuvanje nije uspjelo.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!form.id) return;
    if (!window.confirm("Obrisati transfer?")) return;
    setBusy(true);
    try {
      await remove({ data: { id: form.id } });
      toast.success("Transfer obrisan.");
      await queryClient.invalidateQueries({ queryKey: ["transfers"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Brisanje nije uspjelo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_0.9fr]">
        <Input value={form.player} onChange={(e) => set("player", e.target.value)} placeholder="Ime i prezime igrača" />
        <Input value={form.fromClub} onChange={(e) => set("fromClub", e.target.value)} placeholder="Iz kluba" />
        <Input value={form.toClub} onChange={(e) => set("toClub", e.target.value)} placeholder="U klub" />
        <Input value={form.fee} onChange={(e) => set("fee", e.target.value)} placeholder="Odšteta, npr. 1,5 mil. €" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={form.status}
          onChange={(e) => set("status", e.target.value === "potvrdjeno" ? "potvrdjeno" : "glasina")}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          aria-label="Status"
        >
          <option value="potvrdjeno">Potvrđeno</option>
          <option value="glasina">Glasina</option>
        </select>
        <Input
          type="date"
          className="w-40"
          value={form.date}
          onChange={(e) => set("date", e.target.value)}
          aria-label="Datum"
        />
        <div className="ml-auto flex items-center gap-2">
          {form.id && form.status === "glasina" && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                const next = { ...form, status: "potvrdjeno" as const };
                setForm(next);
                void handleSave(next);
              }}
            >
              <Check className="size-4" /> Potvrdi
            </Button>
          )}
          <Button size="sm" onClick={() => void handleSave()} disabled={busy}>
            {form.id ? "Sačuvaj" : "Dodaj"}
          </Button>
          {form.id && (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={handleDelete}
              disabled={busy}
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function TransferiAdmin() {
  const list = useQuery({ queryKey: ["transfers"], queryFn: () => getTransfers() });
  const [showNew, setShowNew] = useState(true);
  const rows = list.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold">Transferi</h1>
        <Button variant="outline" onClick={() => setShowNew((v) => !v)}>
          <Plus className="size-4" /> Novi transfer
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Izaberi „Potvrđeno“ kad klub objavi transfer, a „Glasina“ za nepotvrđene informacije. Kad se glasina
        potvrdi, klikni „Potvrdi“. U odštetu možeš upisati i riječi: Besplatno, Posudba, Nepoznato.
      </p>

      {showNew && (
        <div className="rounded-lg border border-primary/40 bg-card">
          <p className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-primary">
            Novi transfer
          </p>
          <TransferRow key={`new-${rows.length}`} transfer={emptyTransfer()} onSaved={() => undefined} />
        </div>
      )}

      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((t) => (
          <TransferRow
            key={`${t.id}-${t.status}`}
            transfer={{
              id: t.id,
              player: t.player,
              fromClub: t.fromClub,
              toClub: t.toClub,
              fee: t.fee,
              status: t.status,
              date: t.date,
            }}
            onSaved={() => undefined}
          />
        ))}
        {!list.isLoading && rows.length === 0 && (
          <p className="p-6 text-center text-sm text-muted-foreground">Još nema unesenih transfera.</p>
        )}
      </div>
    </div>
  );
}
