import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Camera,
  ChevronDown,
  CalendarDays,
  Check,
  Crown,
  LogOut,
  MapPin,
  Plus,
  Trash2,
  Trophy,
  User,
} from "lucide-react";
import { useSeasons } from "@/components/ArchiveTable";
import { Avatar } from "@/components/Avatar";
import { FavClubForm } from "@/components/FavClubForm";
import { FavCrest } from "@/components/FavCrest";
import { StadiumMap } from "@/components/StadiumMap";
import { SavedList } from "@/components/SavedList";
import { CURRENT_SEASON } from "@/components/MemberBlur";
import { LockedPage } from "@/components/MemberLock";
import { LoadError } from "@/components/RouteFallbacks";
import { supabase } from "@/integrations/supabase/client";
import { useStaffBadges } from "@/lib/use-staff-badges";
import { displayClub, normClub, sameClub } from "@/lib/club-match";
import { formatDate } from "@/lib/content";
import { getCupMatches } from "@/lib/cupmatches.functions";
import { getEuroMatches, type EuroMatch } from "@/lib/euromatches.functions";
import { getStadiums } from "@/lib/groundhopping.functions";
import { getLeagueMatches } from "@/lib/leaguematches.functions";
import { getSeasonMatches } from "@/lib/seasonmatches.functions";
import { refreshMembership, useMembership } from "@/lib/use-membership";

type Dio = "profil" | "groundhopping" | "kasnije";

