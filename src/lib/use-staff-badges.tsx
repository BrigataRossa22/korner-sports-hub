import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Tabela staff_badges nije u generisanim tipovima, pa je čitamo bez njih
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const badgesTable = () => (supabase as unknown as { from: (t: string) => any }).from("staff_badges");

/** Oznake uz ime (Vlasnik, Admin): user_id -> oznaka. Čitati smije svako. */
export function useStaffBadges(): (userId: string | null | undefined) => string {
  const q = useQuery({
    queryKey: ["staff-badges"],
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await badgesTable().select("user_id, label").limit(200);
      if (error) return {};
      const out: Record<string, string> = {};
      for (const r of (data ?? []) as { user_id: string; label: string }[]) out[r.user_id] = r.label;
      return out;
    },
    staleTime: 10 * 60 * 1000,
  });
  const map = q.data ?? {};
  return (userId) => (userId ? (map[userId] ?? "") : "");
}

/** Mala oznaka pored imena. */
export function StaffBadge({ label }: { label: string }) {
  if (!label) return null;
  const owner = label.toLowerCase() === "vlasnik";
  return (
    <span
      className={`ml-1.5 inline-block rounded-full px-2 py-0.5 align-middle font-display text-[10px] font-bold uppercase leading-none tracking-wide ${
        owner ? "bg-primary text-primary-foreground" : "border border-primary text-primary"
      }`}
    >
      {label}
    </span>
  );
}
