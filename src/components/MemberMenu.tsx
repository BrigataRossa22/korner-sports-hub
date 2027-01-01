import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bookmark, ChevronDown, Crown, Lock, LogOut, MapPin, PenSquare, User } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { FavCrest } from "@/components/FavCrest";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";
import { StaffBadge, useStaffBadges } from "@/lib/use-staff-badges";
import { useMembership } from "@/lib/use-membership";

/** Izbornik "Korner članstvo" gore desno: prijava, status i odjava. Pored njega dugme za svijetli/tamni način. */
export function MemberMenu() {
  const m = useMembership();
  const badge = useStaffBadges()(m.userId);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [profOpen, setProfOpen] = useState(false);
  const [signup, setSignup] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Zaključane stranice otvaraju prijavu preko ovog događaja
  useEffect(() => {
    const onLogin = () => setOpen(true);
    window.addEventListener("korner:login", onLogin);
    return () => window.removeEventListener("korner:login", onLogin);
  }, []);

  // Klik izvan izbornika ili tipka Esc ga zatvara
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) {
      setError(
        err.message.toLowerCase().includes("invalid")
          ? "Pogrešan email ili lozinka."
          : "Prijava nije uspjela. Pokušaj ponovo.",
      );
      return;
    }
    setPassword("");
    setOpen(false);
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (password.length < 6) {
      setError("Lozinka mora imati najmanje 6 znakova.");
      return;
    }
    setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (err) {
      setError(
        err.message.toLowerCase().includes("already")
          ? "Ovaj email već ima profil. Prijavi se."
          : "Pravljenje profila nije uspjelo. Pokušaj ponovo.",
      );
      return;
    }
    setPassword("");
    if (!data.session) {
      setNotice("Profil je napravljen. Provjeri email (i spam), potvrdi adresu pa se prijavi.");
      setSignup(false);
    }
  }

  async function reset() {
    setError("");
    setNotice("");
    if (!email) {
      setError("Upiši email, pa klikni ponovo.");
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (err) setError("Slanje nije uspjelo. Pokušaj ponovo.");
    else setNotice("Poslali smo link za novu lozinku. Provjeri i spam.");
  }

  async function signOut() {
    await supabase.auth.signOut();
    setOpen(false);
  }

  const active = m.hasAccess;

  return (
    <div className="flex items-center gap-2">
      <ThemeToggle />
      <div ref={box} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Korner članstvo"
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-display text-xs font-semibold uppercase tracking-wide transition-colors ${
            active
              ? "border-primary bg-primary text-primary-foreground"
              : "border-white/25 text-ink-foreground/85 hover:border-white/50 hover:text-primary-foreground"
          }`}
        >
          {active ? <Crown className="size-4" /> : <Lock className="size-4" />}
          <span className="hidden sm:inline">Korner članstvo</span>
        </button>

        {open && (
          <div className="absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xl">
            <p className="font-display text-sm font-bold uppercase tracking-wide">Korner članstvo</p>

            {m.loading ? (
              <p className="mt-3 text-sm text-muted-foreground">Učitavam…</p>
            ) : m.signedIn ? (
              <div className="mt-3 text-sm">
                {/* Ko je prijavljen */}
                <div className="flex items-center gap-3">
                  <Avatar
                    url={m.avatarUrl}
                    name={m.nick || m.email.split("@")[0] || "?"}
                    className="size-11 text-base"
                  />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-display text-base font-bold">
                      <span className="truncate">{m.nick || m.email.split("@")[0]}</span>
                      {m.favClub && <FavCrest club={m.favClub} className="size-5" />}
                      <StaffBadge label={badge} />
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                  </div>
                </div>

                {m.isAdmin ? (
                  <p className="mt-3 rounded-md bg-primary/10 px-3 py-2 font-medium text-primary">
                    {badge || "Admin"} · vidiš sve
                  </p>
                ) : m.isMember ? (
                  <p className="mt-3 rounded-md bg-primary/10 px-3 py-2 font-medium text-primary">
                    Korner član · sve je otključano
                  </p>
                ) : m.canComment ? (
                  <div className="mt-3 rounded-md bg-muted px-3 py-2 text-muted-foreground">
                    Besplatan profil: možeš komentarisati. Za sav sadržaj{" "}
                    <Link
                      to="/clanstvo"
                      onClick={() => setOpen(false)}
                      className="font-semibold text-foreground underline"
                    >
                      postani član
                    </Link>
                    .
                  </div>
                ) : (
                  <div className="mt-3 rounded-md bg-muted px-3 py-2 text-muted-foreground">
                    Tvoj besplatan profil čeka potvrdu za komentare. Za sav sadržaj{" "}
                    <Link
                      to="/clanstvo"
                      onClick={() => setOpen(false)}
                      className="font-semibold text-foreground underline"
                    >
                      postani član
                    </Link>
                    .
                  </div>
                )}

                <div className="mt-3 border-t border-border pt-2">
                  {!m.hasAccess && (
                    <Link
                      to="/moj-profil"
                      search={{ dio: "profil" }}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-2 py-2.5 font-semibold hover:bg-muted"
                    >
                      <User className="size-4 text-primary" />
                      Moj profil
                    </Link>
                  )}
                  {m.hasAccess && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setProfOpen((v) => !v)}
                        aria-expanded={profOpen}
                        className="flex w-full items-center gap-2.5 rounded-md px-2 py-2.5 font-semibold hover:bg-muted"
                      >
                        <User className="size-4 text-primary" />
                        Moj profil
                        <ChevronDown
                          className={`ml-auto size-4 text-muted-foreground transition-transform ${
                            profOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {profOpen && (
                        <div className="ml-4 border-l-2 border-primary/30 pl-2">
                          <Link
                            to="/moj-profil"
                            search={{ dio: "profil" }}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-muted"
                          >
                            <User className="size-4 text-muted-foreground" />
                            Profil i nadimak
                          </Link>
                          <Link
                            to="/moj-profil"
                            search={{ dio: "groundhopping" }}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-muted"
                          >
                            <MapPin className="size-4 text-muted-foreground" />
                            Groundhopping
                          </Link>
                          <Link
                            to="/moj-profil"
                            search={{ dio: "kasnije" }}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-muted"
                          >
                            <Bookmark className="size-4 text-muted-foreground" />
                            Za kasnije
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                  {m.isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-2 py-2.5 font-semibold hover:bg-muted"
                    >
                      <PenSquare className="size-4 text-primary" />
                      Prijava za urednike
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex w-full items-center gap-2.5 rounded-md px-2 py-2.5 font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <LogOut className="size-4" />
                    Odjava
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={signup ? signUp : signIn} className="mt-3 space-y-3">
                <p className="text-xs text-muted-foreground">
                  {signup
                    ? "Registracija je besplatna. Kad potvrdimo tvoj profil, možeš komentarisati vijesti."
                    : "Prijavi se svojim profilom."}
                </p>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  autoComplete={signup ? "new-password" : "current-password"}
                  placeholder="Lozinka"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
                {error && <p className="text-xs font-medium text-destructive">{error}</p>}
                {notice && <p className="text-xs font-medium text-primary">{notice}</p>}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
                >
                  {signup
                    ? busy
                      ? "Registrujem…"
                      : "Registruj se"
                    : busy
                      ? "Prijavljujem…"
                      : "Prijavi se"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSignup((v) => !v);
                    setError("");
                    setNotice("");
                  }}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm font-semibold hover:bg-muted"
                >
                  {signup ? "Prijava" : "Registracija"}
                </button>
                <Link
                  to="/clanstvo"
                  onClick={() => setOpen(false)}
                  className="block w-full rounded-md bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Postani član
                </Link>
                <button
                  type="button"
                  onClick={reset}
                  className="block text-xs text-muted-foreground underline"
                >
                  Zaboravljena lozinka
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
