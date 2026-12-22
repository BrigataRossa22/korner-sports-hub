import { Fragment, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { LoadError } from "@/components/RouteFallbacks";
import { TableSkeleton } from "@/components/TableSkeleton";
import { displayClub, normClub, sameClub } from "@/lib/club-match";
import { getPlayerGoals, type PlayerGoal } from "@/lib/playergoals.functions";
import { supabase } from "@/integrations/supabase/client";
import { useClubCrest } from "@/lib/use-club-crest";
import { useMembership } from "@/lib/use-membership";

export const Route = createFileRoute("/igrac/$name")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.name} — golovi i asistencije — Korner BiH` },
      { name: "description", content: `Golovi i statistika igrača ${params.name} u ligi i kupu BiH.` },
    ],
  }),
  errorComponent: LoadError,
  component: Igrac,
});

// Isti klub pod više naziva ("HŠK Zrinjski", "Zrinjski Mostar") ispiši jednom, potpunijim imenom
function mergeTeams(teams: Iterable<string>): string[] {
  const groups: string[][] = [];
  for (const t of teams) {
    const g = groups.find((x) => x.some((y) => sameClub(y, t)));
    if (g) g.push(t);
    else groups.push([t]);
  }
  return groups
    .map((g) => {
      const best = [...g].sort(
        (a, b) => normClub(b).length - normClub(a).length || a.length - b.length,
      )[0]!;
      return best;
    });
}

type Info = {
  name: string;
  birth_date: string | null;
  birth_place: string | null;
  nationality: string | null;
  position: string | null;
};

// Zastave: kod države za flagcdn.com. Ključ je naziv države bez kvačica, malim slovima.
const COUNTRY_CODES: Record<string, string> = {
  "bosna i hercegovina": "ba",
  bih: "ba",
  bosna: "ba",
  "bosnia and herzegovina": "ba",
  srbija: "rs",
  hrvatska: "hr",
  "crna gora": "me",
  slovenija: "si",
  "sjeverna makedonija": "mk",
  makedonija: "mk",
  kosovo: "xk",
  albanija: "al",
  turska: "tr",
  njemacka: "de",
  austrija: "at",
  svicarska: "ch",
  italija: "it",
  francuska: "fr",
  spanija: "es",
  portugal: "pt",
  portugalija: "pt",
  engleska: "gb-eng",
  skotska: "gb-sct",
  wales: "gb-wls",
  vels: "gb-wls",
  "velika britanija": "gb",
  irska: "ie",
  island: "is",
  nizozemska: "nl",
  holandija: "nl",
  belgija: "be",
  luksemburg: "lu",
  danska: "dk",
  svedska: "se",
  norveska: "no",
  finska: "fi",
  poljska: "pl",
  ceska: "cz",
  slovacka: "sk",
  madjarska: "hu",
  rumunija: "ro",
  bugarska: "bg",
  grcka: "gr",
  cipar: "cy",
  malta: "mt",
  ukrajina: "ua",
  rusija: "ru",
  belorusija: "by",
  moldavija: "md",
  litvanija: "lt",
  latvija: "lv",
  estonija: "ee",
  gruzija: "ge",
  armenija: "am",
  azerbejdzan: "az",
  izrael: "il",
  brazil: "br",
  argentina: "ar",
  kolumbija: "co",
  urugvaj: "uy",
  cile: "cl",
  meksiko: "mx",
  sad: "us",
  kanada: "ca",
  nigerija: "ng",
  gana: "gh",
  senegal: "sn",
  kamerun: "cm",
  "obala slonovace": "ci",
  maroko: "ma",
  alzir: "dz",
  tunis: "tn",
  egipat: "eg",
  japan: "jp",
  "juzna koreja": "kr",
  australija: "au",
};

const normName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();

// "Bosna i Hercegovina, Srbija" -> ["ba", "rs"]
function flagCodes(nat: string): string[] {
  const out: string[] = [];
  for (const part of nat.split(/[,/;&]|\s+i\s+(?=[A-ZČĆŠŽĐ])/)) {
    const code = COUNTRY_CODES[normName(part)];
    if (code && !out.includes(code)) out.push(code);
  }
  const whole = COUNTRY_CODES[normName(nat)];
  if (whole && !out.includes(whole)) out.unshift(whole);
  return out;
}

// Tabela player_info nije u generisanim tipovima, pa je čitamo bez njih
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const infoTable = () => (supabase as unknown as { from: (t: string) => any }).from("player_info");

// "1995-06-13" -> "13.06.1995."
const fmtBirth = (iso: string | null) => {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}.${m}.${y}.` : iso;
};

