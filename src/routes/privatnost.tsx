import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/privatnost")({
  head: () => ({
    meta: [
      { title: "Politika privatnosti — Korner BiH" },
      {
        name: "description",
        content:
          "Kako Korner BiH prikuplja i koristi podatke: kolačići, Google Analytics, oglasi, korisnički računi i vaša prava.",
      },
    ],
    links: [{ rel: "canonical", href: "https://www.kornerbih.com/privatnost" }],
  }),
  component: Privatnost,
});

const EMAIL = "kornerbih20@gmail.com";

function H({ children }: { children: string }) {
  return (
    <h2 className="mt-10 border-b-2 border-primary pb-1.5 font-display text-xl uppercase">
      {children}
    </h2>
  );
}

function Privatnost() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="rule-top pt-3 text-4xl uppercase">Politika privatnosti</h1>
      <p className="mt-2 text-sm text-muted-foreground">Zadnja izmjena: decembar 2026.</p>

      <div className="mt-6 space-y-4 text-[1.02rem] leading-relaxed text-foreground/90">
        <p>
          Ova stranica objašnjava koje podatke prikuplja portal <strong>Korner BiH</strong>{" "}
          (www.kornerbih.com), zašto ih prikuplja i šta možete učiniti u vezi s njima. Za pitanja
          nas možete kontaktirati na{" "}
          <a className="text-primary underline" href={`mailto:${EMAIL}`}>
            {EMAIL}
          </a>
          .
        </p>

        <H>Koje podatke prikupljamo</H>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            <strong>Korisnički račun:</strong> ako se registrujete, čuvamo email adresu, nadimak i
            podatke koje sami upišete u profil (npr. omiljeni klub). Lozinka se čuva zaštićeno i
            ne vidimo je.
          </li>
          <li>
            <strong>Komentari:</strong> tekst koji objavite ispod vijesti i vaš nadimak.
          </li>
          <li>
            <strong>Članstvo:</strong> plaćanje članstva ide preko Patreona. Podatke o kartici ne
            vidimo ni ne čuvamo. Na naš email stiže samo ono što nam sami pošaljete.
          </li>
          <li>
            <strong>Podaci o posjeti:</strong> uz vaš pristanak mjerimo posjete (koje stranice se
            čitaju, iz koje zemlje dolazite, vrsta uređaja) pomoću Google Analyticsa.
          </li>
        </ul>

        <H>Kolačići</H>
        <p>
          Nužni kolačići omogućavaju prijavu i rad sajta. Kolačiće za mjerenje posjeta i prikaz
          oglasa postavljamo <strong>samo ako to prihvatite</strong> na traci za kolačiće. Svoj
          izbor možete promijeniti brisanjem podataka sajta u pregledniku, nakon čega će se traka
          ponovo pojaviti.
        </p>

        <H>Google Analytics i oglasi</H>
        <p>
          Koristimo <strong>Google Analytics</strong> za anonimnu statistiku posjeta. Na sajtu se
          mogu prikazivati oglasi, uključujući oglase Googlea (AdSense). Treće strane, uključujući
          Google, koriste kolačiće za prikaz oglasa na osnovu prethodnih posjeta ovom i drugim
          sajtovima. Googleov kolačić za oglase omogućava njemu i njegovim partnerima da prikazuju
          oglase na osnovu vaših posjeta našim i drugim sajtovima na internetu.
        </p>
        <p>
          Personalizirane oglase možete isključiti na{" "}
          <a
            className="text-primary underline"
            href="https://www.google.com/settings/ads"
            target="_blank"
            rel="noreferrer"
          >
            google.com/settings/ads
          </a>
          . Više o tome kako Google koristi podatke:{" "}
          <a
            className="text-primary underline"
            href="https://policies.google.com/technologies/partner-sites"
            target="_blank"
            rel="noreferrer"
          >
            policies.google.com/technologies/partner-sites
          </a>
          .
        </p>

        <H>Servisi koje koristimo</H>
        <p>
          Za rad sajta koristimo usluge trećih strana koje mogu obrađivati tehničke podatke:
          Vercel (hosting), Supabase (baza podataka i prijava), Cloudflare (domen), Google (Analytics
          i oglasi) i Patreon (plaćanje članstva). Svaka od njih ima vlastitu politiku privatnosti.
        </p>

        <H>Koliko dugo čuvamo podatke</H>
        <p>
          Podatke o računu čuvamo dok imate račun. Komentare čuvamo dok ih ne obrišete ili dok ih
          ne ukloni redakcija. Podaci o posjetama u Google Analyticsu čuvaju se po Googleovim
          zadanim postavkama.
        </p>

        <H>Vaša prava</H>
        <p>
          Možete tražiti uvid u podatke koje imamo o vama, njihov ispravak ili brisanje računa i
          komentara. Pošaljite zahtjev na{" "}
          <a className="text-primary underline" href={`mailto:${EMAIL}`}>
            {EMAIL}
          </a>{" "}
          s adresom kojom ste se registrovali.
        </p>

        <H>Djeca</H>
        <p>Sajt nije namijenjen djeci mlađoj od 13 godina i svjesno ne prikupljamo njihove podatke.</p>

        <H>Izmjene</H>
        <p>
          Ovu politiku možemo povremeno mijenjati. Datum zadnje izmjene je naveden na vrhu
          stranice.
        </p>
      </div>
    </div>
  );
}
