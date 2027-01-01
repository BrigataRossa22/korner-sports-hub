import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsent } from "@/components/CookieConsent";
import { LockedPage } from "@/components/MemberLock";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMembership } from "@/lib/use-membership";

// Primijeni sačuvanu temu (ili postavku uređaja) prije prvog prikaza, da nema bljeska.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

// Adresa sajta i Google oznake. ID-ovi se upisuju na Vercelu (Environment Variables), ne u kod:
//   VITE_GA_ID  = G-XXXXXXXXXX  (Google Analytics 4)
//   VITE_ADS_ID = AW-XXXXXXXXX  (Google Ads, nije obavezno)
const SITE_URL = "https://www.kornerbih.com";
const GA_ID = (import.meta.env["VITE_GA_ID"] as string | undefined)?.trim() ?? "";
const ADS_ID = (import.meta.env["VITE_ADS_ID"] as string | undefined)?.trim() ?? "";
// AdSense (zarada od reklama na sajtu): ca-pub-XXXXXXXXXXXXXXXX
const ADSENSE_ID = (import.meta.env["VITE_ADSENSE_ID"] as string | undefined)?.trim() ?? "";

const GTAG_SCRIPT = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500});
try{if(localStorage.getItem('korner-cookie-consent')==='granted'){gtag('consent','update',{analytics_storage:'granted',ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});}}catch(e){}
gtag('js',new Date());
${GA_ID ? `gtag('config','${GA_ID}');` : ""}
${ADS_ID ? `gtag('config','${ADS_ID}');` : ""}`;

const SITE_JSONLD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Korner BiH",
      inLanguage: "bs",
      description: "Sportski portal iz Bosne i Hercegovine: vijesti, rezultati, tabele i arhiva.",
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#org`,
      name: "Korner BiH",
      url: SITE_URL,
      logo: `${SITE_URL}/korner-logo.png`,
      email: "kornerbih20@gmail.com",
    },
  ],
});

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Stranica nije pronađena</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Stranica koju tražiš ne postoji ili je premještena.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Nazad na naslovnicu
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    if (error instanceof Error) reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Stranica se nije učitala
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Nešto je pošlo po zlu. Probaj da osvježiš stranicu ili se vrati na naslovnicu.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Pokušaj ponovo
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Naslovnica
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Korner BiH — sportske vijesti" },
      { name: "description", content: "Sportski portal iz Bosne i Hercegovine." },
      { name: "author", content: "Korner BiH" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Korner BiH" },
      ...(ADSENSE_ID ? [{ name: "google-adsense-account", content: ADSENSE_ID }] : []),
      { property: "og:locale", content: "bs_BA" },
      { name: "theme-color", content: "#1e4a40" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Korner BiH" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { property: "og:image", content: `${SITE_URL}/korner-logo.png` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Inter+Tight:wght@400;500;600&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
    scripts: [
      { children: THEME_SCRIPT },
      { type: "application/ld+json", children: SITE_JSONLD },
      // Vercel Analytics (bez kolačića, bez paketa): broji posjete u Vercel > Analytics
      {
        children:
          "window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };",
      },
      { src: "/_vercel/insights/script.js", defer: true },
      ...(ADSENSE_ID
        ? [
            {
              src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_ID}`,
              async: true,
              crossOrigin: "anonymous" as const,
            },
          ]
        : []),
      ...(GA_ID || ADS_ID
        ? [
            { src: `https://www.googletagmanager.com/gtag/js?id=${GA_ID || ADS_ID}`, async: true },
            { children: GTAG_SCRIPT },
          ]
        : []),
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="bs" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
        <Toaster position="top-center" />
      </body>
    </html>
  );
}

/** Zaglavlje i podnožje portala se ne prikazuju u panelu i na stranicama prijave. */
const BARE_PREFIXES = ["/admin", "/auth", "/reset-password"];

/** Stranice samo za Korner članove (i admine). Vraća naziv stranice ili null. */
function lockedTitle(pathname: string): string | null {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/medjusobni-susreti") return "Međusobni susreti";
  if (p === "/brojke") return "Brojke";
  if (p === "/gledanost") return "Gledanost";
  if (p.startsWith("/igrac/")) return "Golovi igrača";
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const bare = BARE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const member = useMembership();
  const gate = lockedTitle(pathname);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col">
        {!bare && <SiteHeader />}
        <main className="flex-1">
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          {gate && !member.hasAccess ? (
            member.loading ? <div className="min-h-[60vh]" /> : <LockedPage title={gate} />
          ) : (
            <Outlet />
          )}
        </main>
        {!bare && <SiteFooter />}
        {!bare && (GA_ID || ADS_ID || ADSENSE_ID) && <CookieConsent />}
      </div>
    </QueryClientProvider>
  );
}
