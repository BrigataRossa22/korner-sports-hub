import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";

/** Galerija na početku vijesti: velika slika, strelice, sličice ispod i povećanje na klik. */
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

  return (
    <section className="mt-6 w-full min-w-0 max-w-full" aria-label="Galerija">
      <div className="relative overflow-hidden rounded-md bg-black">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="block aspect-[16/9] w-full"
          aria-label="Povećaj sliku"
        >
          <img
            src={src(current)}
            alt={`${title} (${index + 1}/${count})`}
            className="h-full w-full object-contain"
          />
        </button>
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Prethodna slika"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2 text-white hover:bg-black/75"
            >
              <ChevronLeft className="size-6" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Sljedeća slika"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2 text-white hover:bg-black/75"
            >
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
        <span className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1.5 rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white">
          <Expand className="size-3.5" />
          {index + 1} / {count}
        </span>
      </div>

      {count > 1 && (
        <div className="mt-2 flex w-full min-w-0 max-w-full gap-2 overflow-x-auto pb-1">
          {paths.map((p, i) => (
            <button
              key={`${p}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Slika ${i + 1}`}
              className={`h-16 w-24 shrink-0 overflow-hidden rounded border-2 sm:h-20 sm:w-32 ${
                i === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <img src={src(p)} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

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
