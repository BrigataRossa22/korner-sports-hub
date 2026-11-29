// Boje redova u tabelama lige: prvak (1. mjesto) svijetlozeleno, ispali svijetlocrveno.
// Ispadanje se boji samo za sezone navedene ispod (starije od 2002-03 se ne boje).
function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

// Ključ je početna godina sezone (2003 = 2003-04)
const RULES: Record<number, number[]> = {
  2002: range(15, 20),
  2015: range(11, 16),
  2016: [11, 12],
  2017: [9, 12],
  2018: [11, 12],
  2019: [11, 12],
  2020: [9, 10, 12],
  2021: [11, 12],
  2022: [11, 12],
  2023: [11, 12],
  2024: range(10, 12),
  2025: [9, 10],
  2026: [9, 10],
};
// Od 2003-04 do 2014-15 ispadala su 15. i 16. mjesto
for (let y = 2003; y <= 2014; y++) RULES[y] = [15, 16];

export function isRelegated(season: string, position: number): boolean {
  const y = Number(/\d{4}/.exec(season)?.[0]);
  if (!y) return false;
  return RULES[y]?.includes(position) ?? false;
}

export type Tone = "champ" | "rel" | "";

export function toneOf(season: string, position: number): Tone {
  if (position === 1) return "champ";
  return isRelegated(season, position) ? "rel" : "";
}

// Pune boje (da se vide i ispod zaglavljenih ćelija na mobitelu)
export const TONE_BG: Record<"champ" | "rel", string> = {
  champ: "bg-green-100 dark:bg-green-950",
  rel: "bg-red-100 dark:bg-red-950",
};
