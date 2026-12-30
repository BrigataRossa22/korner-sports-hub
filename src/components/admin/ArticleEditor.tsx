import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Heading2,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Plus,
  TextQuote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  deleteManagedArticle,
  saveManagedArticle,
  uploadArticleImage,
  type AdminArticle,
} from "@/lib/admin.functions";
import type { Category } from "@/lib/content.functions";
import { categoryLabels } from "@/lib/content";

const CATEGORIES = Object.keys(categoryLabels) as Category[];

function swapItems(list: string[], a: number, b: number): string[] {
  const first = list[a];
  const second = list[b];
  if (first === undefined || second === undefined) return list;
  const next = [...list];
  next[a] = second;
  next[b] = first;
  return next;
}

/** Slika u tekstu se čuva kao poseban red: [[slika:putanja|potpis]] */
function parseImage(block: string): { path: string; caption: string } | null {
  const m = block.trim().match(/^\[\[slika:([^\]|]+)(?:\|([^\]]*))?\]\]$/);
  return m ? { path: m[1] ?? "", caption: (m[2] ?? "").trim() } : null;
}

function makeImage(path: string, caption: string): string {
  const clean = caption.replace(/[\[\]|]/g, " ").trim();
  return `[[slika:${path}${clean ? `|${clean}` : ""}]]`;
}

/** Zvjezdice oko teksta = debelo (**tekst**), red koji počinje sa "## " = velika rubrika */
const HEADING = "## ";
/** Red koji počinje sa "> " = istaknuta kutija; redovi sa "- " = lista; "1. " = numerirana lista */
const BOX = "> ";

/** Strijelci kluba iz Kornera: [[strijelci:sezona|klub]] */
function parseScorers(block: string): { season: string; club: string } | null {
  const m = block.trim().match(/^\[\[strijelci:([^\]|]*)\|([^\]]*)\]\]$/);
  return m ? { season: (m[1] ?? "").trim(), club: (m[2] ?? "").trim() } : null;
}

function makeScorers(season: string, club: string): string {
  const clean = (v: string) => v.replace(/[\[\]|]/g, " ");
  return `[[strijelci:${clean(season)}|${clean(club)}]]`;
}

