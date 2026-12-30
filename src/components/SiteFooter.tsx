import { FACEBOOK_URL } from "@/lib/social";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { contentOptions } from "@/lib/content";
import { useHydrated } from "@/lib/use-hydrated";

const CONTACT_EMAIL = "kornerbih20@gmail.com";

// Svi linkovi u podnožju imaju isti izgled: bez podvlačenja, na hover pozelene
const LINK = "transition-colors hover:text-primary";

export function SiteFooter() {
  const hydrated = useHydrated();
  const { data } = useQuery({ ...contentOptions, enabled: hydrated });
  const settings = data?.settings;

  return (
    <footer className="mt-16 bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.1fr_1.2fr_0.9fr]">
        <div>
          <p className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
            <img src="/korner-logo.png" alt="Korner BiH logo" className="size-8 rounded-md" />
            Korner
          </p>
          <p className="mt-2 max-w-xs text-sm text-ink-foreground/70">
            Sportski portal iz Bosne i Hercegovine. Fudbal, i sve što se dešava na terenu i
            oko njega.
          </p>
        </div>
        <div>
          <p className="font-display text-sm uppercase tracking-[0.15em] text-primary">Rubrike</p>
          {/* Rubrike u dvije kolone, da podnožje bude ujednačene visine */}
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-ink-foreground/75">
            <li>
              <Link to="/wwin-liga" className={LINK}>
                WWiN liga
              </Link>
            </li>
            <li>
              <Link to="/tabela" className={LINK}>
                Tabela
              </Link>
            </li>
            <li>
              <Link to="/kup-bih" className={LINK}>
                Kup BiH
              </Link>
            </li>
            <li>
              <Link to="/reprezentacija" className={LINK}>
                Reprezentacija
              </Link>
            </li>
            <li>
              <Link to="/nize-lige" className={LINK}>
                Niže lige
              </Link>
            </li>
            <li>
              <Link to="/o-nama" className={LINK}>
                O nama
              </Link>
            </li>
            <li>
              <Link to="/kontakt" className={LINK}>
                Kontakt
              </Link>
            </li>
            <li>
              <Link to="/clanstvo" className={`${LINK} font-semibold text-primary`}>
                Postani član
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-display text-sm uppercase tracking-[0.15em] text-primary">
            Pratite nas
          </p>
          <ul className="mt-3 space-y-2 text-sm text-ink-foreground/75">
            {settings?.instagram && (
              <li>
                <a href={settings.instagram} target="_blank" rel="noreferrer" className={LINK}>
                  Instagram
                </a>
              </li>
            )}
            <li>
              <a href={settings?.facebook || FACEBOOK_URL} target="_blank" rel="noreferrer" className={LINK}>
                Facebook
              </a>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
                {CONTACT_EMAIL}
              </a>
            </li>
            <li>
              <Link to="/kontakt" className={LINK}>
                Saradnja
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="py-4 text-center text-xs text-ink-foreground/50">
          © {new Date().getFullYear()} Korner BiH. Sva prava zadržana.
          <span className="mx-2">·</span>
          <Link to="/oglasavanje" className="transition-colors hover:text-primary">
            Oglašavanje
          </Link>
          <span className="mx-2">·</span>
          <Link to="/privatnost" className="transition-colors hover:text-primary">
            Privatnost
          </Link>
          <span className="mx-2">·</span>
          <Link to="/auth" className="transition-colors hover:text-primary">
            Prijava za urednike
          </Link>
        </div>
      </div>
    </footer>
  );
}
