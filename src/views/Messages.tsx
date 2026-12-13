import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Clapperboard, MessagesSquare, PencilLine, Send, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../api";
import { useStudio } from "../store";
import { Button, Empty, Spinner } from "../ui";

// Inbox between brands and artists: one conversation per offer and artist. Polls while open.
type Thread = { offerId: string; artistId: string; product: string; brand: string; status: string; with: string; as: "brand" | "artist"; last: { body: string; at: string; mine: boolean } | null; unread: number };
type DraftStatus = "pending" | "approved" | "changes";
type Draft = { videoId: string; label: string; template: string; url: string; status: DraftStatus; changedSince: boolean } | { removed: true; status: DraftStatus };
type Message = { id: string; mine: boolean; body: string; at: string; kind?: "text" | "draft" | "review"; draft?: Draft; review?: { decision: "approved" | "changes"; draftId: string } };
type Conversation = { as: "brand" | "artist"; with: string; draftPlanId?: string | null; offer: { brand: string; product: string; status: string; amount: number | null; currency: string; budget: string | null }; messages: Message[] };
type PlanVideo = { videoId: string; market: string; index: number; template: string; downloadUrl: string | null };

const POLL_MS = 5000;
const when = (iso: string) => {
  const d = new Date(iso), today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" });
};