/** Kratki opis igrača: datum i mjesto rođenja, nacionalnost, pozicija. Admin ga upisuje ovdje. */
function PlayerInfo({ name }: { name: string }) {
  const m = useMembership();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["player-info", name],
    queryFn: async (): Promise<Info | null> => {
      const { data, error } = await infoTable().select("*").eq("name", name).maybeSingle();
      if (error) return null;
      return (data ?? null) as Info | null;
    },
    staleTime: 5 * 60 * 1000,
  });
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ date: "", place: "", nat: "", pos: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const info = q.data ?? null;

  const rows: { k: string; v: string; flags?: string[] }[] = [
    { k: "Datum rođenja", v: fmtBirth(info?.birth_date ?? null) },
    { k: "Mjesto rođenja", v: info?.birth_place ?? "" },
    { k: "Nacionalnost", v: info?.nationality ?? "", flags: flagCodes(info?.nationality ?? "") },
    { k: "Pozicija", v: info?.position ?? "" },
  ].filter((r) => r.v);

  function startEdit() {
    setF({
      date: info?.birth_date?.slice(0, 10) ?? "",
      place: info?.birth_place ?? "",
      nat: info?.nationality ?? "",
      pos: info?.position ?? "",
    });
    setErr("");
    setEdit(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const { error } = await infoTable().upsert(
      {
        name,
        birth_date: f.date || null,
        birth_place: f.place.trim() || null,
        nationality: f.nat.trim() || null,
        position: f.pos.trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "name" },
    );
    setBusy(false);
    if (error) {
      setErr("Spremanje nije uspjelo. Provjeri da si prijavljen kao admin i da je SQL pokrenut.");
      return;
    }
    setEdit(false);
    await qc.invalidateQueries({ queryKey: ["player-info", name] });
  }

  if (edit) {
    const input = "mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
    const label = "text-xs font-semibold uppercase text-muted-foreground";
    return (
      <form onSubmit={save} className="mb-6 rounded-lg border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Datum rođenja
            <input
              type="date"
              className={input}
              value={f.date}
              onChange={(e) => setF({ ...f, date: e.target.value })}
            />
          </label>
          <label className={label}>
            Mjesto rođenja
            <input className={input} value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} />
          </label>
          <label className={label}>
            Nacionalnost
            <input className={input} value={f.nat} onChange={(e) => setF({ ...f, nat: e.target.value })} />
          </label>
          <label className={label}>
            Pozicija
            <input
              className={input}
              list="pozicije"
              value={f.pos}
              onChange={(e) => setF({ ...f, pos: e.target.value })}
              placeholder="npr. Napadač"
            />
            <datalist id="pozicije">
              <option value="Golman" />
              <option value="Defanzivac" />
              <option value="Vezni igrač" />
              <option value="Napadač" />
            </datalist>
          </label>
        </div>
        {err && <p className="mt-3 text-sm font-medium text-destructive">{err}</p>}
        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy ? "Spremam…" : "Spremi"}
          </button>
          <button
            type="button"
            onClick={() => setEdit(false)}
            className="rounded-md border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            Odustani
          </button>
        </div>
      </form>
    );
  }

  if (rows.length === 0) {
    if (!m.isAdmin) return null;
    return (
      <button
        type="button"
        onClick={startEdit}
        className="mb-6 rounded-md border border-dashed border-border px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
      >
        Dodaj podatke o igraču
      </button>
    );
  }

  return (
    <section className="mb-6 rounded-lg border border-border bg-card px-4 py-3">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map((r) => (
          <div key={r.k}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{r.k}</dt>
            <dd className="mt-0.5 flex items-center gap-2 font-semibold">
              {r.flags?.map((c) => (
                <img
                  key={c}
                  src={`https://flagcdn.com/w40/${c}.png`}
                  alt=""
                  className="h-4 w-6 shrink-0 rounded-[2px] object-cover"
                />
              ))}
              {r.v}
            </dd>
          </div>
        ))}
      </dl>
      {m.isAdmin && (
        <button
          type="button"
          onClick={startEdit}
          className="mt-3 text-xs font-semibold text-muted-foreground underline hover:text-foreground"
        >
          Uredi podatke
        </button>
      )}
    </section>
  );
}

