import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Lock } from "lucide-react";
import { useMembership } from "@/lib/use-membership";

/** Od ove godine (sezona 2012-13) posjete i strijelci su otvoreni za sve. */
export const FREE_FROM_YEAR = 2012;

/** Tekuća sezona. */
export const CURRENT_SEASON = "2026-27";

/**
 * Je li sezona (ili datum) otvorena za sve? Prima npr. "2012-13", "2012/13" ili "2013-05-20".
 * Starije sezone i nepoznata sezona su zaključane.
 */
export function isFreeCupSeason(season: string | null | undefined): boolean {
  const y = Number.parseInt(String(season ?? "").slice(0, 4), 10);
  return Number.isFinite(y) && y >= FREE_FROM_YEAR;
}

/** Liga: sezone od 1994-95 do 2001-02 (početna godina 1994 do 2001) vide samo urednici. */
export const ADMIN_ONLY_FROM = 1994;
export const ADMIN_ONLY_TO = 2001;

// Početna godina sezone: "1999-00" -> 1999; datum 2002-03-10 pripada sezoni 2001-02
function seasonStartYear(season: string | null | undefined): number {
  const t = String(season ?? "");
  const y = Number.parseInt(t.slice(0, 4), 10);
  if (!Number.isFinite(y)) return Number.NaN;
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) {
    const month = Number.parseInt(t.slice(5, 7), 10);
    return month >= 7 ? y : y - 1;
  }
  return y;
}

/**
 * Ligaške sezone: true = otvoreno za sve, false = samo za članove, "admin" = samo za urednike.
 */
export function isFreeSeason(season: string | null | undefined): boolean | "admin" {
  const start = seasonStartYear(season);
  if (start >= ADMIN_ONLY_FROM && start <= ADMIN_ONLY_TO) return "admin";
  return isFreeCupSeason(season);
}

/** Mala kartica koja prati miš (ili dodir) iznad zamućenog sadržaja. */
function LockTip({ x, y }: { x: number; y: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  if (typeof document === "undefined") return null;
  const w = typeof window !== "undefined" ? window.innerWidth : 1024;
  const left = Math.min(Math.max(x, 130), w - 130);
  const below = y < 70; // blizu vrha ekrana kartica ide ispod kursora
  return createPortal(
    <div
      role="tooltip"
      style={{
        position: "fixed",
        left,
        top: below ? y + 18 : y - 14,
        transform: `translate(-50%, ${below ? "0" : "-100%"}) scale(${shown ? 1 : 0.96})`,
        opacity: shown ? 1 : 0,
        transition: "opacity 140ms ease, transform 140ms ease",
        pointerEvents: "none",
        zIndex: 80,
      }}
      className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 shadow-xl ring-1 ring-primary/10"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Lock className="size-4" strokeWidth={2} />
      </span>
      <span className="flex flex-col text-left leading-tight">
        <span className="whitespace-nowrap text-[13px] font-semibold text-foreground">
          Otključajte uz Korner članstvo
        </span>
        <span className="mt-0.5 flex items-center gap-0.5 whitespace-nowrap text-[11px] font-medium text-primary">
          Klikni za više <ChevronRight className="size-3" />
        </span>
      </span>
    </div>,
    document.body,
  );
}

/**
 * Sadržaj samo za Korner članove i admine.
 * Ostali vide mutan izmišljeni tekst ("fake"); pravi sadržaj se uopće ne šalje u prikaz.
 * Kad miš pređe preko mutnog dijela (ili ga dodirnu na telefonu), iskoči poruka o članstvu.
 */
export function Gate({
  children,
  fake,
  free = false,
}: {
  children: ReactNode;
  fake: string;
  /** true = otvoreno za sve (npr. sezona 2012-13 i novije); "admin" = samo urednici */
  free?: boolean | "admin";
}) {
  const m = useMembership();
  const navigate = useNavigate();
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  if (free === "admin") {
    if (m.isAdmin) return <>{children}</>;
    // Samo urednici: ostali ne vide ništa (ni mutno)
    return null;
  }
  if (free || m.hasAccess) return <>{children}</>;

  return (
    <>
      <span
        aria-hidden="true"
        className="inline-block cursor-pointer select-none blur-[5px]"
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") setTip({ x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "touch") setTip({ x: e.clientX, y: e.clientY });
        }}
        onPointerLeave={() => setTip(null)}
        onClick={(e) => {
          // Na dodir: prvi dodir pokaže poruku, drugi vodi na članstvo
          const touch = (e.nativeEvent as PointerEvent).pointerType === "touch";
          if (touch && !tip) {
            setTip({ x: e.clientX, y: e.clientY });
            if (hideTimer.current) clearTimeout(hideTimer.current);
            hideTimer.current = setTimeout(() => setTip(null), 3000);
            return;
          }
          setTip(null);
          void navigate({ to: "/clanstvo" });
        }}
      >
        {fake}
      </span>
      {tip && <LockTip x={tip.x} y={tip.y} />}
    </>
  );
}

/** Naslov kolone "Gledalaca": za ligaške sezone samo za urednike ostali ga ne vide. */
export function AttHead({ season }: { season?: string | null }) {
  const m = useMembership();
  if (isFreeSeason(season) === "admin" && !m.isAdmin) return null;
  return <>Gledalaca</>;
}

/**
 * Broj gledalaca: članovima (i za sezone od 2012-13) pravi broj, ostalima mutan broj.
 * Vidi se da posjete postoje, ali ne i koliko ih je.
 */
export function Att({
  n,
  season,
  cup = false,
}: {
  n: number | null | undefined;
  /** utakmica kupa: pravila za ligu (sezone samo za urednike) se ne primjenjuju */
  cup?: boolean;
  /** sezona ili datum utakmice; bez nje je broj zaključan */
  season?: string | null;
}) {
  const m = useMembership();
  // Ligaške sezone samo za urednike: ostali ne vide ni broj ni mutan broj
  if (!cup && isFreeSeason(season) === "admin" && !m.isAdmin) return null;
  if (n == null || n === 0) return <>—</>;
  if (n < 0) return <>x</>;
  return (
    <Gate free={cup ? isFreeCupSeason(season) : isFreeSeason(season)} fake="12.345">
      {n.toLocaleString("de-DE")}
    </Gate>
  );
}
