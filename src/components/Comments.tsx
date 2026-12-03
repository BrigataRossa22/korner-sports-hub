import { useState } from "react";
import { Heart } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/components/ArticleCard";
import { openMemberLogin } from "@/components/MemberLock";
import { commentsTable, likesTable, useComments, type CommentRow } from "@/lib/use-comments";
import { StaffBadge, useStaffBadges } from "@/lib/use-staff-badges";
import { useMembership } from "@/lib/use-membership";

const MAX = 1000;

/** Komentari ispod vijesti: čita svako, piše samo prijavljen član s nadimkom. */
export function Comments({ slug }: { slug: string }) {
  const m = useMembership();
  const c = useComments(slug);
  const badgeOf = useStaffBadges();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [likeBusy, setLikeBusy] = useState<string | null>(null);

  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setMsg("");
    const { error } = await commentsTable().insert({
      slug,
      body,
      nick: m.nick,
      avatar_url: m.avatarUrl || null,
    });
    setBusy(false);
    if (error) {
      setMsg("Komentar nije poslan. Pokušaj ponovo.");
      return;
    }
    setText("");
    await c.refresh();
  }

  /** Odgovor uvijek ide ispod glavnog komentara; ako se odgovara na odgovor, upisuje se @nadimak. */
  async function sendReply(target: CommentRow) {
    const body = replyText.trim();
    if (!body || busy) return;
    setBusy(true);
    setMsg("");
    const { error } = await commentsTable().insert({
      slug,
      body,
      nick: m.nick,
      avatar_url: m.avatarUrl || null,
      parent_id: target.parent_id ?? target.id,
    });
    setBusy(false);
    if (error) {
      setMsg("Odgovor nije poslan. Pokušaj ponovo.");
      return;
    }
    setReplyText("");
    setReplyTo(null);
    await c.refresh();
  }

  function startReply(r: CommentRow) {
    if (replyTo === r.id) {
      setReplyTo(null);
      return;
    }
    setReplyTo(r.id);
    setReplyText(r.parent_id ? `@${r.nick} ` : "");
  }

  async function toggleLike(r: CommentRow) {
    if (!m.signedIn) {
      openMemberLogin();
      return;
    }
    if (likeBusy) return;
    setLikeBusy(r.id);
    const liked = (r.comment_likes ?? []).some((l) => l.user_id === m.userId);
    const { error } = liked
      ? await likesTable().delete().eq("comment_id", r.id).eq("user_id", m.userId)
      : await likesTable().insert({ comment_id: r.id });
    setLikeBusy(null);
    if (error && error.code !== "23505") {
      setMsg("Lajk nije spremljen. Pokušaj ponovo.");
      return;
    }
    await c.refresh();
  }

  const tops = c.rows.filter((r) => !r.parent_id);
  const repliesOf = (id: string) => c.rows.filter((r) => r.parent_id === id);

  function renderItem(r: CommentRow, isReply: boolean) {
    const likes = r.comment_likes ?? [];
    const liked = likes.some((l) => l.user_id === m.userId);
    return (
      <article key={r.id} className={`flex gap-3 py-4 ${isReply ? "pl-0" : ""}`}>
        <Avatar
          url={r.avatar_url ?? ""}
          name={r.nick}
          className={isReply ? "size-7 text-[10px]" : "size-9 text-xs"}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-semibold">{r.nick}</span>
            <StaffBadge label={badgeOf(r.user_id)} />
            <span className="ml-2 text-xs text-muted-foreground" suppressHydrationWarning>
              {timeAgo(r.created_at)}
            </span>
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{r.body}</p>
          <div className="mt-1.5 flex items-center gap-4 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() => void toggleLike(r)}
              disabled={likeBusy === r.id}
              aria-pressed={liked}
              aria-label="Sviđa mi se"
              className={`inline-flex items-center gap-1 hover:text-primary ${
                liked ? "font-semibold text-primary" : ""
              }`}
            >
              <Heart className={`size-4 ${liked ? "fill-current" : ""}`} />
              {likes.length > 0 ? likes.length : ""}
            </button>
            {m.canComment && m.nick && (
              <button type="button" onClick={() => startReply(r)} className="hover:text-primary">
                Odgovori
              </button>
            )}
            {(r.user_id === m.userId || m.isAdmin) && (
              <button
                type="button"
                onClick={() => void remove(r.id, !isReply)}
                className="hover:text-destructive"
              >
                Obriši
              </button>
            )}
          </div>

          {replyTo === r.id && (
            <div className="mt-3">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value.slice(0, MAX))}
                rows={2}
                autoFocus
                placeholder="Napiši odgovor…"
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="rounded-md border border-border px-3 py-1.5 text-sm font-semibold hover:bg-muted"
                >
                  Odustani
                </button>
                <button
                  type="button"
                  onClick={() => void sendReply(r)}
                  disabled={busy || !replyText.trim()}
                  className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {busy ? "Šaljem…" : "Odgovori"}
                </button>
              </div>
            </div>
          )}

          {!isReply && repliesOf(r.id).length > 0 && (
            <div className="mt-2 divide-y divide-border border-l-2 border-primary/30 pl-3">
              {repliesOf(r.id).map((x) => renderItem(x, true))}
            </div>
          )}
        </div>
      </article>
    );
  }

  async function remove(id: string, hasReplies = false) {
    if (!window.confirm(hasReplies ? "Obrisati komentar i odgovore na njega?" : "Obrisati komentar?")) return;
    const { error } = await commentsTable().delete().eq("id", id);
    if (error) {
      setMsg("Brisanje nije uspjelo.");
      return;
    }
    await c.refresh();
  }

  return (
    <section id="komentari" className="mt-12">
      <div className="border-b-2 border-primary pb-1.5">
        <h2 className="font-display text-xl font-bold uppercase tracking-wide">
          Komentari ({c.rows.length})
        </h2>
      </div>

      <div className="mt-4">
        {m.loading ? null : !m.signedIn ? (
          <div className="rounded-lg border border-border bg-card p-4 text-sm">
            <p className="text-muted-foreground">
              Prijavi se ili napravi besplatan profil da bi mogao komentarisati.
            </p>
            <button
              type="button"
              onClick={openMemberLogin}
              className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Prijavi se / Napravi profil
            </button>
          </div>
        ) : !m.nick ? (
          <div className="rounded-lg border border-border bg-card p-4 text-sm">
            <p className="text-muted-foreground">
              Prije prvog komentara izaberi nadimak u svom profilu.
            </p>
            <a
              href="/moj-profil"
              className="mt-3 inline-block rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Postavi nadimak
            </a>
          </div>
        ) : !m.canComment ? (
          <div className="rounded-lg border border-border bg-card p-4 text-sm">
            <p className="font-semibold">Tvoj profil čeka potvrdu.</p>
            <p className="mt-1 text-muted-foreground">
              Svaki novi profil potvrđujemo ručno. Čim ga potvrdimo, moći ćeš komentarisati.
            </p>
          </div>
        ) : (
          <div className="flex gap-3">
            <Avatar url={m.avatarUrl} name={m.nick} className="size-10 text-sm" />
            <div className="min-w-0 flex-1">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX))}
                rows={3}
                placeholder="Napiši komentar…"
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  {text.length}/{MAX}
                </span>
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={busy || !text.trim()}
                  className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {busy ? "Šaljem…" : "Objavi"}
                </button>
              </div>
              {msg && <p className="mt-2 text-sm text-destructive">{msg}</p>}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 divide-y divide-border">
        {c.loading ? (
          <p className="py-4 text-sm text-muted-foreground">Učitavam komentare…</p>
        ) : c.rows.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Još nema komentara. Budi prvi.</p>
        ) : (
          tops.map((r) => renderItem(r, false))
        )}
      </div>
    </section>
  );
}
