// Ko ispada iz lige: mjesta u tabeli koja znače ispadanje, po sezonama.
// Sezone koje nisu navedene (starije od 2002-03) se ne boje.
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
  2017: [10, 11],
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

// Svijetlocrvena pozadina reda (puna boja, da se vidi i ispod zaglavljenih ćelija)
export const REL_BG = "bg-red-100 dark:bg-red-950";
