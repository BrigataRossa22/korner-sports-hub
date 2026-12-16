/**
 * Pretvara naslov u adresu stranice: "Košarkaši BiH slavili" -> "kosarkasi-bih-slavili".
 * Predugačak naslov se skraćuje na kraju cijele riječi (nikad usred riječi).
 */
const MAX_SLUG = 80;

export function slugify(value: string): string {
  const full = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[čć]/g, "c")
    .replace(/ž/g, "z")
    .replace(/š/g, "s")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (full.length <= MAX_SLUG) return full;
  const cut = full.slice(0, MAX_SLUG + 1);
  // Ako je rez pao na kraj riječi (sljedeći znak je "-"), uzmi sve do tu; inače vrati se na zadnju crtu.
  const end = cut.endsWith("-") ? MAX_SLUG : cut.lastIndexOf("-");
  return (end > 20 ? cut.slice(0, end) : full.slice(0, MAX_SLUG)).replace(/-+$/g, "");
}
