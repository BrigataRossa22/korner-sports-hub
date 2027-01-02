import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TransferStatus = "potvrdjeno" | "glasina";

export type TransferDTO = {
  id: string;
  player: string;
  fromClub: string;
  toClub: string;
  fee: string;
  status: TransferStatus;
  date: string; // YYYY-MM-DD
};

export type TransferInput = {
  id?: string | null;
  player: string;
  fromClub: string;
  toClub: string;
  fee: string;
  status: TransferStatus;
  date: string;
};

type DbRow = {
  id: string;
  player: string;
  from_club: string;
  to_club: string;
  fee: string;
  status: string;
  transfer_date: string;
};

/** Svi transferi (javno), najnoviji prvi. */
export const getTransfers = createServerFn({ method: "GET" }).handler(async (): Promise<TransferDTO[]> => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return [];
  const res = await fetch(
    `${url}/rest/v1/transfers?select=id,player,from_club,to_club,fee,status,transfer_date&order=transfer_date.desc,created_at.desc&limit=1000`,
    { headers: { apikey: key } },
  );
  if (!res.ok) return [];
  const rows = (await res.json()) as DbRow[];
  return rows.map((r) => ({
    id: r.id,
    player: r.player,
    fromClub: r.from_club,
    toClub: r.to_club,
    fee: r.fee,
    status: r.status === "potvrdjeno" ? "potvrdjeno" : "glasina",
    date: r.transfer_date,
  }));
});

async function requireEditor(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "editor" });
  if (error) throw new Error("Ne mogu da provjerim pristup.");
  if (!data) throw new Error("Nemaš pristup uređivanju sajta.");
}

export const saveTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: TransferInput) => {
    if (!input.player?.trim()) throw new Error("Unesi ime i prezime igrača.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as SupabaseClient;
    await requireEditor(db, context.userId);
    const payload = {
      player: data.player.trim(),
      from_club: (data.fromClub ?? "").trim(),
      to_club: (data.toClub ?? "").trim(),
      fee: (data.fee ?? "").trim(),
      status: data.status === "potvrdjeno" ? "potvrdjeno" : "glasina",
      transfer_date: /^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : new Date().toISOString().slice(0, 10),
    };
    if (data.id) {
      const { data: updated, error } = await db.from("transfers").update(payload).eq("id", data.id).select("id");
      if (error) throw new Error(error.message);
      if (!updated?.length) throw new Error("Transfer nije pronađen.");
      return { id: data.id };
    }
    const { data: created, error } = await db.from("transfers").insert(payload).select("id");
    if (error) throw new Error(error.message);
    return { id: String(created?.[0]?.id ?? "") };
  });

export const deleteTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as SupabaseClient;
    await requireEditor(db, context.userId);
    const { error } = await db.from("transfers").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