function Igrac() {
  const { name } = Route.useParams();
  const crestFor = useClubCrest();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const { data, isLoading } = useQuery({
    queryKey: ["player-goals-v2", name],
    queryFn: () => getPlayerGoals({ data: { name } }),
    staleTime: 60 * 60 * 1000,
  });

  const goals = data ?? [];

  // Golovi po sezonama (najnovija sezona prva), a unutar sezone redom kako su postignuti
  const bySeason = new Map<string, { goals: PlayerGoal[]; teams: Set<string> }>();
  for (const g of goals) {
    const e = bySeason.get(g.season) ?? { goals: [], teams: new Set<string>() };
    e.goals.push(g);
    if (g.team) e.teams.add(g.team);
    bySeason.set(g.season, e);
  }
  const seasonRows = [...bySeason.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  const toggle = (season: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(season)) next.delete(season);
      else next.add(season);
      return next;
    });

  // Grbovi klubova za koje je postigao gol
  const teams = [...new Set(goals.map((g) => g.team).filter(Boolean))];
  const seen = new Set<string>();
  const crests: { src: string; name: string }[] = [];
  for (const t of teams) {
    const src = crestFor(t);
    if (!src || seen.has(src)) continue;
    seen.add(src);
    crests.push({ src, name: displayClub(t) });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <Link to="/brojke" className="text-sm text-muted-foreground hover:underline">
        ← Nazad na Brojke
      </Link>

      <div className="rule-top mb-5 mt-3 pt-3">
        <p className="kicker">Igrač · ligaški golovi</p>
        <div className="mt-1 flex items-center gap-4">
          <PlayerAvatar name={name} hideEmpty className="size-16 shrink-0 sm:size-20" />
          <div className="min-w-0">
            <h1 className="font-display text-3xl uppercase leading-tight sm:text-4xl">{name}</h1>
            {crests.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {crests.map((c) => (
                  <img
                    key={c.src}
                    src={c.src}
                    alt={c.name}
                    title={c.name}
                    className="size-8 shrink-0 object-contain"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <PlayerInfo name={name} />

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card">
          <TableSkeleton rows={10} cols={4} />
        </div>
      ) : goals.length === 0 ? (
        <p className="border-y border-border py-8 text-muted-foreground">Nema podataka o golovima.</p>
      ) : (
        <>
          <section className="mb-8 rounded-lg border border-border bg-card px-4 py-3 text-center">
            <p className="font-display text-3xl font-bold">{goals.length}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Golova</p>
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-card">
            <h2 className="border-b border-border px-4 py-3 font-display text-lg font-bold uppercase">
              Golovi po sezonama
            </h2>
            <table className="w-full border-collapse text-sm tabular-nums">
              <thead>
                <tr className="border-b border-border bg-surface text-xs uppercase text-muted-foreground">
                  <th className="px-3 py-2 text-left">Sezona</th>
                  <th className="px-2 py-2 text-left">Klub</th>
                  <th className="w-24 px-3 py-2 text-right">Golova</th>
                  <th className="w-8 px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {seasonRows.map(([season, e]) => {
                  const isOpen = open.has(season);
                  return (
                    <Fragment key={season}>
                      <tr
                        onClick={() => toggle(season)}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter" || ev.key === " ") {
                            ev.preventDefault();
                            toggle(season);
                          }
                        }}
                        tabIndex={0}
                        aria-expanded={isOpen}
                        title="Prikaži golove iz ove sezone"
                        className={`cursor-pointer border-b border-border/70 hover:bg-muted/40 ${
                          isOpen ? "bg-muted" : ""
                        }`}
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-primary">{season}</td>
                        <td className="px-2 py-2.5 text-muted-foreground">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {mergeTeams(e.teams).map((t) => {
                              const src = crestFor(t);
                              return (
                                <span key={t} className="inline-flex items-center gap-2">
                                  {src && (
                                    <img src={src} alt="" className="size-5 shrink-0 object-contain" loading="lazy" />
                                  )}
                                  {displayClub(t)}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right text-base font-bold">{e.goals.length}</td>
                        <td className="px-2 py-2.5">
                          <ChevronDown
                            className={`size-4 text-muted-foreground transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="border-b border-border/70 bg-muted">
                          <td colSpan={4} className="px-3 pb-3 pt-1">
                            <ul className="divide-y divide-border/60 text-sm">
                              {e.goals.map((g, i) => {
                                const homeScored = g.team && g.team === g.home;
                                const awayScored = g.team && g.team === g.away;
                                return (
                                  <li
                                    key={i}
                                    className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-2 py-2"
                                  >
                                    <span className="text-xs tabular-nums text-muted-foreground">
                                      {g.round ?? "—"}
                                    </span>
                                    <span className="min-w-0">
                                      <span className={homeScored ? "font-semibold" : ""}>{g.home}</span>
                                      <span className="text-muted-foreground"> – </span>
                                      <span className={awayScored ? "font-semibold" : ""}>{g.away}</span>
                                    </span>
                                    <span className="whitespace-nowrap text-right">
                                      {g.minute != null ? `${g.minute}${g.extra ? `+${g.extra}` : ""}'` : "—"}
                                      {g.penalty && (
                                        <span className="ml-1 text-xs text-muted-foreground">(pen.)</span>
                                      )}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-4 border-foreground/30 bg-surface font-bold">
                  <td className="px-3 py-2 uppercase" colSpan={2}>
                    Ukupno
                  </td>
                  <td className="px-3 py-2 text-right">{goals.length}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
            <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
              Klikni na sezonu da vidiš sve golove iz nje. Podebljan je klub koji je dao gol.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
