import type { ReactNode } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ArticleCard, ArticleRow, timeAgo } from "@/components/ArticleCard";
import { ArticleGallery } from "@/components/ArticleGallery";
import { ClubScorers } from "@/components/ClubScorers";
import { Comments } from "@/components/Comments";
import { SaveButton } from "@/components/SaveButton";
import { Sidebar } from "@/components/Sidebar";
import { ArticleMissing, LoadError } from "@/components/RouteFallbacks";
import { useComments } from "@/lib/use-comments";
import { getPublicContent, type ArticleDTO, type PublicContent } from "@/lib/content.functions";

export const Route = createFileRoute("/clanak/$slug")({
  loader: async ({ params }): Promise<{ content: PublicContent; article: ArticleDTO }> => {
    const content = await getPublicContent();
    const article = content.articles.find((a) => a.slug === params.slug);
    if (!article) throw notFound();
    return { content, article };
  },
  head: ({ loaderData }) => {
    const article = loaderData?.article;
    if (!article) {
      return {
        meta: [
          { title: "Vijest nije pronađena — Korner BiH" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const title = `${article.title} — Korner BiH`;
    const description = article.lead.slice(0, 160);
    const meta = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    if (article.imageAbs) {
      meta.push(
        { property: "og:image", content: article.imageAbs },
        { name: "twitter:image", content: article.imageAbs },
      );
    }
    meta.push({ property: "og:url", content: `https://www.kornerbih.com/clanak/${article.slug}` });
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: article.title.slice(0, 110),
      description,
      datePublished: article.publishedAt,
      dateModified: article.publishedAt,
      inLanguage: "bs",
      author: { "@type": "Organization", name: article.author || "Korner BiH" },
      publisher: {
        "@type": "Organization",
        name: "Korner BiH",
        logo: { "@type": "ImageObject", url: "https://www.kornerbih.com/korner-logo.png" },
      },
      mainEntityOfPage: `https://www.kornerbih.com/clanak/${article.slug}`,
      ...(article.imageAbs ? { image: [article.imageAbs] } : {}),
    };
    return {
      meta,
      links: [{ rel: "canonical", href: `https://www.kornerbih.com/clanak/${article.slug}` }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    };
  },
  errorComponent: LoadError,
  notFoundComponent: ArticleMissing,
  component: Clanak,
});

/** Slika u tekstu vijesti se čuva kao poseban red: [[slika:putanja|potpis]] */
function parseImage(block: string): { path: string; caption: string } | null {
  const m = block.trim().match(/^\[\[slika:([^\]|]+)(?:\|([^\]]*))?\]\]$/);
  return m ? { path: m[1] ?? "", caption: (m[2] ?? "").trim() } : null;
}

/** Linkovi: [tekst](https://...) ili goli https://... u tekstu postaju klikabilni */
function renderLinks(text: string, keyBase: string) {
  const re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+[^\s<.,;:!?)\]"'])/g;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const url = m[2] ?? m[3] ?? "";
    const label = m[1] ?? url;
    out.push(
      <a
        key={`${keyBase}-l${n++}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="break-words font-medium text-primary underline underline-offset-2 hover:text-primary/80"
      >
        {label}
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** **tekst** = debelo, *tekst* = kurziv, uz klikabilne linkove */
function renderRich(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g).map((part, i) => {
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-bold text-foreground">
          {renderLinks(part.slice(2, -2), `b${i}`)}
        </strong>
      );
    }
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={i} className="italic">
          {renderLinks(part.slice(1, -1), `i${i}`)}
        </em>
      );
    }
    return <span key={i}>{renderLinks(part, `t${i}`)}</span>;
  });
}

const GALLERY_RE = /^\[\[galerija:([^\]]*)\]\]$/;
const BULLET_RE = /^\s*[-•]\s+/;
const NUMBER_RE = /^\s*\d+[.)]\s+/;

/** Redovi jednog bloka: uzastopne tačke = jedna lista, uzastopni brojevi = jedna numerirana lista */
function renderLines(lines: string[], keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let n = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (BULLET_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && BULLET_RE.test(lines[i] ?? "")) items.push((lines[i++] ?? "").replace(BULLET_RE, ""));
      out.push(
        <ul
          key={`${keyBase}-u${n++}`}
          className="list-disc space-y-1.5 pl-6 text-[1.05rem] leading-relaxed text-foreground/90 marker:text-primary"
        >
          {items.map((t, k) => (
            <li key={k}>{renderRich(t)}</li>
          ))}
        </ul>,
      );
    } else if (NUMBER_RE.test(line)) {
      const start = Number.parseInt(line.trim(), 10) || 1;
      const items: string[] = [];
      while (i < lines.length && NUMBER_RE.test(lines[i] ?? "")) items.push((lines[i++] ?? "").replace(NUMBER_RE, ""));
      out.push(
        <ol
          key={`${keyBase}-o${n++}`}
          start={start}
          className="list-decimal space-y-1.5 pl-6 text-[1.05rem] leading-relaxed text-foreground/90 marker:font-semibold marker:text-primary"
        >
          {items.map((t, k) => (
            <li key={k}>{renderRich(t)}</li>
          ))}
        </ol>,
      );
    } else if (line.startsWith("## ")) {
      out.push(
        <h2
          key={`${keyBase}-h${n++}`}
          className="mt-4 border-l-4 border-primary pl-3 font-display text-2xl font-bold uppercase tracking-wide text-foreground sm:text-3xl"
        >
          {renderRich(line.slice(3))}
        </h2>,
      );
      i++;
    } else {
      out.push(
        <p key={`${keyBase}-p${n++}`} className="text-[1.05rem] leading-relaxed text-foreground/90">
          {renderRich(line)}
        </p>,
      );
      i++;
    }
  }
  return out;
}

/** Strijelci iz Kornera se u tekstu čuvaju kao poseban red: [[strijelci:2026-27|Sarajevo]] */
function parseScorers(block: string): { season: string; club: string } | null {
  const m = block.trim().match(/^\[\[strijelci:([^\]|]+)\|([^\]]+)\]\]$/);
  return m ? { season: (m[1] ?? "").trim(), club: (m[2] ?? "").trim() } : null;
}

/** Paragraf koji je samo link na Instagram objavu ili YouTube video prikazuje se kao ugrađeni sadržaj */
function parseEmbed(block: string): { kind: "instagram" | "youtube"; id: string } | null {
  const t = block.trim();
  const ig = t.match(/^https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)\/?(?:\?\S*)?$/);
  if (ig?.[1]) return { kind: "instagram", id: ig[1] };
  const yt = t.match(
    /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})\S*$/,
  );
  if (yt?.[1]) return { kind: "youtube", id: yt[1] };
  return null;
}

function EmbedBlock({ kind, id }: { kind: "instagram" | "youtube"; id: string }) {
  if (kind === "instagram") {
    return (
      <div className="my-6 flex justify-center">
        <iframe
          src={`https://www.instagram.com/p/${id}/embed/captioned/`}
          title="Instagram objava"
          loading="lazy"
          allowFullScreen
          scrolling="no"
          className="w-full max-w-[540px] rounded-lg border border-border bg-white"
          style={{ height: 720 }}
        />
      </div>
    );
  }
  return (
    <div className="my-6 aspect-video w-full overflow-hidden rounded-lg border border-border">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}`}
        title="YouTube video"
        loading="lazy"
        allowFullScreen
        className="h-full w-full"
      />
    </div>
  );
}

function Clanak() {
  const { content, article } = Route.useLoaderData();
  // Potpis glavne fotografije se čuva kao red u tekstu: [[foto:Foto: Klix]] (ne prikazuje se kao paragraf)
  const photoCredit =
    article.body
      .map((b) => b.trim().match(/^\[\[foto:([^\]]*)\]\]$/)?.[1]?.trim())
      .find((c) => c) || "Foto: Korner BiH";
  // Galerija se čuva kao red [[galerija:putanja1|putanja2|...]] i prikazuje se na mjestu gdje stoji
  // (prvi red = odmah ispod glavne slike)
  const bodyBlocks = article.body.filter((b) => !/^\[\[foto:[^\]]*\]\]$/.test(b.trim()));
  const live = useComments(article.slug);
  const related = content.articles
    .filter((a) => a.category === article.category && a.slug !== article.slug)
    .slice(0, 5);
  // Još vijesti ispod članka: najnovije koje nisu ovaj članak
  const more = content.articles.filter((a) => a.slug !== article.slug).slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <article className="min-w-0">
          <p className="font-display text-sm uppercase tracking-[0.18em] text-primary">
            {article.kicker || article.category}
          </p>
          <h1 className="mt-3 text-4xl leading-tight">{article.title}</h1>
          <p className="mt-4 text-lg text-muted-foreground">{article.lead}</p>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-border py-3 text-sm text-muted-foreground">
            <span>{article.author}</span>
            <span suppressHydrationWarning>{timeAgo(article.publishedAt)}</span>
            <a href="#komentari" className="hover:text-foreground">
              {live.loading ? article.comments : live.rows.length} komentara
            </a>
            <span className="sm:ml-auto">
              <SaveButton slug={article.slug} title={article.title} />
            </span>
          </div>

          {article.image && (
            <figure className="mt-6">
              <img
                src={article.image}
                alt={article.title}
                className="aspect-[16/9] w-full rounded-md object-cover"
              />
              <figcaption className="mt-2 text-xs text-muted-foreground">{photoCredit}</figcaption>
            </figure>
          )}

          <div className="mt-6 space-y-4">
            {bodyBlocks.map((paragraph, index) => {
              const gal = paragraph.trim().match(GALLERY_RE);
              if (gal) {
                const paths = (gal[1] ?? "")
                  .split("|")
                  .map((x) => x.trim())
                  .filter(Boolean);
                return <ArticleGallery key={`${article.slug}-${index}`} paths={paths} title={article.title} />;
              }
              const img = parseImage(paragraph);
              if (img) {
                return (
                  <figure key={`${article.slug}-${index}`} className="my-6">
                    <img
                      src={`/api/public/slike/${img.path}`}
                      alt={img.caption || article.title}
                      loading="lazy"
                      className="w-full rounded-md object-cover"
                    />
                    {img.caption && (
                      <figcaption className="mt-2 text-xs text-muted-foreground">
                        {img.caption}
                      </figcaption>
                    )}
                  </figure>
                );
              }
              const em = parseEmbed(paragraph);
              if (em) {
                return <EmbedBlock key={`${article.slug}-${index}`} kind={em.kind} id={em.id} />;
              }
              const sc = parseScorers(paragraph);
              if (sc) {
                return <ClubScorers key={`${article.slug}-${index}`} season={sc.season} club={sc.club} />;
              }
              if (paragraph.startsWith("> ")) {
                const lines = paragraph
                  .split("\n")
                  .map((l) => l.replace(/^>\s?/, "").trim())
                  .filter(Boolean);
                return (
                  <aside
                    key={`${article.slug}-${index}`}
                    className="my-6 space-y-3 rounded-lg border-l-4 border-primary bg-muted/60 px-5 py-4 text-[1.02rem] leading-relaxed text-foreground/90"
                  >
                    {renderLines(lines, `${article.slug}-${index}`)}
                  </aside>
                );
              }
              // Jedan blok može imati običan tekst, naslove ("## ") i liste ("- " / "1. ") jedno ispod drugog
              const blockLines = paragraph.split("\n").filter((l) => l.trim() !== "");
              if (
                blockLines.length > 0 &&
                blockLines.some((l) => BULLET_RE.test(l) || NUMBER_RE.test(l) || l.startsWith("## "))
              ) {
                return (
                  <div key={`${article.slug}-${index}`} className="space-y-4">
                    {renderLines(blockLines, `${article.slug}-${index}`)}
                  </div>
                );
              }
              if (paragraph.startsWith("## ")) {
                return (
                  <h2
                    key={`${article.slug}-${index}`}
                    className="mt-8 border-l-4 border-primary pl-3 font-display text-2xl font-bold uppercase tracking-wide text-foreground sm:text-3xl"
                  >
                    {renderRich(paragraph.slice(3))}
                  </h2>
                );
              }
              return (
                <p
                  key={`${article.slug}-${index}`}
                  className="text-[1.05rem] leading-relaxed text-foreground/90"
                >
                  {renderRich(paragraph)}
                </p>
              );
            })}
          </div>

          <Comments slug={article.slug} />

          {more.length > 0 && (
            <section className="mt-12">
              <div className="border-b-2 border-primary pb-1.5">
                <h2 className="font-display text-xl font-bold uppercase tracking-wide">
                  Pročitajte još
                </h2>
              </div>
              <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {more.map((item) => (
                  <ArticleCard key={item.id} article={item} size="sm" />
                ))}
              </div>
            </section>
          )}
        </article>

        <div className="space-y-8">
          {related.length > 0 && (
            <section>
              <h3 className="rule-top pt-2 font-display text-lg uppercase">Povezane vijesti</h3>
              <div className="mt-2 divide-y divide-border">
                {related.map((item) => (
                  <ArticleRow key={item.id} article={item} />
                ))}
              </div>
            </section>
          )}
          <Sidebar content={content} />
        </div>
      </div>
    </div>
  );
}
