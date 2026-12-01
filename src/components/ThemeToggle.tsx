import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const KEY = "theme";

/** Dugme za prebacivanje između svijetlog i tamnog načina (u izborniku članstva). Izbor se pamti u browseru. */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  // Pročitaj stvarno stanje tek u browseru (da se izbjegne razlika sa serverom)
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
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
      className="flex w-full items-center gap-2.5 rounded-md px-2 py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
    >
      {ready && dark ? <Sun className="size-4 text-primary" /> : <Moon className="size-4 text-primary" />}
      {ready && dark ? "Svijetli način" : "Tamni način"}
    </button>
  );
}
