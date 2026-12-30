import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

const MAX_TILES = 4;

/**
 * Galerija u vijesti: red sličica (do 4), zadnja pokazuje "+N" ako ima još slika.
 * Klik na bilo koju otvara veliki prikaz sa strelicama.
 */
export function ArticleGallery({ paths, title }: { paths: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const count = paths.length;

  const prev = useCallback(() => setIndex((i) => (i - 1 + count) % count), [count]);
  const next = useCallback(() => setIndex((i) => (i + 1) % count), [count]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = old;
    };
  }, [open, prev, next]);

  if (count === 0) return null;
  const src = (p: string) => `/api/public/slike/${p}`;
  const current = paths[index] ?? paths[0] ?? "";
  const tiles = paths.slice(0, MAX_TILES);
  const extra = count - MAX_TILES;
  const cols = tiles.length === 1 ? "grid-cols-1" : tiles.length === 2 ? "grid-cols-2" : tiles.length === 3 ? "grid-cols-3" : "grid-cols-4";

  return (
    <section className="my-2 w-full min-w-0 max-w-full" aria-label="Galerija">
      <div className={`grid ${cols} gap-1.5 sm:gap-2`}>
        {tiles.map((p, i) => {
          const last = i === MAX_TILES - 1 && extra > 0;
          return (
            <button
              key={`${p}-${i}`}
              type="button"
              onClick={() => {
                setIndex(i);
                setOpen(true);
              }}
              aria-label={last ? `Pogledaj svih ${count} slika` : `Slika ${i + 1}`}
              className="relative aspect-[4/3] min-w-0 overflow-hidden rounded bg-muted"
            >
              <img
                src={src(p)}
                alt={`${title} (${i + 1}/${count})`}
                loading="eager"
                decoding="async"
                className="h-full w-full object-cover transition-transform hover:scale-105"
              />
              {last && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-2xl font-bold text-white sm:text-3xl">
                  +{extra + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Zatvori"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
          >
            <X className="size-6" />
          </button>
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prev();
                }}
                aria-label="Prethodna slika"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white hover:bg-white/30"
              >
                <ChevronLeft className="size-7" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  next();
                }}
                aria-label="Sljedeća slika"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white hover:bg-white/30"
              >
                <ChevronRight className="size-7" />
              </button>
            </>
          )}
          <img
            src={src(current)}
            alt={`${title} (${index + 1}/${count})`}
            className="max-h-[92vh] max-w-[96vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded bg-white/15 px-3 py-1 text-sm font-semibold text-white">
            {index + 1} / {count}
          </span>
        </div>
      )}
    </section>
  );
}
