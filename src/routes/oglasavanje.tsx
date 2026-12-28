import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/oglasavanje")({
  head: () => ({
    meta: [
      { title: "Oglašavanje — Korner BiH" },
      {
        name: "description",
        content:
          "Oglašavajte se na Korner BiH, portalu o bosanskohercegovačkom fudbalu: baneri, sponzorisane objave i saradnja s klubovima.",
      },
    ],
    links: [{ rel: "canonical", href: "https://www.kornerbih.com/oglasavanje" }],
  }),
  component: Oglasavanje,
});

const EMAIL = "kornerbih20@gmail.com";

const OFFERS: { title: string; text: string }[] = [
  {
    title: "Baner na naslovnici",
    text: "Vaš baner na vidljivom mjestu na prvoj stranici portala, uz vijesti i tabelu.",
  },
  {
    title: "Sponzor tabele ili rubrike",
    text: "Ime i logo firme uz tabelu, rezultate, strijelce ili neku drugu rubriku koju ljudi svakodnevno otvaraju.",
  },
  {
    title: "Sponzorisana vijest",
    text: "Tekst o vašoj firmi, proizvodu ili događaju, jasno označen kao oglas.",
  },
  {
    title: "Objava na društvenim mrežama",
    text: "Zajednička objava na Instagramu (@korner_bih) i Facebooku, uz portal ili samostalno.",
  },
  {
    title: "Saradnja s klubovima i turnirima",
    text: "Zajednički projekti, najave utakmica i priče iz kluba za klubove, turnire i organizatore.",
  },
];

function Oglasavanje() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="rule-top pt-3 text-4xl uppercase">Oglašavanje</h1>

      <div className="mt-6 space-y-4 text-[1.05rem] leading-relaxed text-foreground/90">
        <p className="text-xl font-semibold leading-snug text-foreground">
          Dođite do ljudi koji žive za bosanskohercegovački fudbal.
        </p>
        <p>
          Korner BiH je portal s vijestima, tabelama, rezultatima i arhivom domaćeg fudbala, a
          prati ga preko 5.000 ljudi na Instagramu. Naša publika su navijači koji nas čitaju zbog
          fudbala, pa će vaša poruka stići do njih tamo gdje su i inače.
        </p>
      </div>

      <h2 className="mt-10 border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
        Šta nudimo
      </h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {OFFERS.map((o) => (
          <div key={o.title} className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-display text-base font-bold uppercase tracking-wide">{o.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-foreground/85">{o.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-primary/40 bg-primary/5 p-6">
        <h2 className="font-display text-xl font-bold uppercase">Zainteresovani?</h2>
        <p className="mt-2 text-foreground/90">
          Pošaljite nam email s kratkim opisom šta želite oglasiti i u kojem periodu. Odgovaramo u
          roku od nekoliko dana s ponudom i cijenom.
        </p>
        <a
          href={`mailto:${EMAIL}?subject=Oglašavanje na Korner BiH`}
          className="mt-4 inline-block rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {EMAIL}
        </a>
      </div>

      <p className="mt-6 text-sm text-muted-foreground">
        Svi plaćeni sadržaji na portalu su jasno označeni. Više o tome kako postupamo s podacima:{" "}
        <Link to="/privatnost" className="text-primary underline">
          politika privatnosti
        </Link>
        .
      </p>
    </div>
  );
}
