import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

const KEY = "korner-cookie-consent";

type Gtag = (...args: unknown[]) => void;

function updateConsent(granted: boolean) {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (!gtag) return;
  const v = granted ? "granted" : "denied";
  gtag("consent", "update", {
    analytics_storage: v,
    ad_storage: v,
    ad_user_data: v,
    ad_personalization: v,
  });
}

/** Mala traka za kolačiće: bez pristanka Google Analytics i oglasi ne postavljaju kolačiće. */
export function CookieConsent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (!saved) setOpen(true);
      else updateConsent(saved === "granted");
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  const choose = (granted: boolean) => {
    try {
      localStorage.setItem(KEY, granted ? "granted" : "denied");
    } catch {
      /* ignore */
    }
    updateConsent(granted);
    setOpen(false);
  };

  return (
    <div className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-lg border border-border bg-card p-4 shadow-xl sm:inset-x-auto sm:right-4">
      <p className="text-sm leading-relaxed text-foreground/90">
        Koristimo kolačiće za mjerenje posjeta i prikaz oglasa. Možeš ih prihvatiti ili ostaviti samo
        nužne.{" "}
        <Link to="/privatnost" className="text-primary underline">
          Više
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => choose(true)}
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Prihvatam
        </button>
        <button
          type="button"
          onClick={() => choose(false)}
          className="rounded-md border border-input px-4 py-2 text-sm font-semibold hover:bg-accent"
        >
          Samo nužni
        </button>
      </div>
    </div>
  );
}
