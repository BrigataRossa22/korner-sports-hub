// Brzo čitanje velikih tabela iz Supabase:
//  - sve stranice (po 1000 redova) se traže istovremeno, a ne jedna za drugom
//  - rezultat se pamti na serveru nekoliko minuta, pa svaki sljedeći klub/strijelci
//    dolaze odmah, bez ponovnog skidanja istih podataka
// Putanja mora imati "?" (npr. "season_goals?select=player,kind&order=id.asc"),
// a "limit" i "offset" se dodaju ovdje.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rows = any[];

const PAGE = 1000;
const BATCH = 8;
const TTL = 3 * 60 * 1000;

const cache = new Map<string, { at: number; p: Promise<Rows | null> }>();

async function fetchAll(url: string, key: string, path: string): Promise<Rows | null> {
  const page = (offset: number, count: boolean) =>
    fetch(`${url}/rest/v1/${path}&limit=${PAGE}&offset=${offset}`, {
      headers: count ? { apikey: key, Prefer: "count=exact" } : { apikey: key },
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
export function fetchAllCached(url: string, key: string, path: string): Promise<Rows | null> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.p;
  const p = fetchAll(url, key, path).catch(() => null);
  cache.set(path, { at: Date.now(), p });
  void p.then((r) => {
    if (r === null && cache.get(path)?.p === p) cache.delete(path);
  });
  return p;
}
