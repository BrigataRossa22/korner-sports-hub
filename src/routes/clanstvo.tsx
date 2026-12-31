import { FACEBOOK_URL } from "@/lib/social";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Copy, CreditCard, ExternalLink, KeyRound, Mail, Send, Sparkles } from "lucide-react";
import { LoadError } from "@/components/RouteFallbacks";
import { openMemberLogin } from "@/components/MemberLock";

// ---------------------------------------------------------------------------
// OVDJE UPIŠI PODATKE ZA UPLATU (ostavi "" ako nešto još nemaš, taj red se neće prikazati)
// ---------------------------------------------------------------------------
const PRICE = "20 KM"; // npr. "20 KM godišnje"
const RECIPIENT = ""; // npr. "Ime i prezime ili naziv udruženja"
const BANK = ""; // npr. "Raiffeisen Bank"
const ACCOUNT = ""; // broj računa ili IBAN
const NOTE = ""; // npr. "Korner članstvo + tvoj email"
// Link do proizvoda na Patreonu (ostavi "" ako ne želiš dugme)
const PATREON_URL = "https://www.patreon.com/KornerBiH2/posts/korner-clanstvo-179165527";
// ---------------------------------------------------------------------------

const INSTAGRAM = "https://www.instagram.com/korner_bih/";
const EMAIL = "kornerbih20@gmail.com";

export const Route = createFileRoute("/clanstvo")({
  head: () => ({
    meta: [
      { title: "Korner članstvo — Korner BiH" },
      {
        name: "description",
        content: "Postani Korner član: šta dobijaš, kako se plaća članstvo i kako se prijaviti.",
      },
      { property: "og:title", content: "Korner članstvo — Korner BiH" },
      { property: "og:description", content: "Postani Korner član i otključaj sve." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: LoadError,
  component: Clanstvo,
});

const BENEFITS = [
  "Sav zaključani sadržaj: gledanost, strijelci i statistike u arhivi",
  "Međusobni omjeri klubova (H2H)",
  "Vlastiti profil: nadimak, slika i omiljeni klub",
  "Groundhopping: dnevnik utakmica koje si gledao uživo, statistika i mapa stadiona",
  "Za kasnije: sačuvaj vijesti koje želiš pročitati",
  "Podrška portalu koji čuva historiju našeg fudbala",
];

const STEPS = [
  {
    icon: CreditCard,
    title: "Plati preko Patreona",
    text: "Plati jednokratno karticom preko Patreona. Plaćaš samo jednom, članstvo ne ističe.",
  },
  {
    icon: Send,
    title: "Pošalji nam email",
    text: "Pošalji nam email s kojim želiš da se prijavljuješ, na Instagram (korner_bih) ili na naš email.",
  },
  {
    icon: KeyRound,
    title: "Dobij profil",
    text: "Napravimo ti profil i pošaljemo podatke za prijavu. Nakon toga je sve otključano.",
  },
];

function CopyRow({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  const [done, setDone] = useState(false);
  if (!value) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 first:border-t-0">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 break-all font-semibold">{value}</p>
      </div>
      {copy && (
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(value).then(() => {
              setDone(true);
              setTimeout(() => setDone(false), 2000);
            });
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
        >
          {done ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
          {done ? "Kopirano" : "Kopiraj"}
        </button>
      )}
    </div>
  );
}

function Clanstvo() {
  const hasBank = Boolean(RECIPIENT || BANK || ACCOUNT || NOTE);
  const hasPayment = Boolean(PRICE || hasBank);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <div className="rule-top pt-3">
        <p className="kicker">Korner BiH</p>
        <h1 className="mt-2 font-display text-4xl uppercase sm:text-5xl">Korner članstvo</h1>
        <p className="mt-3 max-w-2xl text-lg text-foreground/85">
          Postani dio zajednice koja čuva i prati bosanskohercegovački fudbal, i otključaj sve što
          smo skupili u arhivi.
        </p>
      </div>

      {/* Šta dobijaš */}
      <section className="mt-10">
        <h2 className="flex items-center gap-2 border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
          <Sparkles className="size-5 text-primary" /> Šta dobijaš
        </h2>
        <ul className="mt-5 space-y-3">
          {BENEFITS.map((b) => (
            <li key={b} className="flex items-start gap-3">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-3" strokeWidth={3} />
              </span>
              <span className="leading-relaxed">{b}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Kako do članstva */}
      <section className="mt-12">
        <h2 className="border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
          Kako do članstva
        </h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <s.icon className="size-5" />
                </span>
                <span className="font-display text-sm font-bold uppercase tracking-[0.15em] text-primary">
                  Korak {i + 1}
                </span>
              </div>
              <h3 className="mt-3 text-base font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-foreground/80">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Podaci za uplatu */}
      <section className="mt-12">
        <h2 className="border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
          Plaćanje
        </h2>
        {PATREON_URL && (
          <div className="mt-5 flex flex-col gap-4 rounded-xl border border-primary/30 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">Plati karticom preko Patreona</p>
              <p className="mt-1 text-sm text-foreground/80">
                Jednokratno plaćanje, {PRICE || "20 KM"}. Poslije kupovine javi nam email s kojim se
                želiš prijavljivati.
              </p>
            </div>
            <a
              href={PATREON_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Plati preko Patreona <ExternalLink className="size-4" />
            </a>
          </div>
        )}
        {hasBank ? (
          <div className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
            <CopyRow label="Cijena članstva" value={PRICE} />
            <CopyRow label="Primalac" value={RECIPIENT} copy />
            <CopyRow label="Banka" value={BANK} />
            <CopyRow label="Broj računa" value={ACCOUNT} copy />
            <CopyRow label="Svrha uplate" value={NOTE} copy />
          </div>
        ) : (
          !PATREON_URL &&
          !hasPayment && (
            <p className="mt-5 rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              Podaci za uplatu uskoro. Do tada nam se javi na Instagramu ili emailom, pa ćemo ti sve
              poslati.
            </p>
          )
        )}
        <p className="mt-3 text-sm text-muted-foreground">
          Nakon kupovine pošalji nam email s kojim se želiš prijavljivati, da ti što prije napravimo profil.
        </p>
      </section>

      {/* Kontakt */}
      <section className="mt-12 rounded-2xl bg-ink p-6 text-ink-foreground">
        <h2 className="font-display text-xl font-bold uppercase">Imaš pitanje?</h2>
        <p className="mt-2 text-sm text-ink-foreground/80">
          Javi nam se i odgovorit ćemo čim stignemo.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href={INSTAGRAM}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Send className="size-4" /> Instagram
          </a>
          <a
            href={FACEBOOK_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-white/25 px-4 py-2 text-sm font-semibold hover:bg-white/10"
          >
            Facebook
          </a>
          <a
            href={`mailto:${EMAIL}`}
            className="inline-flex items-center gap-2 rounded-md border border-white/25 px-4 py-2 text-sm font-semibold hover:bg-white/10"
          >
            <Mail className="size-4" /> {EMAIL}
          </a>
        </div>
      </section>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Već si član?{" "}
        <button
          type="button"
          onClick={openMemberLogin}
          className="font-semibold text-primary underline underline-offset-4"
        >
          Prijavi se
        </button>
        {" · "}
        <Link to="/" className="underline underline-offset-4">
          Nazad na početnu
        </Link>
      </p>
    </div>
  );
}