export default function MessagesView() {
  const [params, setParams] = useSearchParams();
  const offer = params.get("offer"), artist = params.get("artist");
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const loadThreads = useCallback(() => api<{ threads: Thread[] }>("/threads").then((r) => setThreads(r.threads)).catch(() => setThreads([])), []);
  useEffect(() => { loadThreads(); const t = setInterval(loadThreads, POLL_MS); return () => clearInterval(t); }, [loadThreads]);
  const open = (t: Pick<Thread, "offerId" | "artistId">) => setParams({ offer: t.offerId, artist: t.artistId });

  return (
    <div className="flex h-full min-h-0">
      <aside className={`${offer ? "hidden md:flex" : "flex"} w-full min-w-0 flex-col border-r border-white/[0.07] md:w-80`}>
        <h2 className="px-4 pb-2 pt-4 text-lg font-bold">Messages</h2>
        {!threads ? <div className="grid flex-1 place-items-center text-paper/50"><Spinner /></div>
          : !threads.length ? <div className="p-4"><Empty icon={<MessagesSquare />} title="No conversations yet" text="Message a brand from any offer, or an artist from their application." /></div>
          : <ul className="flex-1 overflow-y-auto">{threads.map((t) => {
              const active = t.offerId === offer && t.artistId === artist;
              return <li key={`${t.offerId}:${t.artistId}`}>
                <button onClick={() => open(t)} aria-current={active || undefined}
                  className={`flex w-full gap-3 px-4 py-3 text-left transition ${active ? "bg-white/[0.07]" : "hover:bg-white/[0.04]"}`}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-leaf/20 text-sm font-bold text-leaf">{(t.with || "?")[0]?.toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2"><span className={`truncate text-sm ${t.unread ? "font-bold" : "font-semibold"}`}>{t.with}</span>
                      {t.last && <span className="shrink-0 text-[11px] text-paper/45">{when(t.last.at)}</span>}</span>
                    <span className="block truncate text-xs text-paper/50">{t.brand} · {t.product}</span>
                    <span className={`block truncate text-xs ${t.unread ? "text-paper" : "text-paper/55"}`}>{t.last ? `${t.last.mine ? "You: " : ""}${t.last.body}` : t.as === "brand" ? "Applied to your offer · say hello" : "No messages yet"}</span>
                  </span>
                  {t.unread > 0 && <span className="mt-1 grid h-5 min-w-5 place-items-center self-start rounded-full bg-leaf px-1.5 text-[11px] font-bold text-ink">{t.unread}</span>}
                </button>
              </li>;
            })}</ul>}
      </aside>
      <section className={`${offer ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {offer && artist ? <Chat key={`${offer}:${artist}`} offerId={offer} artistId={artist} onBack={() => setParams({})} onSent={loadThreads} />
          : <div className="grid flex-1 place-items-center p-6 text-center text-sm text-paper/50">Pick a conversation.</div>}
      </section>
    </div>
  );
}

function Chat({ offerId, artistId, onBack, onSent }: { offerId: string; artistId: string; onBack(): void; onSent(): void }) {
  const [c, setC] = useState<Conversation | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [picking, setPicking] = useState(false);
  const { setPlanId } = useStudio();
  const go = useNavigate();
  // Opens the campaign's videos (the plan the deal is attached to) to make, edit or re-render drafts.
  const openVideos = (planId: string) => { setPlanId(planId); go("/videos"); };
  const end = useRef<HTMLDivElement>(null);
  const path = `/threads/${offerId}/${encodeURIComponent(artistId)}`;
  const load = useCallback(() => api<Conversation>(path).then((r) => { setC(r); setError(""); }).catch((e) => setError(e.message)), [path]);
  useEffect(() => { load(); const t = setInterval(load, POLL_MS); return () => clearInterval(t); }, [load]);
  const count = c?.messages.length ?? 0;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [count]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try { await api(path, { method: "POST", body: JSON.stringify({ body }) }); setDraft(""); await load(); onSent(); }
    catch (err) { setError((err as Error).message); }
    setSending(false);
  }

  if (error && !c) return <div className="grid flex-1 place-items-center p-6 text-sm text-paper/60">{error}</div>;
  if (!c) return <div className="grid flex-1 place-items-center text-paper/50"><Spinner /></div>;
  const price = c.offer.amount !== null ? `${c.offer.currency} ${c.offer.amount.toLocaleString("en")}` : c.offer.budget;
  return (
    <>
      <header className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
        <button onClick={onBack} aria-label="Back to conversations" className="grid size-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06] md:hidden"><ArrowLeft size={18} /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{c.with}</p>
          <p className="truncate text-xs text-paper/50">{c.offer.brand} · {c.offer.product}{price ? ` · ${price}` : ""} · {c.offer.status === "accepted" ? "deal agreed" : c.offer.status}</p>
        </div>
        {c.draftPlanId && <Button variant="soft" onClick={() => openVideos(c.draftPlanId!)} className="shrink-0"><Clapperboard size={15} /> <span className="hidden sm:inline">Make videos</span></Button>}
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {!c.messages.length && <p className="mx-auto max-w-sm text-center text-sm text-paper/50">
          {c.draftPlanId ? "Deal agreed. Send your drafts here: the brand approves them or asks for changes before you post."
            : c.as === "artist" ? "Ask the brand about the product, the brief, dates or usage before you apply." : "Ask about the song, their audience or ideas for the videos."}</p>}
        {c.messages.map((m) => m.kind === "draft" && m.draft ? (
          <DraftCard key={m.id} m={m} draft={m.draft} canReview={c.as === "brand"} path={path} onDone={() => { load(); onSent(); }}
            onEdit={c.draftPlanId ? () => openVideos(c.draftPlanId!) : undefined} />
        ) : m.kind === "review" && m.review ? (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[78%] rounded-2xl border px-3.5 py-2 text-sm ${m.review.decision === "approved" ? "border-leaf/40 bg-leaf/10" : "border-[#f0b36a]/40 bg-[#f0b36a]/10"}`}>
              <p className={`flex items-center gap-1.5 text-xs font-semibold ${m.review.decision === "approved" ? "text-leaf" : "text-[#c98a3c]"}`}>
                {m.review.decision === "approved" ? <><Check size={13} /> Draft approved</> : <><PencilLine size={13} /> Changes requested</>}
                <span className="font-normal text-paper/40">{when(m.at)}</span></p>
              {m.body && <p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>}
            </div>
          </div>
        ) : (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${m.mine ? "rounded-br-md bg-leaf text-ink" : "rounded-bl-md bg-white/[0.07]"}`}>
              {m.body}<span className={`ml-2 align-bottom text-[10px] ${m.mine ? "text-ink/60" : "text-paper/40"}`}>{when(m.at)}</span>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {picking && c.draftPlanId && <DraftPicker planId={c.draftPlanId} path={path} note={draft} onClose={() => setPicking(false)} onSent={() => { setPicking(false); setDraft(""); load(); onSent(); }} />}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-white/[0.07] p-3">
        {c.draftPlanId && <Button type="button" variant="soft" onClick={() => setPicking((p) => !p)} aria-expanded={picking} aria-label="Send a draft video" title="Send a draft video" className="min-h-11 px-3"><Clapperboard size={16} /></Button>}
        <label className="sr-only" htmlFor="chat-draft">Message</label>
        <textarea id="chat-draft" value={draft} onChange={(e) => setDraft(e.target.value)} rows={1} maxLength={2000} placeholder={`Message ${c.with}`}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-white/10 bg-ink px-3 py-2.5 text-sm" />
        <Button type="submit" disabled={sending || !draft.trim()} aria-label="Send" className="min-h-11">{sending ? <Spinner /> : <Send size={16} />}</Button>
      </form>
      {error && <p role="alert" className="px-4 pb-2 text-xs text-red-400">{error}</p>}
    </>
  );
}

const STATUS: Record<DraftStatus, { label: string; cls: string }> = {
  pending: { label: "Waiting for review", cls: "bg-white/[0.08] text-paper/70" },
  approved: { label: "Approved", cls: "bg-leaf/15 text-leaf" },
  changes: { label: "Changes requested", cls: "bg-[#f0b36a]/15 text-[#c98a3c]" },
};

// A draft video in the thread: playable inline; the brand approves it or asks for changes with a note.
function DraftCard({ m, draft, canReview, path, onDone, onEdit }: { m: Message; draft: Draft; canReview: boolean; path: string; onDone(): void; onEdit?(): void }) {
  const [mode, setMode] = useState<"" | "changes">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function review(decision: "approved" | "changes") {
    setBusy(true); setError("");
    try { await api(`${path}/drafts/${m.id}/review`, { method: "POST", body: JSON.stringify({ decision, note }) }); setMode(""); setNote(""); onDone(); }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const st = STATUS[draft.status];
  return (
    <div className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
      <figure className="w-48 max-w-[85%] overflow-hidden sm:w-56 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08]">
        {"removed" in draft ? <div className="grid aspect-[9/16] place-items-center p-4 text-center text-xs text-paper/50">This video was removed or needs a new render.</div>
          : <video src={draft.url} controls playsInline preload="metadata" className="aspect-[9/16] w-full bg-[#000] object-contain" aria-label={`Draft video, ${draft.label}`} />}
        <figcaption className="space-y-2 p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-paper/70"><Clapperboard size={13} aria-hidden /> Draft{"label" in draft ? ` · ${draft.label}` : ""}</span>
            <span className="text-[10px] text-paper/40">{when(m.at)}</span>
          </div>
          <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>{st.label}</span>
          {"changedSince" in draft && draft.changedSince && <p className="text-[11px] text-paper/50">Edited since it was sent: the player shows the latest render.</p>}
          {m.body && <p className="whitespace-pre-wrap break-words text-paper/85">{m.body}</p>}
          {canReview && draft.status === "pending" && !("removed" in draft) && (mode === "changes" ? (
            <div className="space-y-2">
              <textarea autoFocus value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} placeholder="What should change? e.g. show the can in the first 3 seconds"
                className="w-full rounded-xl border border-white/10 bg-ink px-3 py-2 text-sm" />
              <div className="flex gap-2">
                <Button onClick={() => review("changes")} disabled={busy || !note.trim()} className="flex-1">{busy ? <Spinner /> : "Send notes"}</Button>
                <Button variant="ghost" onClick={() => setMode("")} disabled={busy}><X size={14} /></Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button onClick={() => review("approved")} disabled={busy} className="flex-1">{busy ? <Spinner /> : <><Check size={14} /> Approve</>}</Button>
              <Button variant="soft" onClick={() => setMode("changes")} disabled={busy} className="flex-1">Ask for changes</Button>
            </div>
          ))}
          {onEdit && draft.status === "changes" && <Button variant="soft" onClick={onEdit} className="w-full"><PencilLine size={14} /> Edit video</Button>}
          {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
        </figcaption>
      </figure>
    </div>
  );
}

// Lists the campaign's rendered videos; picking one posts it as a draft (the message box text goes along as a note).
function DraftPicker({ planId, path, note, onClose, onSent }: { planId: string; path: string; note: string; onClose(): void; onSent(): void }) {
  const [videos, setVideos] = useState<PlanVideo[] | null>(null);
  const { setPlanId } = useStudio();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api<{ videos: PlanVideo[] }>(`/videos?planId=${planId}`).then((r) => setVideos(r.videos)).catch((e) => setError(e.message)); }, [planId]);
  const ready = videos?.filter((v) => v.downloadUrl) ?? [];
  async function send(videoId: string) {
    setBusy(videoId); setError("");
    try { await api(`${path}/drafts`, { method: "POST", body: JSON.stringify({ videoId, note }) }); onSent(); }
    catch (e) { setError((e as Error).message); }
    setBusy("");
  }
  return (
    <div className="border-t border-white/[0.07] px-3 pt-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold">Send a draft for review</p>
        <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06]"><X size={16} /></button>
      </div>
      {!videos && !error ? <div className="py-4 text-center text-paper/50"><Spinner /></div>
        : !ready.length ? <p className="pb-3 text-sm text-paper/60">No finished videos yet. <Link to="/videos" onClick={() => setPlanId(planId)} className="text-leaf underline-offset-2 hover:underline">Make and render one in Videos</Link>, then send it here.</p>
        : <ul className="flex gap-3 overflow-x-auto pb-3">{ready.map((v) => (
            <li key={v.videoId} className="w-32 shrink-0">
              <video src={`${v.downloadUrl}&inline=1`} muted playsInline preload="metadata" className="aspect-[9/16] w-full rounded-xl bg-[#000] object-cover" />
              <Button variant="soft" onClick={() => send(v.videoId)} disabled={!!busy} className="mt-1.5 w-full min-h-9 px-2 text-xs">
                {busy === v.videoId ? <Spinner /> : `${v.market} · post ${v.index + 1}`}</Button>
            </li>))}</ul>}
      {note.trim() && ready.length > 0 && <p className="pb-2 text-xs text-paper/50">Your message goes with it as a note.</p>}
      {error && <p role="alert" className="pb-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
