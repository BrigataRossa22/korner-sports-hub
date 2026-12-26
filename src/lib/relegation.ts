// Boje redova u tabelama lige: prvak (1. mjesto) svijetlozeleno, Evropa svijetloplavo,
// ispali svijetlocrveno. Ispadanje i Evropa se boje samo za sezone navedene ispod
// (starije od 1995-96 se ne boje).
function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

// Ključ je početna godina sezone (2003 = 2003-04)
const RELEGATED: Record<number, number[]> = {
  1995: [15, 16],
  1996: [15, 16],
  1997: range(14, 16),
  1998: [15, 16],
  1999: range(12, 16),
  2000: range(15, 22),
  2001: range(13, 16),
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
for (let y = 2003; y <= 2014; y++) RELEGATED[y] = [15, 16];

// Mjesta koja su išla u Evropu (prvak je posebno zelen)
const EUROPE: Record<number, number[]> = {
  1998: [6],
  1999: [2, 6],
  2000: [2, 3, 4],
  2001: [2, 3, 4],
  2002: [2, 3],
  2003: [2, 6],
  2004: [3, 12],
  2005: [2, 12],
  2006: [2, 4],
  2007: [2, 4],
  2008: [2, 4, 6],
  2009: [2, 3, 4],
  2010: [2, 3, 4],
  2011: [2, 3, 4],
  2012: [2, 6, 9],
  2013: [2, 3, 4],
  2014: [2, 3, 6],
  2015: [2, 3, 7],
  2016: [2, 3, 7],
  2017: [2, 3, 4],
  2018: [2, 3, 5],
  2019: [2, 3, 4],
  2020: [2, 3, 4],
  2021: [2, 3, 5],
  2022: [2, 3, 4],
  2023: [2, 3, 4],
  2024: [2, 3, 4],
  2025: [2, 3, 4],
  2026: [2, 3],
};

function startYear(season: string): number {
  return Number(/\d{4}/.exec(season)?.[0]);
}

export function isRelegated(season: string, position: number): boolean {
  const y = startYear(season);
  if (!y) return false;
  return RELEGATED[y]?.includes(position) ?? false;
}

export function isEurope(season: string, position: number): boolean {
  const y = startYear(season);
  if (!y) return false;
  return EUROPE[y]?.includes(position) ?? false;
}

export type Tone = "champ" | "euro" | "rel" | "";

export function toneOf(season: string, position: number): Tone {
  if (position === 1) return "champ";
  if (isRelegated(season, position)) return "rel";
  return isEurope(season, position) ? "euro" : "";
}

// Pune boje (da se vide i ispod zaglavljenih ćelija na mobitelu)
export const TONE_BG: Record<Exclude<Tone, "">, string> = {
  champ: "bg-green-100 dark:bg-green-950",
  euro: "bg-sky-100 dark:bg-sky-950",
  rel: "bg-red-100 dark:bg-red-950",
};
