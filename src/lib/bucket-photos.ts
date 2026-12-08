import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Slike selektora ("treneri") i igrača ("igraci") u Supabase prostoru.
// Sve slike jedne stranice se pronađu i učitaju ZAJEDNO, pa se prikažu istovremeno
// (bez pojedinačnog "iskakanja" i bez pogađanja nastavaka jpeg/jpg/png jedan po jedan).

const BASE = "https://wxyxcfalnqttwchxebpn.supabase.co/storage/v1/object/public";
const EXTS = ["jpeg", "jpg", "png", "webp"];
const TIMEOUT_MS = 4000;

/** "Sergej Barbarez" -> "sergej.barbarez" */
export const photoName = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.|\.$/g, "");

type Res = Record<string, string>;

const done = new Map<string, Res>();
const pending = new Map<string, Promise<Res>>();

function loadImg(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    const img = new Image();
    const timer = window.setTimeout(() => resolve(false), TIMEOUT_MS);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

async function listFiles(bucket: string): Promise<Map<string, string> | null> {
  try {
    const { data, error } = await supabase.storage.from(bucket).list("", { limit: 1000 });
    if (error || !data || data.length === 0) return null;
    const files = new Map<string, string>();
    for (const o of data) {
      const m = /^(.+)\.(jpe?g|png|webp|gif|avif)$/i.exec(o.name);
      if (m) files.set((m[1] ?? "").toLowerCase(), o.name);
    }
    return files.size ? files : null;
  } catch {
    return null;
  }
}

async function resolveAll(bucket: string, names: string[]): Promise<Res> {
  const files = await listFiles(bucket);
  const out: Res = {};
  await Promise.all(
    names.map(async (n) => {
      const stem = photoName(n);
      let url = "";
      if (files) {
        const f = files.get(stem);
        if (f) url = `${BASE}/${bucket}/${encodeURIComponent(f)}`;
      } else {
        // Ako se spisak ne može pročitati: sve nastavke provjeravamo istovremeno
        const urls = EXTS.map((e) => `${BASE}/${bucket}/${stem}.${e}`);
        const ok = await Promise.all(urls.map((u) => loadImg(u)));
        url = urls[ok.findIndex(Boolean)] ?? "";
        out[n] = url;
        return;
      }
      // slika se učita unaprijed, da se kasnije pojavi odmah
      out[n] = url && (await loadImg(url)) ? url : "";
    }),
  );
  return out;
}

export type Photos = {
  /** adresa slike ili prazno ako je nema */
  url: (name: string) => string;
  /** sve slike su pronađene i učitane */
  ready: boolean;
};

export function useBucketPhotos(bucket: string, names: string[]): Photos {
  const key = `${bucket}|${[...new Set(names)].sort().join("|")}`;
  const [state, setState] = useState<{ key: string; res: Res } | null>(() => {
    const hit = done.get(key);
    return hit ? { key, res: hit } : null;
  });

  useEffect(() => {
    if (names.length === 0) return;
    const hit = done.get(key);
    if (hit) {
      setState({ key, res: hit });
      return;
    }
    let alive = true;
    let p = pending.get(key);
    if (!p) {
      p = resolveAll(bucket, [...new Set(names)]).then((res) => {
        done.set(key, res);
        pending.delete(key);
        return res;
      });
      pending.set(key, p);
    }
    void p.then((res) => {
      if (alive) setState({ key, res });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ready = names.length === 0 || state?.key === key;
  return { url: (n) => (state?.key === key ? (state.res[n] ?? "") : ""), ready };
}
