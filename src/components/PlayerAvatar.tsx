import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { uploadPlayerPhoto, usePlayerPhotos } from "@/lib/player-photos";
import { useMembership } from "@/lib/use-membership";

/**
 * Slika igrača lijevo od imena. Bez slike: inicijali. Urednik klikom dodaje ili mijenja sliku.
 * Sa hideEmpty posjetioci igrača bez slike ne vide ništa (urednik i dalje vidi krug za dodavanje slike).
 */
export function PlayerAvatar({
  name,
  className = "size-9",
  hideEmpty = false,
}: {
  name: string;
  className?: string;
  hideEmpty?: boolean;
}) {
  const { photoOf, refresh } = usePlayerPhotos();
  const m = useMembership();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const url = photoOf(name);
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      await uploadPlayerPhoto(name, file);
      await refresh();
    } catch {
      window.alert("Slika nije sačuvana. Provjeri da si prijavljen kao urednik.");
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  if (!url && hideEmpty && !m.isAdmin) return null;

  const face = url ? (
    <img src={url} alt={name} loading="lazy" className={`${className} shrink-0 rounded-full bg-muted object-cover`} />
  ) : (
    <span
      className={`${className} grid shrink-0 place-items-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );

  if (!m.isAdmin) return face;

  return (
    <button
      type="button"
      title={url ? "Promijeni sliku" : "Dodaj sliku"}
      onClick={() => input.current?.click()}
      disabled={busy}
      className="group/av relative shrink-0 rounded-full"
    >
      {face}
      <span className="absolute inset-0 grid place-items-center rounded-full bg-black/55 text-white opacity-0 transition group-hover/av:opacity-100">
        <Camera className="size-4" />
      </span>
      {busy && <span className="absolute inset-0 rounded-full bg-white/60" />}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
    </button>
  );
}
