import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, MessagesSquare, Send } from "lucide-react";
import { useSearchParams } from "react-router";
import { api } from "../api";
import { Button, Empty, Spinner } from "../ui";
import type { Role } from "../auth";
import { conversationForRole, threadsForRole } from "../messaging";

// Inbox between brands and artists: one conversation per offer and artist. Polls while open.
type Thread = { offerId: string; artistId: string; product: string; brand: string; status: string; with: string; as: "brand" | "artist"; last: { body: string; at: string; mine: boolean } | null; unread: number };
type Message = { id: string; mine: boolean; body: string; at: string };
type Conversation = { as: "brand" | "artist"; with: string; offer: { brand: string; product: string; status: string; amount: number | null; currency: string; budget: string | null }; messages: Message[] };

const POLL_MS = 5000;
const when = (iso: string) => {
  const d = new Date(iso), today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" });
};

export default function MessagesView({ role }: { role: Role }) {
  const [params, setParams] = useSearchParams();
  const offer = params.get("offer"), artist = params.get("artist");
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [error, setError] = useState("");
  const loadThreads = useCallback(() => api<{ threads: Thread[] }>("/threads").then((r) => {
    setThreads(threadsForRole(r.threads, role)); setError("");
  }).catch((e) => setError(e.message)), [role]);
  useEffect(() => { loadThreads(); const t = setInterval(loadThreads, POLL_MS); return () => clearInterval(t); }, [loadThreads]);
  const open = (t: Pick<Thread, "offerId" | "artistId">) => setParams({ offer: t.offerId, artist: t.artistId });

  return (
    <div className="flex h-full min-h-0">
      <aside className={`${offer ? "hidden md:flex" : "flex"} w-full min-w-0 flex-col border-r border-white/[0.07] md:w-80`}>
        <h2 className="px-4 pb-2 pt-4 text-lg font-bold">Messages</h2>
        {error && <p role="alert" className="px-4 py-2 text-sm text-red-400">{error}</p>}
        {!threads ? !error && <div className="grid flex-1 place-items-center text-paper/50"><Spinner /></div>
          : !threads.length ? <div className="p-4"><Empty icon={<MessagesSquare />} title="No conversations yet" text={role === "brand" ? "When artists contact you or apply to your offers, their conversations appear here. You can message an artist from their application." : "Message a brand from an offer to discuss the brief, budget or dates."} /></div>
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
        {offer && artist ? <Chat key={`${role}:${offer}:${artist}`} role={role} offerId={offer} artistId={artist} onBack={() => setParams({})} onSent={loadThreads} />
          : <div className="grid flex-1 place-items-center p-6 text-center text-sm text-paper/50">Pick a conversation.</div>}
      </section>
    </div>
  );
}

function Chat({ role, offerId, artistId, onBack, onSent }: { role: Role; offerId: string; artistId: string; onBack(): void; onSent(): void }) {
  const [c, setC] = useState<Conversation | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const path = `/threads/${encodeURIComponent(offerId)}/${encodeURIComponent(artistId)}`;
  const load = useCallback(() => api<Conversation>(path).then((r) => {
    try { setC(conversationForRole(r, role)); setError(""); }
    catch (e) { setC(null); setError((e as Error).message); }
  }).catch((e) => setError(e.message)), [path, role]);
  useEffect(() => { load(); const t = setInterval(load, POLL_MS); return () => clearInterval(t); }, [load]);
  const count = c?.messages.length ?? 0;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [count]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending || !c || c.as !== role) return;
    setSending(true);
    try { await api(path, { method: "POST", body: JSON.stringify({ body }) }); setDraft(""); await load(); onSent(); }
    catch (err) { setError((err as Error).message); }
    setSending(false);
  }

  if (error && !c) return <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center text-sm text-paper/60"><p role="alert">{error}</p><Button variant="soft" onClick={onBack}>Back to conversations</Button></div>;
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
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {!c.messages.length && <p className="mx-auto max-w-sm text-center text-sm text-paper/50">
          {c.as === "artist" ? "Ask the brand about the product, the brief, dates or usage before you apply." : "Ask about the song, their audience or ideas for the videos."}</p>}
        {c.messages.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${m.mine ? "rounded-br-md bg-leaf text-ink" : "rounded-bl-md bg-white/[0.07]"}`}>
              {m.body}<span className={`ml-2 align-bottom text-[10px] ${m.mine ? "text-ink/60" : "text-paper/40"}`}>{when(m.at)}</span>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex items-end gap-2 border-t border-white/[0.07] p-3">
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
