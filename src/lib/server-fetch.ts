// Brzo čitanje velikih tabela iz Supabase:
//  - sve stranice (po 1000 redova) se traže istovremeno, a ne jedna za drugom
//  - rezultat se pamti na serveru nekoliko minuta, pa svaki sljedeći klub/strijelci
//    dolaze odmah, bez ponovnog skidanja istih podataka
// Putanja mora imati "?" (npr. "season_goals?select=player,kind&order=id.asc"),
// a "limit" i "offset" se dodaju ovdje.

import { getRequest } from "@tanstack/react-start/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rows = any[];

// ---- Zaštita članskih podataka ----
// Tabele s posjetama i strijelcima se čitaju preko pogleda "<tabela>_pub". Pogled sam odlučuje
// (po prijavi korisnika) hoće li vratiti prave podatke ili skrivene za sezone prije 2012-13.
const GATED = /^(season_matches|cup_matches|club_matches|season_goals|cup_goals)(\?|$)/;

/** "season_goals?select=..." -> "season_goals_pub?select=..." (ostale tabele ostaju iste). */
export function gatedPath(path: string): string {
  return path.replace(GATED, "$1_pub$2");
}

const accessCache = new Map<string, { at: number; open: boolean }>();
const ACCESS_TTL = 60 * 1000;

/**
 * Zaglavlja za čitanje iz baze. Ako je posjetilac prijavljen član ili urednik (provjerava baza
 * preko funkcije can_see_locked), šalje se njegov token pa pogledi vraćaju prave podatke.
 * U svim drugim slučajevima čita se kao anonimni posjetilac.
 */
export async function dataHeaders(url: string, key: string): Promise<Record<string, string>> {
  const base: Record<string, string> = { apikey: key };
  let token = "";
  try {
    token = getRequest()?.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  } catch {
    token = "";
  }
  if (!token || token.split(".").length !== 3) return base;

  const hit = accessCache.get(token);
  if (hit && Date.now() - hit.at < ACCESS_TTL) {
    return hit.open ? { ...base, Authorization: `Bearer ${token}` } : base;
  }
  let open = false;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/can_see_locked`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
    });
    open = r.ok && (await r.json()) === true;
  } catch {
    open = false;
  }
  if (accessCache.size > 500) accessCache.clear();
  accessCache.set(token, { at: Date.now(), open });
  return open ? { ...base, Authorization: `Bearer ${token}` } : base;
}

const PAGE = 1000;
const BATCH = 8;
const TTL = 3 * 60 * 1000;

const cache = new Map<string, { at: number; p: Promise<Rows | null> }>();

async function fetchAll(
  url: string,
  path: string,
  headers: Record<string, string>,
): Promise<Rows | null> {
  const page = (offset: number, count: boolean) =>
    fetch(`${url}/rest/v1/${path}&limit=${PAGE}&offset=${offset}`, {
      headers: count ? { ...headers, Prefer: "count=exact" } : headers,
    });

  const first = await page(0, true);
  if (!first.ok) return null;
  const firstRows = (await first.json()) as Rows;
  if (firstRows.length < PAGE) return firstRows;

  const m = /\/(\d+)\s*$/.exec(first.headers.get("content-range") ?? "");
  const total = m ? Number(m[1]) : 0;

  const out: Rows = [...firstRows];
  if (total > PAGE) {
    const offsets: number[] = [];
    for (let o = PAGE; o < total; o += PAGE) offsets.push(o);
    for (let i = 0; i < offsets.length; i += BATCH) {
      const part = await Promise.all(
        offsets.slice(i, i + BATCH).map(async (o) => {
          const r = await page(o, false);
          return r.ok ? ((await r.json()) as Rows) : null;
        }),
      );
      if (part.some((p) => p === null)) return null;
      for (const p of part) out.push(...(p as Rows));
    }
    return out;
  }

  // Broj redova nije poznat: čitaj redom dok ima
  for (let o = PAGE; o < 200000; o += PAGE) {
    const r = await page(o, false);
    if (!r.ok) return null;
    const rows = (await r.json()) as Rows;
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

/** Svi redovi tabele (null ako zahtjev ne uspije). Uspješan rezultat se pamti nekoliko minuta. */
export async function fetchAllCached(url: string, key: string, path: string): Promise<Rows | null> {
  const headers = await dataHeaders(url, key);
  // Zasebni keš za članove i za ostale, da jedni ne dobiju podatke drugih
  const ck = `${path}|${"Authorization" in headers ? "open" : "locked"}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < TTL) return hit.p;
  const p = fetchAll(url, gatedPath(path), headers).catch(() => null);
  cache.set(ck, { at: Date.now(), p });
  void p.then((r) => {
    if (r === null && cache.get(ck)?.p === p) cache.delete(ck);
  });
  return p;
}
