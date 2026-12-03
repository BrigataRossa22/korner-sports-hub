import { createFileRoute } from "@tanstack/react-router";
import { Sidebar } from "@/components/Sidebar";
import { LoadError } from "@/components/RouteFallbacks";
import { getPublicContent } from "@/lib/content.functions";

export const Route = createFileRoute("/o-nama")({
  loader: () => getPublicContent(),
  head: () => ({
    meta: [
      { title: "O nama — Korner BiH" },
      {
        name: "description",
        content:
          "Korner BiH je portal o bosanskohercegovačkom fudbalu, osnovan 2021. Pratimo ligu, kup, reprezentaciju i čuvamo bogatu arhivu.",
      },
      { property: "og:title", content: "O nama — Korner BiH" },
      {
        property: "og:description",
        content: "Portal o bosanskohercegovačkom fudbalu: vijesti, statistika i bogata arhiva.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: LoadError,
  component: ONama,
});

const TIMELINE: { year: string; title: string; text: string }[] = [
  {
    year: "2021",
    title: "Počinje priča",
    text: "Korner BiH nastaje kao mala stranica nekoliko ljudi koje veže ista stvar: ljubav prema bosanskohercegovačkom fudbalu i želja da on dobije mjesto koje zaslužuje.",
  },
  {
    year: "2026",
    title: "5.000 pratilaca na Instagramu",
    text: "Zajednica oko Korner BiH raste i prelazi 5.000 pratilaca na Instagramu. Hvala svima koji lajkuju, komentarišu i dijele naše objave.",
  },
  {
    year: "2026",
    title: "Zajedničke objave s klubovima iz Premijer lige",
    text: "Počinjemo praviti zajedničke objave s klubovima iz Premijer lige BiH, pa priče iz kluba i priče s tribina stižu do još više ljudi.",
  },
  {
    year: "Danas",
    title: "Portal s bogatom arhivom",
    text: "Sve što smo godinama skupljali sada je na jednom mjestu: tabele, rezultati, strijelci, gledanost, Evropa, Kup i reprezentacija, od devedesetih do danas.",
  },
];

const DOING: { title: string; text: string }[] = [
  {
    title: "Vijesti i najave",
    text: "Pratimo svako kolo Premijer lige i ostalih takmičenja, od najava i izvještaja do transfera i priča oko klubova.",
  },
  {
    title: "Statistika i brojke",
    text: "Vječne liste, najbolji strijelci, asistencije, gledanost i međusobni susreti, sve na jednom mjestu i pregledno.",
  },
  {
    title: "Arhiva sezona",
    text: "Tabele, rezultati i strijelci iz prošlih sezona, uključujući staru Prvu ligu BiH iz devedesetih i sezone koje se rijetko spominju.",
  },
  {
    title: "Evropa i reprezentacija",
    text: "Nastupi naših klubova u Ligi prvaka, Evropskoj i Konferencijskoj ligi te utakmice, strijelci i posjete reprezentacije.",
  },
  {
    title: "Za navijače",
    text: "Korner članstvo, vlastiti profil, nadimak i omiljeni klub, groundhopping dnevnik utakmica koje si gledao uživo i komentari ispod vijesti.",
  },
  {
    title: "Društvene mreže",
    text: "Na Instagramu i Facebooku dijelimo ono što se dešava na terenu i oko njega, često zajedno s klubovima.",
  },
];

function ONama() {
  const content = Route.useLoaderData();
  const { settings } = content;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <h1 className="rule-top pt-3 text-4xl uppercase">O nama</h1>

          {/* Uvod */}
          <div className="mt-6 space-y-4 text-[1.05rem] leading-relaxed text-foreground/90">
            <p className="text-xl font-semibold leading-snug text-foreground">
              Korner BiH je portal o bosanskohercegovačkom fudbalu, napravljen iz ljubavi prema
              igri, tribinama i svemu što se dešava oko nje.
            </p>
            <p>
              Osnovani smo 2021. godine, s jednostavnom idejom: da domaći fudbal ima mjesto gdje se
              sve nalazi na jednom mjestu, ispričano onako kako ga mi živimo, a ne samo kao
              rezultat u tabeli. Ono što je počelo kao mala stranica danas je portal s vijestima,
              statistikom i arhivom koja se svaki dan puni.
            </p>
            <p>
              Vjerujemo da liga u kojoj igraju naši klubovi, s našim igračima i našim navijačima,
              zaslužuje da se prati ozbiljno. Zato pored vijesti čuvamo i historiju: rezultate,
              strijelce i gledanost sezonu za sezonom, da se ništa ne zaboravi.
            </p>
          </div>

          {/* Brojke */}
          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              ["2021", "godina osnivanja"],
              ["5.000+", "pratilaca na Instagramu"],
              ["Arhiva", "od devedesetih do danas"],
            ].map(([big, small]) => (
              <div
                key={big}
                className="rounded-xl border border-border bg-surface px-3 py-4 text-center"
              >
                <p className="font-display text-2xl font-bold text-primary sm:text-3xl">{big}</p>
                <p className="mt-1 text-xs leading-tight text-muted-foreground sm:text-sm">
                  {small}
                </p>
              </div>
            ))}
          </div>

          {/* Timeline */}
          <h2 className="mt-12 border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
            Naš put
          </h2>
          <ol className="relative mt-6 space-y-7 border-l-2 border-primary/30 pl-6">
            {TIMELINE.map((t, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[1.95rem] top-1.5 size-3.5 rounded-full border-2 border-primary bg-background" />
                <p className="font-display text-sm font-bold uppercase tracking-[0.15em] text-primary">
                  {t.year}
                </p>
                <h3 className="mt-0.5 text-lg font-semibold">{t.title}</h3>
                <p className="mt-1 leading-relaxed text-foreground/85">{t.text}</p>
              </li>
            ))}
          </ol>

          {/* Čime se bavimo */}
          <h2 className="mt-12 border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
            Čime se bavimo
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {DOING.map((d) => (
              <div key={d.title} className="rounded-xl border border-border bg-card p-4">
                <h3 className="font-display text-base font-bold uppercase tracking-wide">
                  {d.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-foreground/85">{d.text}</p>
              </div>
            ))}
          </div>

          {/* Arhiva */}
          <h2 className="mt-12 border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
            Bogata arhiva
          </h2>
          <div className="mt-5 space-y-4 text-[1.05rem] leading-relaxed text-foreground/90">
            <p>
              Najveći ponos Korner BiH je arhiva koju smo godinama skupljali i koja je sada
              dostupna na stranici. U njoj su tabele i rezultati sezona, strijelci, gledanost,
              nastupi klubova u evropskim takmičenjima, Kup BiH i utakmice reprezentacije, a sve
              povezano tako da od kluba možeš doći do sezone, od sezone do utakmice, a od utakmice
              do strijelca.
            </p>
            <p>
              Arhiva je živ projekt. Svaka sezona koju dodamo i svaka greška koju ispravimo čini je
              potpunijom, a podatke često dobijamo upravo od vas. Ako imate rezultat, zapisnik ili
              fotografiju koja nam nedostaje, javite nam se.
            </p>
          </div>

          {/* Saradnja */}
          <h2 className="mt-12 border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
            Saradnja s klubovima
          </h2>
          <div className="mt-5 space-y-4 text-[1.05rem] leading-relaxed text-foreground/90">
            <p>
              Fudbal čine klubovi i navijači, pa smo odlučili da s njima radimo zajedno. Sve češće
              pravimo zajedničke objave s klubovima iz Premijer lige, od najava utakmica do priča o
              historiji i trofejima.
            </p>
            <p>
              Ako ste klub, navijačka grupa, fotograf ili autor koji želi sarađivati s nama, vrata
              su otvorena.
            </p>
          </div>

          {/* Zajednica */}
          <h2 className="mt-12 border-b-2 border-primary pb-1.5 font-display text-2xl uppercase">
            Ti si dio priče
          </h2>
          <div className="mt-5 space-y-4 text-[1.05rem] leading-relaxed text-foreground/90">
            <p>
              Korner BiH ne bi postojao bez zajednice. Svaki komentar, dojava, ispravka i dijeljenje
              pomažu nam da budemo bolji. Hvala što ste s nama, od prvih objava 2021. do preko 5.000
              pratilaca danas.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            {settings.instagram && (
              <a
                href={settings.instagram}
                target="_blank"
                rel="noreferrer"
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              >
                Instagram
              </a>
            )}
            {settings.facebook && (
              <a
                href={settings.facebook}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-border px-4 py-2 text-sm font-medium"
              >
                Facebook
              </a>
            )}
            {settings.contactEmail && (
              <a
                href={`mailto:${settings.contactEmail}`}
                className="rounded-md border border-border px-4 py-2 text-sm font-medium"
              >
                Pošalite nam email
              </a>
            )}
          </div>
        </div>
        <Sidebar content={content} />
      </div>
    </div>
  );
}
