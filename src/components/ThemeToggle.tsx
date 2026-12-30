import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const KEY = "theme";

/** Okruglo dugme u zaglavlju (pored članstva): jednim klikom svijetli ili tamni način. Izbor se pamti u browseru. */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  // Pročitaj stvarno stanje tek u browseru (da se izbjegne razlika sa serverom)
  // Sačuvani izbor se uvijek primijeni ponovo (i nakon osvježavanja stranice)
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      saved = null;
    }
    const isDark =
      saved !== null
        ? saved === "dark"
        : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", isDark);
    setDark(isDark);
    setReady(true);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      /* ignoriši */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Prebaci na svijetli način" : "Prebaci na tamni način"}
      title={dark ? "Svijetli način" : "Tamni način"}
      className="grid size-8 place-items-center rounded-full border border-white/25 text-ink-foreground/85 transition-colors hover:border-white/50 hover:text-primary-foreground"
    >
      {ready && dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