export function ArticleEditor({ initial = null }: { initial?: AdminArticle | null }) {
  const navigate = useNavigate();
  const save = useServerFn(saveManagedArticle);
  const upload = useServerFn(uploadArticleImage);
  const remove = useServerFn(deleteManagedArticle);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [kicker, setKicker] = useState(initial?.kicker ?? "");
  const [lead, setLead] = useState(initial?.lead ?? "");
  const FOTO_RE = /^\[\[foto:([^\]]*)\]\]$/;
  const [photoCredit, setPhotoCredit] = useState(
    (initial?.body ?? []).map((b) => b.trim().match(FOTO_RE)?.[1]?.trim()).find((c) => c) ?? "",
  );
  // Galerija na početku vijesti: [[galerija:putanja1|putanja2|...]]
  const GALLERY_RE = /^\[\[galerija:([^\]]*)\]\]$/;
  const [gallery, setGallery] = useState<string[]>(
    (initial?.body ?? [])
      .flatMap((b) => (b.trim().match(GALLERY_RE)?.[1] ?? "").split("|"))
      .map((x) => x.trim())
      .filter(Boolean),
  );
  const initialBody = (initial?.body ?? []).filter(
    (b) => !FOTO_RE.test(b.trim()) && !GALLERY_RE.test(b.trim()),
  );
  // Gdje ide galerija: 0 = odmah ispod glavne slike, k = poslije k-tog bloka teksta
  const [galleryAfter, setGalleryAfter] = useState<number>(() => {
    let count = 0;
    for (const b of initial?.body ?? []) {
      const t = b.trim();
      if (FOTO_RE.test(t)) continue;
      if (GALLERY_RE.test(t)) return count;
      count++;
    }
    return 0;
  });
  const [body, setBody] = useState<string[]>(initialBody.length ? initialBody : [""]);
  const [category, setCategory] = useState<Category>(initial?.category ?? "fudbal");
  const [author, setAuthor] = useState(initial?.author ?? "Korner redakcija");
  const [comments, setComments] = useState(String(initial?.comments ?? 0));
  const [imagePath, setImagePath] = useState<string | null>(initial?.imagePath ?? null);
  const [isPublished, setIsPublished] = useState(initial?.isPublished ?? false);
  const [isHeadline, setIsHeadline] = useState(initial?.isHeadline ?? false);
  const [isFeatured, setIsFeatured] = useState(initial?.isFeatured ?? false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bodyFileRef = useRef<HTMLInputElement>(null);
  const insertAfter = useRef<number | null>(null);
  const [bodyUploading, setBodyUploading] = useState(false);
  const galleryFileRef = useRef<HTMLInputElement>(null);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const areaRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});

  function updateParagraph(index: number, value: string, selStart?: number, selEnd?: number) {
    setBody((prev) => prev.map((p, i) => (i === index ? value : p)));
    if (selStart !== undefined) {
      setTimeout(() => {
        const el = areaRefs.current[index];
        if (el) {
          el.focus();
          el.setSelectionRange(selStart, selEnd ?? selStart);
        }
      }, 0);
    }
  }

  // Debelo: označeni tekst se okruži sa ** (ponovni klik skida debljinu)
  function toggleBold(index: number) {
    const el = areaRefs.current[index];
    const text = body[index] ?? "";
    const a = el?.selectionStart ?? text.length;
    const b = el?.selectionEnd ?? text.length;
    const sel = text.slice(a, b);
    if (sel.length >= 4 && sel.startsWith("**") && sel.endsWith("**")) {
      const inner = sel.slice(2, -2);
      updateParagraph(index, text.slice(0, a) + inner + text.slice(b), a, a + inner.length);
    } else if (text.slice(a - 2, a) === "**" && text.slice(b, b + 2) === "**" && a !== b) {
      updateParagraph(index, text.slice(0, a - 2) + sel + text.slice(b + 2), a - 2, b - 2);
    } else {
      updateParagraph(index, text.slice(0, a) + "**" + sel + "**" + text.slice(b), a + 2, b + 2);
    }
  }

  // Kurziv: označeni tekst se okruži jednom zvjezdicom (ponovni klik skida kurziv)
  function toggleItalic(index: number) {
    const el = areaRefs.current[index];
    const text = body[index] ?? "";
    const a = el?.selectionStart ?? text.length;
    const b = el?.selectionEnd ?? text.length;
    const sel = text.slice(a, b);
    if (sel.length >= 3 && sel.startsWith("*") && !sel.startsWith("**") && sel.endsWith("*") && !sel.endsWith("**")) {
      const inner = sel.slice(1, -1);
      updateParagraph(index, text.slice(0, a) + inner + text.slice(b), a, a + inner.length);
    } else if (
      a !== b &&
      text[a - 1] === "*" &&
      text[a - 2] !== "*" &&
      text[b] === "*" &&
      text[b + 1] !== "*"
    ) {
      updateParagraph(index, text.slice(0, a - 1) + sel + text.slice(b + 1), a - 1, b - 1);
    } else {
      updateParagraph(index, text.slice(0, a) + "*" + sel + "*" + text.slice(b), a + 1, b + 1);
    }
  }

  // Link: označi tekst pa klikni, upiši adresu. Postaje [tekst](adresa)
  function addLink(index: number) {
    const el = areaRefs.current[index];
    const text = body[index] ?? "";
    const a = el?.selectionStart ?? text.length;
    const b = el?.selectionEnd ?? text.length;
    let label = text.slice(a, b);
    if (!label) {
      label = window.prompt("Tekst koji će biti link (npr. ovdje):", "") ?? "";
      if (!label.trim()) return;
    }
    let url = (window.prompt("Adresa linka (npr. https://www.klix.ba):", "https://") ?? "").trim();
    if (!url || url === "https://") return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    url = url.replace(/[()\s]/g, "");
    const link = `[${label.replace(/[\[\]]/g, "")}](${url})`;
    updateParagraph(index, text.slice(0, a) + link + text.slice(b), a, a + link.length);
  }

  // Kutija: cijeli paragraf se prikazuje u istaknutoj kutiji (ponovni klik je skida)
  function toggleBox(index: number) {
    const text = body[index] ?? "";
    updateParagraph(
      index,
      text.startsWith(BOX)
        ? text
            .split("\n")
            .map((l) => l.replace(/^>\s?/, ""))
            .join("\n")
        : BOX + text,
    );
  }

  // Liste: radi na označenim redovima (ili na redu u kojem je kursor). Običan tekst, naslovi i liste
  // mogu stajati jedno ispod drugog u istom bloku. Ponovni klik skida listu.
  function toggleList(index: number, kind: "bullet" | "number") {
    const el = areaRefs.current[index];
    const text = body[index] ?? "";
    const a = el?.selectionStart ?? text.length;
    const b = el?.selectionEnd ?? text.length;
    const from = text.lastIndexOf("\n", a - 1) + 1;
    let to = text.indexOf("\n", b);
    if (to === -1) to = text.length;
    const lines = text.slice(from, to).split("\n");
    const mark = kind === "bullet" ? /^\s*[-•]\s+/ : /^\s*\d+[.)]\s+/;
    const filled = lines.filter((l) => l.trim() !== "");
    let out: string;
    if (filled.length === 0) {
      out = kind === "bullet" ? "- " : "1. ";
    } else {
      const allOn = filled.every((l) => mark.test(l));
      let n = 0;
      out = lines
        .map((l) => {
          if (l.trim() === "") return l;
          const plain = l.replace(/^\s*([-•]|\d+[.)])\s+/, "");
          if (allOn) return plain;
          n++;
          return kind === "bullet" ? `- ${plain}` : `${n}. ${plain}`;
        })
        .join("\n");
    }
    updateParagraph(index, text.slice(0, from) + out + text.slice(to), from, from + out.length);
  }

  // Enter u listi: automatski nova stavka (prazna stavka + Enter završava listu)
  function handleListEnter(e: React.KeyboardEvent<HTMLTextAreaElement>, index: number) {
    if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey) return false;
    const el = e.currentTarget;
    const text = body[index] ?? "";
    const pos = el.selectionStart;
    if (pos !== el.selectionEnd) return false;
    const lineStart = text.lastIndexOf("\n", pos - 1) + 1;
    const line = text.slice(lineStart, pos);
    const m = line.match(/^(\s*)(?:([-•])|(\d+)[.)])\s+(.*)$/);
    if (!m) return false;
    e.preventDefault();
    if ((m[4] ?? "").trim() === "") {
      // prazna stavka: ukloni oznaku i završi listu
      updateParagraph(index, text.slice(0, lineStart) + text.slice(pos), lineStart);
      return true;
    }
    const prefix = m[2] ? `${m[1] ?? ""}- ` : `${m[1] ?? ""}${Number(m[3]) + 1}. `;
    const insert = `\n${prefix}`;
    updateParagraph(index, text.slice(0, pos) + insert + text.slice(pos), pos + insert.length);
    return true;
  }

  // Velika rubrika: cijeli paragraf postaje naslov (ponovni klik ga vraća u običan tekst)
  function toggleHeading(index: number) {
    const text = body[index] ?? "";
    updateParagraph(index, text.startsWith(HEADING) ? text.slice(HEADING.length) : HEADING + text);
  }

  async function readBase64(file: File): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = () => reject(new Error("Čitanje fajla nije uspjelo."));
      reader.readAsDataURL(file);
    });
  }

  // Slike u tekstu: može se izabrati više odjednom, ubacuju se ispod izabranog mjesta (ili na kraj)
  async function handleBodyFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []) as File[];
    event.target.value = "";
    if (files.length === 0) return;

    setBodyUploading(true);
    const added: string[] = [];
    try {
      for (const file of files) {
        const base64 = await readBase64(file);
        const result = await upload({
          data: { fileName: file.name, contentType: file.type, base64 },
        });
        added.push(makeImage(result.path, ""));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Slanje slike nije uspjelo.");
    } finally {
      setBodyUploading(false);
    }

    if (added.length > 0) {
      const at = insertAfter.current;
      setBody((prev) => {
        const pos = at === null ? prev.length : at + 1;
        return [...prev.slice(0, pos), ...added, ...prev.slice(pos)];
      });
      toast.success(added.length === 1 ? "Slika je dodana." : `Dodano slika: ${added.length}.`);
    }
    insertAfter.current = null;
  }

  // Galerija: može se izabrati više slika odjednom (npr. 10), dodaju se na kraj galerije
  async function handleGalleryFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []) as File[];
    event.target.value = "";
    if (files.length === 0) return;

    setGalleryUploading(true);
    const added: string[] = [];
    try {
      for (const file of files) {
        const base64 = await readBase64(file);
        const result = await upload({
          data: { fileName: file.name, contentType: file.type, base64 },
        });
        added.push(result.path);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Slanje slike nije uspjelo.");
    } finally {
      setGalleryUploading(false);
    }
    if (added.length > 0) {
      setGallery((prev) => [...prev, ...added]);
      toast.success(added.length === 1 ? "Slika je dodana u galeriju." : `U galeriju dodano slika: ${added.length}.`);
    }
  }

  function moveGallery(from: number, to: number) {
    setGallery((prev) => (to < 0 || to >= prev.length ? prev : swapItems(prev, from, to)));
  }

  // Slike koje su već u tekstu prebaci u galeriju na početku
  function moveTextImagesToGallery() {
    const paths = body.map((b) => parseImage(b)?.path).filter((x): x is string => !!x);
    if (paths.length === 0) return;
    setGallery((prev) => [...prev, ...paths]);
    setBody((prev) => {
      const rest = prev.filter((b) => !parseImage(b));
      return rest.length ? rest : [""];
    });
    toast.success(`U galeriju prebačeno slika: ${paths.length}.`);
  }

  function pickBodyImages(after: number | null) {
    insertAfter.current = after;
    bodyFileRef.current?.click();
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(new Error("Čitanje fajla nije uspjelo."));
        reader.readAsDataURL(file);
      });

      const result = await upload({
        data: { fileName: file.name, contentType: file.type, base64 },
      });
      setImagePath(result.path);
      toast.success("Slika je poslana.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Slanje slike nije uspjelo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setBusy(true);
    try {
      const result = await save({
        data: {
          id: initial?.id ?? null,
          slug,
          title,
          kicker,
          lead,
          body: [
            ...(photoCredit.trim() ? [`[[foto:${photoCredit.replace(/[\[\]]/g, " ").trim()}]]`] : []),
            ...(() => {
              const out = [...body];
              if (gallery.length > 0) {
                out.splice(Math.min(galleryAfter, out.length), 0, `[[galerija:${gallery.join("|")}]]`);
              }
              return out;
            })(),
          ],
          category,
          imagePath,
          author,
          comments: Number(comments) || 0,
          isPublished,
          isHeadline,
          isFeatured,
        },
      });
      toast.success(initial ? "Vijest je sačuvana." : "Vijest je dodana.");
      if (!initial) navigate({ to: "/admin/$id", params: { id: result.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Čuvanje nije uspjelo.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!initial) return;
    if (!window.confirm("Obrisati ovu vijest? Ovome nema povratka.")) return;
    setBusy(true);
    try {
      await remove({ data: { id: initial.id } });
      toast.success("Vijest je obrisana.");
      navigate({ to: "/admin" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Brisanje nije uspjelo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="space-y-2">
            <Label htmlFor="title">Naslov</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Npr. Selektor najavio sastav za Švedsku"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="kicker">Oznaka iznad naslova</Label>
              <Input
                id="kicker"
                value={kicker}
                onChange={(e) => setKicker(e.target.value)}
                placeholder="Npr. Fudbal · Reprezentacija"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Adresa (opciono)</Label>
              <Input
                id="slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto iz naslova"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="lead">Uvodnik</Label>
            <Textarea
              id="lead"
              rows={3}
              value={lead}
              onChange={(e) => setLead(e.target.value)}
              placeholder="Jedna do dvije rečenice koje se vide na naslovnici."
            />
          </div>

          <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
            <Label>Galerija</Label>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Gdje se prikazuje:</span>
              <select
                value={Math.min(galleryAfter, body.length)}
                onChange={(e) => setGalleryAfter(Number(e.target.value))}
                className="h-9 max-w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value={0}>Odmah ispod glavne slike</option>
                {body.map((b, i) => {
                  const t = b.replace(/^(##|>)\s*/, "").replace(/\[\[(\w+):.*$/, "[$1]").replace(/\s+/g, " ").trim();
                  return (
                    <option key={i} value={i + 1}>
                      Poslije bloka {i + 1}: {t.slice(0, 40) || "(prazno)"}
                      {t.length > 40 ? "…" : ""}
                    </option>
                  );
                })}
              </select>
            </div>
            {gallery.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Još nema slika. Izaberi više slika odjednom, pa ih poredaj strelicama.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {gallery.map((path, i) => (
                  <div key={`${path}-${i}`} className="overflow-hidden rounded-md border border-border bg-card">
                    <div className="relative">
                      <img
                        src={`/api/public/slike/${path}`}
                        alt=""
                        className="aspect-[4/3] w-full object-cover"
                      />
                      <span className="absolute left-1 top-1 rounded bg-black/65 px-1.5 py-0.5 text-xs font-semibold text-white">
                        {i + 1}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Pomjeri ranije"
                        disabled={i === 0}
                        onClick={() => moveGallery(i, i - 1)}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Pomjeri kasnije"
                        disabled={i === gallery.length - 1}
                        onClick={() => moveGallery(i, i + 1)}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Ukloni iz galerije"
                        onClick={() => setGallery((prev) => prev.filter((_, idx) => idx !== i))}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <input
              ref={galleryFileRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleGalleryFiles}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={galleryUploading}
                onClick={() => galleryFileRef.current?.click()}
              >
                <ImagePlus className="size-4" />{" "}
                {galleryUploading ? "Šaljem slike..." : "Dodaj slike u galeriju"}
              </Button>
              {body.some((b) => parseImage(b)) && (
                <Button type="button" variant="outline" size="sm" onClick={moveTextImagesToGallery}>
                  Prebaci slike iz teksta u galeriju
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <Label>Sadržaj</Label>
            {body.map((paragraph, index) => {
              const img = parseImage(paragraph);
              const sc = parseScorers(paragraph);
              return (
                <div key={index} className="flex gap-2">
                  {sc ? (
                    <div className="min-w-0 flex-1 space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Strijelci iz Kornera (pojavljuju se automatski u vijesti)
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          value={sc.club}
                          onChange={(e) => updateParagraph(index, makeScorers(sc.season, e.target.value))}
                          placeholder="Klub, npr. Sarajevo"
                        />
                        <Input
                          value={sc.season}
                          onChange={(e) => updateParagraph(index, makeScorers(e.target.value, sc.club))}
                          placeholder="Sezona, npr. 2026-27"
                        />
                      </div>
                    </div>
                  ) : img ? (
                    <div className="min-w-0 flex-1 space-y-2 rounded-md border border-border p-2">
                      <img
                        src={`/api/public/slike/${img.path}`}
                        alt="Slika u tekstu"
                        className="max-h-64 w-full rounded-md object-cover"
                      />
                      <Input
                        value={img.caption}
                        onChange={(e) =>
                          setBody((prev) =>
                            prev.map((p, i) => (i === index ? makeImage(img.path, e.target.value) : p)),
                          )
                        }
                        placeholder="Potpis ispod slike (opciono)"
                      />
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 font-bold"
                          title="Debelo (Ctrl+B): označi tekst pa klikni"
                          onClick={() => toggleBold(index)}
                        >
                          <Bold className="size-3.5" /> B
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 italic"
                          title="Kurziv (Ctrl+I): označi tekst pa klikni"
                          onClick={() => toggleItalic(index)}
                        >
                          <Italic className="size-3.5" /> I
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2"
                          title="Link (Ctrl+K): označi tekst pa klikni i upiši adresu"
                          onClick={() => addLink(index)}
                        >
                          <LinkIcon className="size-3.5" /> Link
                        </Button>
                        <Button
                          type="button"
                          variant={paragraph.startsWith(BOX) ? "default" : "outline"}
                          size="sm"
                          className="h-7 gap-1 px-2"
                          title="Istaknuta kutija"
                          onClick={() => toggleBox(index)}
                        >
                          <TextQuote className="size-3.5" /> Kutija
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2"
                          title="Lista s tačkama: označi redove (ili stani u red) pa klikni"
                          onClick={() => toggleList(index, "bullet")}
                        >
                          <List className="size-3.5" /> Tačke
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2"
                          title="Numerirana lista: označi redove (ili stani u red) pa klikni"
                          onClick={() => toggleList(index, "number")}
                        >
                          <ListOrdered className="size-3.5" /> 1. 2. 3.
                        </Button>
                        <Button
                          type="button"
                          variant={paragraph.startsWith(HEADING) ? "default" : "outline"}
                          size="sm"
                          className="h-7 gap-1 px-2"
                          title="Velika rubrika (naslov u tekstu)"
                          onClick={() => toggleHeading(index)}
                        >
                          <Heading2 className="size-3.5" /> Rubrika
                        </Button>
                      </div>
                      <Textarea
                        ref={(el) => {
                          areaRefs.current[index] = el;
                        }}
                        rows={paragraph.startsWith(HEADING) ? 2 : 4}
                        className={paragraph.startsWith(HEADING) ? "text-lg font-bold" : ""}
                        value={paragraph}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
                            e.preventDefault();
                            toggleBold(index);
                          } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
                            e.preventDefault();
                            toggleItalic(index);
                          } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                            e.preventDefault();
                            addLink(index);
                          } else {
                            handleListEnter(e, index);
                          }
                        }}
                        onChange={(e) => updateParagraph(index, e.target.value)}
                        placeholder="Paragraf..."
                      />
                    </div>
                  )}
                  <div className="flex shrink-0 flex-col gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Pomjeri gore"
                      disabled={index === 0}
                      onClick={() => setBody((prev) => swapItems(prev, index - 1, index))}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Pomjeri dolje"
                      disabled={index === body.length - 1}
                      onClick={() => setBody((prev) => swapItems(prev, index + 1, index))}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Dodaj slike ispod"
                      title="Dodaj slike ispod"
                      disabled={bodyUploading}
                      onClick={() => pickBodyImages(index)}
                    >
                      <ImagePlus className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Obriši"
                      disabled={body.length === 1}
                      onClick={() => setBody((prev) => prev.filter((_, i) => i !== index))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
            <input
              ref={bodyFileRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleBodyFiles}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBody((prev) => [...prev, ""])}
              >
                <Plus className="size-4" /> Dodaj paragraf
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBody((prev) => [...prev, makeScorers("2026-27", "")])}
              >
                <Plus className="size-4" /> Dodaj strijelce kluba
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={bodyUploading}
                onClick={() => pickBodyImages(null)}
              >
                <ImagePlus className="size-4" /> {bodyUploading ? "Šaljem..." : "Dodaj slike"}
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div className="space-y-2">
              <Label>Kategorija</Label>
              <Select value={category} onValueChange={(value) => setCategory(value as Category)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((key) => (
                    <SelectItem key={key} value={key}>
                      {categoryLabels[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="author">Autor</Label>
              <Input
                id="author"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Ime koje se prikazuje ispod naslova"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="comments">Broj komentara</Label>
              <Input
                id="comments"
                type="number"
                min={0}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-card p-5">
            <Label>Fotografija</Label>
            <div className="space-y-1">
              <Input
                value={photoCredit}
                onChange={(e) => setPhotoCredit(e.target.value)}
                placeholder="Potpis, npr. Foto: Klix (prazno = Foto: Korner BiH)"
              />
            </div>
            {imagePath ? (
              <div className="relative">
                <img
                  src={`/api/public/slike/${imagePath}`}
                  alt="Pregled fotografije"
                  className="aspect-video w-full rounded-md object-cover"
                />
                <button
                  type="button"
                  aria-label="Ukloni fotografiju"
                  onClick={() => setImagePath(null)}
                  className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                Nema fotografije
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFile}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="size-4" /> {uploading ? "Šaljem..." : "Izaberi sliku"}
            </Button>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Objavljeno</p>
                <p className="text-xs text-muted-foreground">Vidljivo na sajtu</p>
              </div>
              <Switch checked={isPublished} onCheckedChange={setIsPublished} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Glavna vijest</p>
                <p className="text-xs text-muted-foreground">Velika slika na vrhu</p>
              </div>
              <Switch checked={isHeadline} onCheckedChange={setIsHeadline} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Istaknuto</p>
                <p className="text-xs text-muted-foreground">Manje pločice ispod</p>
              </div>
              <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
            </div>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 py-3 backdrop-blur">
        <Button onClick={handleSave} disabled={busy}>
          {busy ? "Čuva se..." : "Sačuvaj"}
        </Button>
        <Button variant="outline" onClick={() => navigate({ to: "/admin" })} disabled={busy}>
          Nazad na listu
        </Button>
        {initial && (
          <Button
            variant="ghost"
            className="ml-auto text-destructive hover:text-destructive"
            onClick={handleDelete}
            disabled={busy}
          >
            <Trash2 className="size-4" /> Obriši
          </Button>
        )}
      </div>
    </div>
  );
}