export const Route = createFileRoute("/moj-profil")({
  head: () => ({
    meta: [
      { title: "Moj profil — Korner BiH" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { dio?: Dio } => ({
    dio:
      s["dio"] === "groundhopping" || s["dio"] === "profil" || s["dio"] === "kasnije"
        ? (s["dio"] as Dio)
        : undefined,
  }),
  errorComponent: LoadError,
  component: MojProfil,
});

type Comp = "liga" | "kup" | "evropa";

type PickMatch = {
  round: number | null;
  match_date: string | null;
  home: string;
  away: string;
  score_home: number | null;
  score_away: number | null;
  grp: string | null;
  comp: Comp;
  /** Naziv kola za kup i Evropu (za ligu prazno) */
  round_label: string | null;
  /** Naslov grupe u popisu i njen redoslijed */
  gtitle: string;
  gorder: number;
};

type Hop = {
  id: string;
  season: string;
  round: number | null;
  match_date: string | null;
  home: string;
  away: string;
  score_home: number | null;
  score_away: number | null;
  comp?: string | null;
  round_label?: string | null;
};

const ns = (s: string) => s.replace(/[–—]/g, "-").trim();

const CUP_ORDER = ["Q1", "Q2", "1/32", "1/16", "1/8", "1/4", "1/2", "Finale"];
const CUP_TITLE: Record<string, string> = {
  Q1: "Q1",
  Q2: "Q2",
  "1/32": "1/32 finala",
  "1/16": "1/16 finala",
  "1/8": "1/8 finala",
  "1/4": "Četvrtfinale",
  "1/2": "Polufinale",
  Finale: "Finale",
};
const EURO_TITLE: Record<EuroMatch["competition"], string> = {
  LP: "Liga prvaka",
  LE: "Liga Evrope",
  KL: "Konferencijska liga",
  KPK: "Kup pobjednika kupova",
};
const COMP_RANK: Record<string, number> = { liga: 0, kup: 1, evropa: 2 };

function pair(s: string | null | undefined): [number, number] | null {
  const m = /^\s*(\d+)\s*[:\-–]\s*(\d+)/.exec(s ?? "");
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** Opis uz utakmicu: takmičenje, kolo i datum */
function metaOf(h: Hop): string {
  const c = h.comp === "kup" ? "Kup BiH" : h.comp === "evropa" ? "Evropa" : "";
  return [c, h.round_label ?? "", h.match_date ? formatDate(h.match_date) : ""]
    .filter(Boolean)
    .join(" · ");
}

// Tabela groundhopping nije u generisanim tipovima, pa je čitamo bez njih
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (name: string) => (supabase as unknown as { from: (t: string) => any }).from(name);
const table = () => db("groundhopping");

// Nadimak: 3 do 20 znakova, slova, brojevi, razmak, tačka, crtica, donja crta
const NICK_RE = /^[\p{L}\p{N}._ -]{3,20}$/u;

const keyOf = (
  season: string,
  m: {
    comp?: string | null;
    round_label?: string | null;
    round: number | null;
    match_date: string | null;
    home: string;
    away: string;
  },
) =>
  `${m.comp ?? "liga"}|${season}|${m.home}|${m.away}|${m.round ?? ""}|${m.round_label ?? ""}|${m.match_date ?? ""}`;

const score = (m: { score_home: number | null; score_away: number | null }) =>
  m.score_home == null || m.score_away == null ? "–" : `${m.score_home}:${m.score_away}`;

const utakmica = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? "utakmica"
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? "utakmice"
      : "utakmica";

function errText(err: { code?: string }) {
  return err.code === "42P01"
    ? "Groundhopping još nije uključen u bazi (nedostaje tabela)."
    : "Spremanje nije uspjelo. Pokušaj ponovo.";
}

function MojProfil() {
  const m = useMembership();
  const { dio } = Route.useSearch();
  if (m.loading) return <div className="min-h-[60vh]" />;
  if (!m.signedIn) return <LockedPage title="Moj profil" />;
  return (
    <Profile
      full={m.hasAccess}
      email={m.email}
      isAdmin={m.isAdmin}
      nick={m.nick}
      avatarUrl={m.avatarUrl}
      favClub={m.favClub}
      userId={m.userId}
      dio={m.hasAccess ? (dio ?? "profil") : "profil"}
    />
  );
}

/** Izreže sliku u kvadrat i smanji je na 256 px (JPEG), da bude mala i brza. */
async function toSquareJpeg(file: File, size = 256): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.85),
  );
}

/** Dodavanje, mijenjanje i uklanjanje slike profila */
function AvatarForm({
  userId,
  avatarUrl,
  name,
}: {
  userId: string;
  avatarUrl: string;
  name: string;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const path = `${userId}/avatar.jpg`;

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setNote(null);
    if (!file.type.startsWith("image/")) {
      setNote({ ok: false, text: "Izaberi sliku (JPG ili PNG)." });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setNote({ ok: false, text: "Slika je prevelika. Najviše 10 MB." });
      return;
    }
    setBusy(true);
    try {
      let blob: Blob;
      try {
        blob = await toSquareJpeg(file);
      } catch {
        setNote({ ok: false, text: "Ova vrsta slike nije podržana. Probaj JPG ili PNG." });
        return;
      }
      const up = await supabase.storage
        .from("avatars")
        .upload(path, blob, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
      if (up.error) {
        setNote({
          ok: false,
          text: "Slanje nije uspjelo. Provjeri da je u bazi uključeno spremište za slike.",
        });
        return;
      }
      const url = `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      const { error } = await db("profiles").upsert(
        { user_id: userId, avatar_url: url },
        { onConflict: "user_id" },
      );
      if (error) {
        setNote({ ok: false, text: "Slika je poslana, ali se nije spremila u profil." });
        return;
      }
      setNote({ ok: true, text: "Slika je sačuvana." });
      refreshMembership();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setNote(null);
    setBusy(true);
    await supabase.storage.from("avatars").remove([path]);
    const { error } = await db("profiles").upsert(
      { user_id: userId, avatar_url: null },
      { onConflict: "user_id" },
    );
    setBusy(false);
    if (error) {
      setNote({ ok: false, text: "Uklanjanje nije uspjelo. Pokušaj ponovo." });
      return;
    }
    setNote({ ok: true, text: "Slika je uklonjena." });
    refreshMembership();
  }

  return (
    <div className="max-w-md rounded-xl border border-border bg-surface p-5">
      <p className="font-display text-sm font-bold uppercase tracking-wide">Tvoja slika</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Slika se vidi uz tvoj nadimak. Automatski se izreže u kvadrat.
      </p>
      <div className="mt-4 flex items-center gap-4">
        <Avatar url={avatarUrl} name={name} className="size-20 text-2xl" />
        <div className="flex flex-wrap gap-2">
          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 ${
              busy ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <Camera className="size-4" />
            {busy ? "Šaljem…" : avatarUrl ? "Promijeni sliku" : "Dodaj sliku"}
            <input type="file" accept="image/*" className="hidden" onChange={onPick} />
          </label>
          {avatarUrl && (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={busy}
              className="rounded-md border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-60"
            >
              Ukloni
            </button>
          )}
        </div>
      </div>
      {note && (
        <p className={`mt-3 text-xs font-medium ${note.ok ? "text-primary" : "text-destructive"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}

/** Forma za izbor nadimka */
function NickForm({ userId, nick }: { userId: string; nick: string }) {
  const [value, setValue] = useState(nick);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setValue(nick);
  }, [nick]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setNote(null);
    const v = value.trim().replace(/\s+/g, " ");
    if (!NICK_RE.test(v)) {
      setNote({
        ok: false,
        text: "Nadimak mora imati 3 do 20 znakova: slova, brojeve, razmak, tačku, crticu ili donju crtu.",
      });
      return;
    }
    setBusy(true);
    const { error } = await db("profiles").upsert({ user_id: userId, nick: v }, { onConflict: "user_id" });
    setBusy(false);
    if (error) {
      setNote({
        ok: false,
        text:
          error.code === "23505"
            ? "Taj nadimak je već zauzet. Probaj drugi."
            : error.code === "42P01"
              ? "Nadimci još nisu uključeni u bazi (nedostaje tabela)."
              : "Spremanje nije uspjelo. Pokušaj ponovo.",
      });
      return;
    }
    setValue(v);
    setNote({ ok: true, text: "Nadimak je sačuvan." });
    refreshMembership();
  }

  return (
    <form onSubmit={save} className="max-w-md rounded-xl border border-border bg-surface p-5">
      <label htmlFor="nick" className="font-display text-sm font-bold uppercase tracking-wide">
        Tvoj nadimak
      </label>
      <p className="mt-1 text-xs text-muted-foreground">
        Tako ćeš se zvati na Korneru. Može biti ime, nadimak ili ime navijačke grupe.
      </p>
      <input
        id="nick"
        value={value}
        maxLength={20}
        onChange={(e) => setValue(e.target.value)}
        placeholder="npr. Brigata Rossa"
        className="mt-3 w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm"
      />
      {note && (
        <p className={`mt-2 text-xs font-medium ${note.ok ? "text-primary" : "text-destructive"}`}>
          {note.text}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="mt-3 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
      >
        {busy ? "Spremam…" : "Spremi nadimak"}
      </button>
    </form>
  );
}

type Tab = "stat" | "map" | "add" | "mine";

function Profile({
  full,
  email,
  isAdmin,
  nick,
  avatarUrl,
  favClub,
  userId,
  dio,
}: {
  full: boolean;
  email: string;
  isAdmin: boolean;
  nick: string;
  avatarUrl: string;
  favClub: string;
  userId: string;
  dio: Dio;
}) {
  const roleBadge = useStaffBadges()(userId);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { seasons } = useSeasons();
  const [tab, setTab] = useState<Tab | null>(null);
  const [comp, setComp] = useState<Comp>("liga");
  const [seasonSel, setSeasonSel] = useState(CURRENT_SEASON);
  const [club, setClub] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [openSeasons, setOpenSeasons] = useState<Set<string> | null>(null);

  const hopsQ = useQuery({
    queryKey: ["groundhopping", email],
    queryFn: async (): Promise<Hop[]> => {
      const { data, error } = await table().select("*").limit(5000);
      if (error) throw error;
      return (data ?? []) as Hop[];
    },
  });
  const { data: stadiumRows } = useQuery({
    queryKey: ["stadiums"],
    queryFn: () => getStadiums(),
  });

  const hops = useMemo(
    () =>
      [...(hopsQ.data ?? [])].sort((a, b) =>
        (b.match_date ?? "").localeCompare(a.match_date ?? "") || b.season.localeCompare(a.season),
      ),
    [hopsQ.data],
  );
  // Moje utakmice po sezonama (najnovija sezona prva, unutar sezone po takmičenju i kolima)
  const mineBySeason = useMemo(() => {
    const map = new Map<string, Hop[]>();
    for (const h of hops) map.set(h.season, [...(map.get(h.season) ?? []), h]);
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([s, list]): [string, Hop[]] => [
        s,
        [...list].sort(
          (a, b) =>
            (COMP_RANK[a.comp ?? "liga"] ?? 0) - (COMP_RANK[b.comp ?? "liga"] ?? 0) ||
            (a.round ?? 999) - (b.round ?? 999) ||
            (a.match_date ?? "").localeCompare(b.match_date ?? ""),
        ),
      ]);
  }, [hops]);
  const openSet = openSeasons ?? new Set(mineBySeason[0] ? [mineBySeason[0][0]] : []);
  const toggleSeason = (s: string) => {
    const n = new Set(openSet);
    if (n.has(s)) n.delete(s);
    else n.add(s);
    setOpenSeasons(n);
  };
  const savedByKey = useMemo(() => new Map(hops.map((h) => [keyOf(h.season, h), h])), [hops]);

  // Kup i Evropa se učitavaju tek kad se izabere to takmičenje
  const cupQ = useQuery({
    queryKey: ["cup-matches"],
    queryFn: () => getCupMatches(),
    enabled: comp === "kup",
  });
  const euroQ = useQuery({
    queryKey: ["euro-matches"],
    queryFn: () => getEuroMatches(),
    enabled: comp === "evropa",
  });

  const seasonOptions = useMemo(() => {
    if (comp === "liga") return [CURRENT_SEASON, ...seasons.filter((s) => s !== CURRENT_SEASON)];
    const raw: string[] =
      comp === "kup"
        ? (cupQ.data ?? []).map((m) => String(m.season))
        : (euroQ.data ?? []).map((m) => String(m.season));
    return [...new Set(raw.map(ns))].filter(Boolean).sort((x, y) => y.localeCompare(x));
  }, [comp, seasons, cupQ.data, euroQ.data]);
  const season = seasonOptions.includes(seasonSel) ? seasonSel : (seasonOptions[0] ?? "");

  const ligaQ = useQuery({
    queryKey: ["gh-matches", season],
    enabled: comp === "liga" && season !== "",
    queryFn: async (): Promise<PickMatch[]> => {
      const base = (r: {
        round: number | null;
        match_date: string | null;
        home: string;
        away: string;
        score_home: number | null;
        score_away: number | null;
        grp: string | null;
      }): PickMatch => ({
        round: r.round,
        match_date: r.match_date,
        home: r.home,
        away: r.away,
        score_home: r.score_home,
        score_away: r.score_away,
        grp: r.grp,
        comp: "liga",
        round_label: null,
        gtitle: r.round ? `${r.round}. kolo` : "Ostale utakmice",
        gorder: r.round || 9999,
      });
      if (season === CURRENT_SEASON) {
        const rows = await getLeagueMatches();
        return rows
          .filter((r) => r.score_home != null && r.score_away != null)
          .map((r) => base({ ...r, grp: null }));
      }
      const rows = await getSeasonMatches({ data: { season } });
      return rows.map((r) => base({ ...r, grp: r.grp ?? null }));
    },
  });

  const picker = useMemo((): PickMatch[] => {
    if (comp === "liga") return ligaQ.data ?? [];
    if (comp === "kup") {
      return (cupQ.data ?? [])
        .filter((m) => ns(m.season) === season && m.score_home != null && m.score_away != null)
        .map((m) => {
          const i = CUP_ORDER.indexOf(m.round);
          const t = CUP_TITLE[m.round] ?? m.round;
          return {
            round: null,
            match_date: m.match_date,
            home: m.home,
            away: m.away,
            score_home: m.score_home,
            score_away: m.score_away,
            grp: null,
            comp: "kup" as const,
            round_label: t,
            gtitle: t,
            gorder: i < 0 ? 50 : i,
          };
        });
    }
    // Evropa: svaki dvomeč se razdvaja na domaću i gostujuću utakmicu
    const out: PickMatch[] = [];
    for (const e of euroQ.data ?? []) {
      if (ns(e.season) !== season) continue;
      const label = `${EURO_TITLE[e.competition]} · ${e.round}`;
      const mk = (
        date: string | null,
        home: string,
        away: string,
        sh: number,
        sa: number,
      ): PickMatch => ({
        round: null,
        match_date: date,
        home,
        away,
        score_home: sh,
        score_away: sa,
        grp: null,
        comp: "evropa",
        round_label: label,
        gtitle: label,
        gorder: e.sort_order,
      });
      const h = pair(e.home);
      const a = pair(e.away);
      if (h) out.push(mk(e.home_date ?? null, e.club, e.opponent, h[0], h[1]));
      if (a) out.push(mk(e.away_date ?? null, e.opponent, e.club, a[1], a[0]));
    }
    return out;
  }, [comp, ligaQ.data, cupQ.data, euroQ.data, season]);
  const pickerLoading =
    comp === "liga" ? ligaQ.isLoading : comp === "kup" ? cupQ.isLoading : euroQ.isLoading;

  const active: Tab = tab ?? (hops.length > 0 ? "stat" : "add");

  // ---- Statistika ----
  const stats = useMemo(() => {
    const clubs = new Map<
      string,
      { name: string; seen: number; w: number; d: number; l: number; gf: number; ga: number }
    >();
    const stadiums = new Map<string, number>();
    const perSeason = new Map<string, number>();
    let goals = 0;

    const bump = (name: string, gf: number | null, ga: number | null) => {
      const k = normClub(name);
      const row = clubs.get(k) ?? { name: displayClub(name), seen: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
      row.seen += 1;
      if (gf != null && ga != null) {
        row.gf += gf;
        row.ga += ga;
        if (gf > ga) row.w += 1;
        else if (gf === ga) row.d += 1;
        else row.l += 1;
      }
      clubs.set(k, row);
    };

    for (const h of hops) {
      bump(h.home, h.score_home, h.score_away);
      bump(h.away, h.score_away, h.score_home);
      goals += (h.score_home ?? 0) + (h.score_away ?? 0);
      perSeason.set(h.season, (perSeason.get(h.season) ?? 0) + 1);
      const st = (stadiumRows ?? []).find((r) => sameClub(r.club, h.home))?.stadium;
      if (st) stadiums.set(st, (stadiums.get(st) ?? 0) + 1);
    }

    const byCount = <T extends { seen: number; name: string }>(a: T, b: T) =>
      b.seen - a.seen || a.name.localeCompare(b.name, "bs");
    return {
      clubs: [...clubs.values()].sort(byCount),
      stadiums: [...stadiums.entries()]
        .map(([name, seen]) => ({ name, seen }))
        .sort(byCount),
      seasons: [...perSeason.entries()].sort((a, b) => b[0].localeCompare(a[0])),
      goals,
    };
  }, [hops, stadiumRows]);

  // ---- Dodavanje / brisanje ----
  async function toggle(pm: PickMatch) {
    const k = keyOf(season, pm);
    const existing = savedByKey.get(k);
    setMsg("");
    setPending((p) => new Set(p).add(k));
    const res = existing
      ? await table().delete().eq("id", existing.id)
      : await table().insert({
          season,
          comp: pm.comp,
          round_label: pm.round_label,
          round: pm.round,
          match_date: pm.match_date,
          home: pm.home,
          away: pm.away,
          score_home: pm.score_home,
          score_away: pm.score_away,
        });
    setPending((p) => {
      const n = new Set(p);
      n.delete(k);
      return n;
    });
    if (res.error && res.error.code !== "23505") setMsg(errText(res.error));
    await qc.invalidateQueries({ queryKey: ["groundhopping"] });
  }

  async function removeHop(h: Hop) {
    setMsg("");
    const { error } = await table().delete().eq("id", h.id);
    if (error) setMsg(errText(error));
    await qc.invalidateQueries({ queryKey: ["groundhopping"] });
  }

  async function signOut() {
    await supabase.auth.signOut();
    void navigate({ to: "/" });
  }

  // ---- Lista za dodavanje ----
  const clubOptions = useMemo(() => {
    const set = new Map<string, string>();
    for (const x of picker) {
      set.set(normClub(x.home), displayClub(x.home));
      set.set(normClub(x.away), displayClub(x.away));
    }
    return [...set.values()].sort((a, b) => a.localeCompare(b, "bs"));
  }, [picker]);

  const rounds = useMemo(() => {
    const list = picker.filter((x) => !club || sameClub(x.home, club) || sameClub(x.away, club));
    const map = new Map<string, { title: string; order: number; matches: PickMatch[] }>();
    for (const x of list) {
      const g = map.get(x.gtitle) ?? { title: x.gtitle, order: x.gorder, matches: [] };
      g.matches.push(x);
      map.set(x.gtitle, g);
    }
    return [...map.values()]
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "bs"))
      .map((g) => ({
        title: g.title,
        matches: [...g.matches].sort((a, b) => (a.match_date ?? "").localeCompare(b.match_date ?? "")),
      }));
  }, [picker, club]);

  const shownName = nick || (email.split("@")[0] ?? "");
  const maxClub = stats.clubs[0]?.seen ?? 1;
  const maxStadium = stats.stadiums[0]?.seen ?? 1;

  const tabBtn = (id: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={`rounded-full px-2 py-2 text-center font-display text-xs font-semibold uppercase tracking-wide transition-colors sm:px-4 sm:text-sm ${
        active === id
          ? "bg-primary text-primary-foreground"
          : "border border-border bg-card hover:bg-muted"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      {/* Zaglavlje profila */}
      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-8 sm:py-10">
          <Avatar url={avatarUrl} name={shownName} className="size-16 text-2xl" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-xs uppercase tracking-[0.2em] text-primary">
              Moj profil
            </p>
            <p className="mt-1 flex items-center gap-2 font-display text-xl font-bold sm:text-2xl">
              <span className="break-all">{shownName}</span>
              {favClub && <FavCrest club={favClub} className="size-7" />}
            </p>
            <p className="break-all text-xs text-ink-foreground/60">{email}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-ink-foreground/75">
              <Crown className="size-4 text-primary" />
              {roleBadge || (isAdmin ? "Admin" : full ? "Korner član" : "Besplatan profil")}
            </p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-md border border-white/25 px-4 py-2 text-sm font-semibold hover:bg-white/10"
          >
            <LogOut className="size-4" /> Odjava
          </button>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Glavni izbor: Profil / Groundhopping / Za kasnije */}
        <nav className="-mx-4 flex gap-2 overflow-x-auto border-b-2 border-primary px-4 pb-3">
          <Link
            to="/moj-profil"
            search={{ dio: "profil" }}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 font-display text-xs font-semibold uppercase tracking-wide sm:gap-2 sm:px-4 sm:text-sm ${
              dio === "profil"
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-card hover:bg-muted"
            }`}
          >
            <User className="size-4" /> Profil
          </Link>
          {full && (
            <>
              <Link
                to="/moj-profil"
                search={{ dio: "groundhopping" }}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 font-display text-xs font-semibold uppercase tracking-wide sm:gap-2 sm:px-4 sm:text-sm ${
                  dio === "groundhopping"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card hover:bg-muted"
                }`}
              >
                <MapPin className="size-4" /> Groundhopping
              </Link>
              <Link
                to="/moj-profil"
                search={{ dio: "kasnije" }}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 font-display text-xs font-semibold uppercase tracking-wide sm:gap-2 sm:px-4 sm:text-sm ${
                  dio === "kasnije"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card hover:bg-muted"
                }`}
              >
                <Bookmark className="size-4" /> Za kasnije
              </Link>
            </>
          )}
        </nav>

        {dio === "profil" && (
          <section className="mt-6">
            <h1 className="font-display text-3xl font-bold uppercase">Moj profil</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {full
                ? "Ovdje biraš nadimak, sliku i svoj klub, a utakmice bilježiš u dijelu Groundhopping."
                : "Ovdje biraš nadimak, sliku i svoj klub. Komentarisati možeš kad potvrdimo tvoj profil."}
            </p>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <AvatarForm userId={userId} avatarUrl={avatarUrl} name={shownName} />
              <NickForm userId={userId} nick={nick} />
              <FavClubForm userId={userId} favClub={favClub} />
            </div>
          </section>
        )}

        {dio === "kasnije" && (
          <section className="mt-6">
            <h1 className="font-display text-3xl font-bold uppercase">Za kasnije</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Vijesti koje si sačuvao da ih pročitaš kasnije.
            </p>
            <SavedList />
          </section>
        )}

        {dio === "groundhopping" && (
          <>
            <h1 className="mt-6 font-display text-3xl font-bold uppercase">Groundhopping</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Bilježi utakmice koje si gledao uživo: liga, Kup BiH i evropska takmičenja. Izaberi
              takmičenje i sezonu, označi utakmice na kojima si bio, pa dobij statistiku: koje
              klubove si gledao, koliko puta i na kojim stadionima.
            </p>

        <div className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {tabBtn("stat", "Statistika")}
          {tabBtn("map", "Mapa")}
          {tabBtn("add", "Dodaj utakmice")}
          {tabBtn("mine", `Moje utakmice (${hops.length})`)}
        </div>

        {msg && (
          <p className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {msg}
          </p>
        )}
        {hopsQ.isError && (
          <p className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            Učitavanje nije uspjelo. Groundhopping možda još nije uključen u bazi.
          </p>
        )}

        {/* ---- Statistika ---- */}
        {active === "stat" && (
          <div className="mt-6">
            {hops.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <MapPin className="mx-auto size-8 text-primary" />
                <p className="mt-3 font-semibold">Još nema utakmica</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Dodaj prvu utakmicu na kojoj si bio i ovdje će se pojaviti statistika.
                </p>
                <button
                  type="button"
                  onClick={() => setTab("add")}
                  className="mt-4 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Dodaj utakmice
                </button>
              </div>
            ) : (
              <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
                <section>
                  <h2 className="flex items-center gap-2 border-b border-border pb-2 font-display text-lg font-bold uppercase">
                    <Trophy className="size-5 text-primary" /> Klubovi koje si gledao
                  </h2>
                  <table className="w-full text-xs tabular-nums sm:text-sm">
                    <thead>
                      <tr className="text-[11px] uppercase text-muted-foreground sm:text-xs">
                        <th className="py-2 text-left">Klub</th>
                        <th className="w-10 py-2 text-center">Puta</th>
                        <th className="w-16 py-2 text-center" title="Pobjede-Neriješeno-Izgubljeno">
                          P-N-I
                        </th>
                        <th className="w-12 py-2 text-center">Gol</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.clubs.map((c) => (
                        <tr key={c.name} className="border-t border-border">
                          <td className="py-2 pr-2">
                            <p className="font-semibold leading-tight">{c.name}</p>
                            <div className="mt-1 h-1.5 rounded-full bg-muted">
                              <div
                                className="h-1.5 rounded-full bg-primary"
                                style={{ width: `${(c.seen / maxClub) * 100}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-2 text-center font-bold text-primary">{c.seen}</td>
                          <td className="py-2 text-center">
                            {c.w}-{c.d}-{c.l}
                          </td>
                          <td className="py-2 text-center text-muted-foreground">
                            {c.gf}:{c.ga}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                <div className="space-y-8">
                  <section>
                    <h2 className="flex items-center gap-2 border-b border-border pb-2 font-display text-lg font-bold uppercase">
                      <MapPin className="size-5 text-primary" /> Stadioni
                    </h2>
                    {stats.stadiums.length === 0 ? (
                      <p className="mt-3 text-sm text-muted-foreground">
                        Za klubove koje si gledao još nemamo upisane stadione.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-3">
                        {stats.stadiums.map((s) => (
                          <li key={s.name}>
                            <div className="flex items-baseline justify-between gap-3 text-sm">
                              <span className="font-semibold">{s.name}</span>
                              <span className="font-bold tabular-nums text-primary">{s.seen}×</span>
                            </div>
                            <div className="mt-1 h-1.5 rounded-full bg-muted">
                              <div
                                className="h-1.5 rounded-full bg-primary"
                                style={{ width: `${(s.seen / maxStadium) * 100}%` }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section>
                    <h2 className="flex items-center gap-2 border-b border-border pb-2 font-display text-lg font-bold uppercase">
                      <CalendarDays className="size-5 text-primary" /> Po sezonama
                    </h2>
                    <ul className="mt-2 divide-y divide-border text-sm">
                      {stats.seasons.map(([s, n]) => (
                        <li key={s} className="flex justify-between py-2">
                          <span className="font-semibold">{s}</span>
                          <span className="tabular-nums text-muted-foreground">
                            {n} {utakmica(n)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---- Mapa stadiona ---- */}
        {active === "map" && (
          <div className="mt-6">
            {stats.stadiums.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <MapPin className="mx-auto size-8 text-primary" />
                <p className="mt-3 font-semibold">Mapa je prazna</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Dodaj utakmice na kojima si bio i stadioni će se pojaviti na mapi.
                </p>
                <button
                  type="button"
                  onClick={() => setTab("add")}
                  className="mt-4 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Dodaj utakmice
                </button>
              </div>
            ) : (
              <StadiumMap stadiums={stats.stadiums} />
            )}
          </div>
        )}

        {/* ---- Dodaj utakmice ---- */}
        {active === "add" && (
          <div className="mt-6">
            <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
              <label className="text-xs font-semibold uppercase text-muted-foreground">
                Takmičenje
                <select
                  value={comp}
                  onChange={(e) => {
                    setComp(e.target.value as Comp);
                    setClub("");
                  }}
                  className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold normal-case text-foreground"
                >
                  <option value="liga">Liga</option>
                  <option value="kup">Kup BiH</option>
                  <option value="evropa">Evropa</option>
                </select>
              </label>
              <label className="text-xs font-semibold uppercase text-muted-foreground">
                Sezona
                <select
                  value={season}
                  onChange={(e) => {
                    setSeasonSel(e.target.value);
                    setClub("");
                  }}
                  className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold normal-case text-foreground"
                >
                  {seasonOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="col-span-2 text-xs font-semibold uppercase text-muted-foreground sm:col-span-1">
                Klub
                <select
                  value={club}
                  onChange={(e) => setClub(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold normal-case text-foreground"
                >
                  <option value="">Svi klubovi</option>
                  {clubOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {pickerLoading ? (
              <p className="mt-6 text-sm text-muted-foreground">Učitavam utakmice…</p>
            ) : rounds.length === 0 ? (
              <p className="mt-6 border-y border-border py-8 text-sm text-muted-foreground">
                Nema utakmica za ovaj izbor.
              </p>
            ) : (
              <div className="mt-4 space-y-6">
                {rounds.map((r) => (
                  <section key={r.title}>
                    <h3 className="rounded-md bg-surface px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wide">
                      {r.title}
                    </h3>
                    <ul className="divide-y divide-border">
                      {r.matches.map((x) => {
                        const k = keyOf(season, x);
                        const saved = savedByKey.has(k);
                        const busy = pending.has(k);
                        return (
                          <li key={k} className="flex items-center gap-3 py-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold leading-snug">
                                {x.home}{" "}
                                <span className="tabular-nums text-primary">{score(x)}</span>{" "}
                                {x.away}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {x.match_date ? formatDate(x.match_date) : ""}
                                {x.grp ? ` · ${x.grp}` : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void toggle(x)}
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                                saved
                                  ? "bg-primary text-primary-foreground"
                                  : "border border-border hover:bg-muted"
                              }`}
                            >
                              {saved ? (
                                <>
                                  <Check className="size-3.5" /> Bio sam
                                </>
                              ) : (
                                <>
                                  <Plus className="size-3.5" /> Bio sam
                                </>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ---- Moje utakmice (po sezonama) ---- */}
        {active === "mine" && (
          <div className="mt-6">
            {hops.length === 0 ? (
              <p className="border-y border-border py-8 text-sm text-muted-foreground">
                Još nisi dodao nijednu utakmicu.
              </p>
            ) : (
              <div className="space-y-3">
                {mineBySeason.map(([s, list]) => {
                  const isOpen = openSet.has(s);
                  return (
                    <section key={s} className="overflow-hidden rounded-xl border border-border">
                      <button
                        type="button"
                        onClick={() => toggleSeason(s)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center gap-3 bg-surface px-4 py-3 text-left"
                      >
                        <CalendarDays className="size-4 shrink-0 text-primary" />
                        <span className="font-display text-base font-bold">{s}</span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {list.length} {utakmica(list.length)}
                        </span>
                        <ChevronDown
                          className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <table className="w-full text-xs sm:text-sm">
                          <thead>
                            <tr className="border-t border-border text-[11px] uppercase text-muted-foreground sm:text-xs">
                              <th className="w-10 px-3 py-2 text-center">Kolo</th>
                              <th className="py-2 text-left">Utakmica</th>
                              <th className="w-12 py-2 text-center">Rez.</th>
                              <th className="w-10 py-2" />
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((h) => (
                              <tr key={h.id} className="border-t border-border">
                                <td className="px-3 py-2.5 text-center tabular-nums text-muted-foreground">
                                  {h.round ?? "–"}
                                </td>
                                <td className="py-2.5 pr-2">
                                  <p className="font-semibold leading-snug">
                                    {h.home} – {h.away}
                                  </p>
                                  {metaOf(h) && (
                                    <p className="text-[11px] text-muted-foreground sm:text-xs">
                                      {metaOf(h)}
                                    </p>
                                  )}
                                </td>
                                <td className="py-2.5 text-center font-bold tabular-nums text-primary">
                                  {score(h)}
                                </td>
                                <td className="py-2.5 pr-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => void removeHop(h)}
                                    aria-label="Ukloni utakmicu"
                                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
