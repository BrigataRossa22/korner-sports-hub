import { createFileRoute } from "@tanstack/react-router";

// Stranice koje želimo u pretraživačima (bez admina, prijave i profila).
const STATIC_PATHS = [
  "/",
  "/wwin-liga",
  "/tabela",
  "/raspored-i-rezultati",
  "/kup-bih",
  "/kup-sezona",
  "/kup-arhiva",
  "/kup-osvajaci",
  "/fudbal",
  "/kosarka",
  "/ostali-sportovi",
  "/nize-lige",
  "/u-evropi",
  "/reprezentacija",
  "/reprezentacija-statistika",
  "/reprezentacija-arhiva",
  "/klubovi",
  "/stare-sezone",
  "/medjusobni-susreti",
  "/brojke",
  "/gledanost",
  "/all-time-lista",
  "/pobjednici",
  "/o-nama",
  "/kontakt",
  "/clanstvo",
  "/oglasavanje",
  "/privatnost",
];

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        const urls: { loc: string; lastmod?: string }[] = STATIC_PATHS.map((p) => ({
          loc: `${origin}${p}`,
        }));

        const base = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (base && key) {
          try {
            const res = await fetch(
              `${base}/rest/v1/articles?select=slug,published_at&is_published=eq.true&order=published_at.desc&limit=2000`,
              { headers: { apikey: key } },
            );
            if (res.ok) {
              const rows = (await res.json()) as { slug: string; published_at: string }[];
              for (const r of rows) {
                if (!r.slug) continue;
                urls.push({
                  loc: `${origin}/clanak/${encodeURIComponent(r.slug)}`,
                  lastmod: r.published_at?.slice(0, 10),
                });
              }
            }
          } catch (e) {
            console.error("Sitemap: ne mogu da učitam vijesti", e);
          }
        }

        if (base && key) {
          try {
            const res = await fetch(`${base}/rest/v1/clubs?select=name&limit=1000`, {
              headers: { apikey: key },
            });
            if (res.ok) {
              const rows = (await res.json()) as { name: string }[];
              for (const r of rows) {
                if (r.name) urls.push({ loc: `${origin}/klub/${encodeURIComponent(r.name)}` });
              }
            }
          } catch (e) {
            console.error("Sitemap: ne mogu da učitam klubove", e);
          }
        }

        const body =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          urls
            .map(
              (u) =>
                `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`,
            )
            .join("\n") +
          `\n</urlset>\n`;

        return new Response(body, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
