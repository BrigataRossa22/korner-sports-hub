import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Membership = {
  /** Još provjeravamo prijavu i ulogu */
  loading: boolean;
  signedIn: boolean;
  userId: string;
  email: string;
  /** Nadimak koji je korisnik sam izabrao (prazno ako ga nema) */
  nick: string;
  /** Adresa slike profila (prazno ako je nema) */
  avatarUrl: string;
  /** Omiljeni klub ("Moj klub"), prazno ako nije izabran */
  favClub: string;
  /** Urednik (admin): vidi sve bez članstva */
  isAdmin: boolean;
  /** Ima aktivno Korner članstvo */
  isMember: boolean;
  /** Smije vidjeti zaključani sadržaj: član ili admin */
  hasAccess: boolean;
  /** Smije komentarisati: član, admin ili besplatan profil koji smo potvrdili */
  canComment: boolean;
};

const LOADING: Membership = {
  loading: true,
  signedIn: false,
  userId: "",
  email: "",
  nick: "",
  avatarUrl: "",
  favClub: "",
  isAdmin: false,
  isMember: false,
  hasAccess: false,
  canComment: false,
};

const SIGNED_OUT: Membership = { ...LOADING, loading: false };

let state: Membership = LOADING;
const listeners = new Set<() => void>();
let started = false;

function set(next: Membership) {
  state = next;
  listeners.forEach((l) => l());
}

async function load() {
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) {
      set(SIGNED_OUT);
      return;
    }
    // Korisnik čita samo svoje uloge (user_roles ima pravilo "samo svoje")
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const names = (roles ?? []).map((r) => String(r.role));
    const isAdmin = names.includes("editor");
    const isMember = names.includes("member");
    // Nadimak, slika i klub (tabela profiles); ako tabele još nema, samo ih preskačemo
    let nick = "";
    let avatarUrl = "";
    let favClub = "";
    try {
      const { data: prof } = await (
        supabase as unknown as {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          from: (t: string) => any;
        }
      )
        .from("profiles")
        .select("nick, avatar_url, fav_club")
        .eq("user_id", user.id)
        .maybeSingle();
      nick = String(prof?.nick ?? "");
      avatarUrl = String(prof?.avatar_url ?? "");
      favClub = String(prof?.fav_club ?? "");
    } catch {
      nick = "";
      avatarUrl = "";
      favClub = "";
    }
    // Besplatan profil: smije komentarisati tek kad ga potvrdimo (tabela comment_approvals)
    let approved = false;
    if (!isAdmin && !isMember) {
      try {
        const { data: ap } = await (
          supabase as unknown as {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            from: (t: string) => any;
          }
        )
          .from("comment_approvals")
          .select("approved")
          .eq("user_id", user.id)
          .maybeSingle();
        approved = ap?.approved === true;
      } catch {
        approved = false;
      }
    }
    set({
      loading: false,
      signedIn: true,
      userId: user.id,
      email: user.email ?? "",
      nick,
      avatarUrl,
      favClub,
      isAdmin,
      isMember,
      hasAccess: isAdmin || isMember,
      canComment: isAdmin || isMember || approved,
    });
  } catch {
    set(SIGNED_OUT);
  }
}

/** Ponovo učitaj prijavu, uloge, nadimak i sliku (npr. nakon promjene). */
export function refreshMembership() {
  void load();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  void load();
  supabase.auth.onAuthStateChange(() => {
    // odgođeno, da se ne poziva Supabase unutar njegovog vlastitog događaja
    setTimeout(() => void load(), 0);
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Prijava i Korner članstvo trenutnog posjetioca. Isto stanje dijele sve komponente. */
export function useMembership(): Membership {
  useEffect(() => {
    start();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}
