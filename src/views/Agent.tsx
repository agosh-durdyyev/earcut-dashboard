import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowUp, CalendarDays, Check, CircleAlert, Clapperboard, Copy, Link2, MessageSquareText, Palette, Plus, Sparkles, Wrench } from "lucide-react";
import { api, streamPost, TEMPLATE_LABEL } from "../api";
import { useStudio } from "../store";
import { Button, MarketBadge, Select, Spinner } from "../ui";

type Ui = { role: "user" | "assistant"; text: string } | { role: "tool"; name: string; input: any; ok: boolean; result: any; pending?: boolean; id?: string };
type ChatSummary = { chatId: string; title: string; updatedAt: string };

const SUGGESTIONS = [
  "Write 3 POV hooks for the selected song",
  "Make 5 English and 5 Romanian videos for the selected song",
  "Make the videos more cinematic, with word-by-word lyrics",
  "Make the Spanish hooks more playful",
];
// Composer shortcuts (like a media toolbar): each one drafts a message to finish and send.
const QUICK: { icon: typeof Sparkles; label: string; draft?: string; to?: string }[] = [
  { icon: Link2, label: "Add song from link", to: "/songs" },
  { icon: CalendarDays, label: "Prepare a campaign plan", draft: "Prepare a campaign plan for the selected song in English and Romanian, " },
  { icon: Sparkles, label: "Write hooks", draft: "Write 5 hooks for the selected song that " },
  { icon: Palette, label: "Change the look", draft: "Change the look of the selected plan's videos: " },
  { icon: Clapperboard, label: "Open videos", to: "/videos" },
];
const TOOL_LABEL: Record<string, string> = {
  list_songs: "Looked at your songs", get_song: "Read the song", write_hooks: "Wrote hooks", list_plans: "Looked at your plans",
  get_plan: "Read the plan", create_plan: "Wrote the videos' hooks", update_post: "Updated a post", set_campaign_dates: "Set campaign dates", set_release_date: "Set the release date", set_look: "Changed the video look",
};

export default function AgentView() {
  const { songs, plans, songId, planId, setSongId, setPlanId, refresh, loaded, loadErrors } = useStudio();
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [chatId, setChatId] = useState<string>("new");
  const [ui, setUi] = useState<Ui[]>([]);
  const [text, setText] = useState("");
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const loadChats = useCallback(() => api<{ chats: ChatSummary[] }>("/agent/chats").then((r) => setChats(r.chats)).catch(() => {}), []);
  useEffect(() => { loadChats(); }, [loadChats]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [ui]);

  async function openChat(id: string) {
    if (busy) return;
    setChatId(id);
    if (id === "new") return setUi([]);
    const r = await api<{ ui: Ui[] }>(`/agent/chats/${id}`);
    setUi(r.ui);
  }

  async function send(message: string) {
    const msg = message.trim();
    if (!msg || busy) return;
    setText(""); setBusy(true);
    setUi((u) => [...u, { role: "user", text: msg }]);
    let changed = false;
    try {
      await streamPost(`/agent/chats/${chatId}/messages`, { text: msg, context: { songId, planId } }, (event, data) => {
        if (event === "chat") setChatId(data.chatId);
        else if (event === "text") setUi((u) => {
          const last = u[u.length - 1];
          return last?.role === "assistant" ? [...u.slice(0, -1), { ...last, text: last.text + data.delta }] : [...u, { role: "assistant", text: data.delta }];
        });
        else if (event === "tool_start") setUi((u) => [...u, { role: "tool", id: data.id, name: data.name, input: data.input, ok: true, result: null, pending: true }]);
        else if (event === "tool_result") {
          if (["create_plan", "update_post", "set_campaign_dates"].includes(data.name)) changed = true;
          setUi((u) => u.map((x) => (x.role === "tool" && x.id === data.id ? { ...x, ok: data.ok, result: data.result, pending: false } : x)));
        } else if (event === "error") setUi((u) => [...u, { role: "assistant", text: `Error: ${data.message}` }]);
      });
    } catch (e) {
      setUi((u) => [...u, { role: "assistant", text: `Error: ${(e as Error).message}` }]);
    } finally {
      setBusy(false); loadChats();
      if (changed) refresh();
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      {/* Context column */}
      <aside aria-label="Agent context" className="grid shrink-0 grid-cols-2 gap-3 border-b border-white/[0.07] p-4 md:flex md:w-64 md:flex-col md:gap-5 md:border-r md:border-b-0 md:p-5">
        <div><p className="mb-2 text-xs font-medium text-paper/70">Song</p>
          {songs.length ? (
            <Select label="Song" value={songId ?? ""} onChange={setSongId} className="w-full">
              {songs.map((s) => <option key={s.songId} value={s.songId}>{s.title ?? "Untitled"}{s.artist ? ` · ${s.artist}` : ""}</option>)}
            </Select>
          ) : !loaded || loadErrors.songs ? <ContextStatus text={!loaded ? "Loading songs…" : "Song list unavailable"} />
            : <ContextLink to="/songs">Upload a song</ContextLink>}
        </div>
        <div><p className="mb-2 text-xs font-medium text-paper/70">Plan</p>
          {plans.length ? (
            <Select label="Plan" value={planId ?? ""} onChange={setPlanId} className="w-full">
              {plans.map((p) => <option key={p.planId} value={p.planId}>{p.song.title} · {p.markets.join(", ")}</option>)}
            </Select>
          ) : !loaded || loadErrors.plans ? <ContextStatus text={!loaded ? "Loading plans…" : "Plan list unavailable"} />
            : songs.length ? <ContextLink to="/calendar">Create a plan</ContextLink> : <ContextStatus text="Upload a song first" />}
        </div>
        {(loadErrors.songs || loadErrors.plans) && <div className="col-span-2 space-y-2">
          <p role="alert" className="text-sm text-[#f0a3ad]">Some lists couldn’t load.</p>
          <Button variant="soft" disabled={retrying} onClick={async () => { setRetrying(true); try { await refresh(); } finally { setRetrying(false); } }}>{retrying ? "Retrying…" : "Try again"}</Button>
        </div>}
      </aside>

      {/* Chat */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto max-w-3xl space-y-4">
            {!ui.length && (
              <div className="pt-6">
                <p className="text-lg">Hi, I'm the Earcut agent.</p>
                <p className="mt-3 text-paper/70">I can find hooks for your song, write hooks and captions in English and Romanian, direct the look of your videos, and edit or approve posts. Choose a song or plan, then tell me what you need.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => <button key={s} onClick={() => send(s)} className="min-h-10 rounded-xl border border-white/10 px-3 text-left text-sm text-paper/80 hover:border-leaf hover:text-paper">{s}</button>)}
                </div>
              </div>
            )}
            {ui.map((m, i) => m.role === "tool" ? <ToolCard key={i} t={m} />
              : m.role === "user" ? <div key={i} className="flex justify-end"><p className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-paper px-4 py-2.5 text-ink">{m.text}</p></div>
              : <div key={i} className="group"><Prose text={m.text} />
                  <button type="button" onClick={() => void navigator.clipboard.writeText(m.text)} aria-label="Copy reply" title="Copy"
                    className="mt-1 grid size-8 place-items-center rounded-lg text-paper/40 opacity-0 transition hover:bg-white/[0.06] hover:text-paper group-hover:opacity-100 focus-visible:opacity-100"><Copy size={14} /></button></div>)}
            {busy && ui[ui.length - 1]?.role === "user" && <p className="flex items-center gap-2 text-sm text-paper/50"><Spinner /> Thinking…</p>}
            <div ref={end} />
          </div>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="border-t border-white/[0.07] p-4">
          <div className="mx-auto mb-2 flex max-w-3xl flex-wrap gap-1.5">
            {QUICK.map((q) => (
              <button key={q.label} type="button" onClick={() => (q.to ? navigate(q.to) : (setText(q.draft!), document.querySelector<HTMLTextAreaElement>("textarea[aria-label=Message]")?.focus()))}
                className="flex min-h-8 items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 text-xs font-medium text-paper/75 hover:bg-white/10 hover:text-paper"><q.icon size={13} /> {q.label}</button>
            ))}
          </div>
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl bg-ink p-2 ring-1 ring-white/10 focus-within:ring-leaf">
            <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
              rows={1} placeholder="Ask the agent… e.g. “move all drop-day posts in Spain to 21:00”" aria-label="Message"
              className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-paper/35" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid h-11 w-11 place-items-center rounded-xl bg-leaf text-ink disabled:opacity-40">{busy ? <Spinner /> : <ArrowUp size={18} />}</button>
          </div>
        </form>
      </section>

      {/* History */}
      <aside className="hidden w-64 shrink-0 flex-col border-l border-white/[0.07] p-4 lg:flex">
        <Button onClick={() => openChat("new")} disabled={busy}><Plus size={16} /> Start a new chat</Button>
        <p className="mb-2 mt-5 text-xs font-medium text-paper/50">Recent chats</p>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {chats.map((c) => (
            <button key={c.chatId} onClick={() => openChat(c.chatId)} className={`flex w-full items-start gap-2 rounded-xl p-2.5 text-left text-sm ${c.chatId === chatId ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"}`}>
              <MessageSquareText size={15} className="mt-0.5 shrink-0 text-paper/40" /><span className="line-clamp-2">{c.title}</span>
            </button>
          ))}
          {!chats.length && <p className="text-xs text-paper/40">No chats yet.</p>}
        </div>
      </aside>
    </div>
  );
}

function ContextStatus({ text }: { text: string }) {
  return <p className="flex min-h-11 items-center rounded-xl border border-white/10 px-3 text-sm text-paper/65">{text}</p>;
}

function ContextLink({ to, children }: { to: string; children: string }) {
  return <Link to={to} className="flex min-h-11 items-center rounded-xl border border-leaf/35 bg-leaf/10 px-3 text-sm font-medium text-paper hover:bg-leaf/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf">{children}</Link>;
}

// Minimal, safe markdown: **bold** and line breaks only (React escapes everything else).
function Prose({ text }: { text: string }) {
  return (
    <div className="max-w-[90%] space-y-2 leading-relaxed text-paper/90">
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="whitespace-pre-wrap">{para.split(/(\*\*[^*]+\*\*)/g).map((part, j) => part.startsWith("**") && part.endsWith("**") ? <strong key={j} className="text-paper">{part.slice(2, -2)}</strong> : part)}</p>
      ))}
    </div>
  );
}

function ToolCard({ t }: { t: Extract<Ui, { role: "tool" }> }) {
  const navigate = useNavigate();
  const { setPlanId } = useStudio();
  const head = (
    <div className="flex items-center gap-2 text-xs text-paper/55">
      {t.pending ? <Spinner /> : t.ok ? <Check size={14} className="text-leaf" /> : <CircleAlert size={14} className="text-[#f0a3ad]" />}
      <Wrench size={12} /><span>{TOOL_LABEL[t.name] ?? t.name}</span>
    </div>
  );
  if (t.pending || !t.result) return <div className="rounded-xl border border-white/[0.07] px-3 py-2">{head}</div>;
  if (!t.ok) return <div className="rounded-xl border border-[#C84B5C]/30 px-3 py-2">{head}<p className="mt-1 text-sm text-[#f0a3ad]">{t.result.error}</p></div>;
  const r = t.result;
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-ink p-4">
      {head}
      {t.name === "write_hooks" && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-paper/45">{TEMPLATE_LABEL[r.template] ?? r.template}{r.language ? ` · ${r.language}` : ""}</p>
          {r.hooks.map((h: any, i: number) => <div key={i} className="rounded-xl bg-white/[0.04] p-3"><p className="font-semibold">{h.text}</p><p className="mt-1 text-xs text-paper/50">{h.angle.replace("_", " ")} · {h.why}</p></div>)}
        </div>
      )}
      {(t.name === "create_plan" || t.name === "get_plan") && r.markets && (
        <div className="mt-3">
          <p className="font-semibold">{r.song?.title} — {r.markets.length} market{r.markets.length > 1 ? "s" : ""}, {r.markets.reduce((n: number, m: any) => n + m.posts.length, 0)} posts</p>
          <div className="mt-2 flex flex-wrap gap-1.5">{r.markets.map((m: any) => <MarketBadge key={m.market} code={m.market} />)}</div>
          <Button variant="soft" className="mt-3" onClick={() => { setPlanId(r.planId); navigate("/calendar"); }}><CalendarDays size={16} /> Open in calendar</Button>
        </div>
      )}
      {t.name === "update_post" && r.post && (
        <div className="mt-3 flex items-start gap-3 text-sm">
          <MarketBadge code={r.market} />
          <div><p className="font-semibold">{r.post.hook}</p><p className="mt-1 text-xs text-paper/50">Day {r.post.day} · {r.post.time} · {TEMPLATE_LABEL[r.post.template] ?? r.post.template} · <span className="capitalize">{r.post.status}</span></p></div>
        </div>
      )}
      {t.name === "set_release_date" && <p className="mt-2 text-sm">Release date: <strong>{r.releaseDate}</strong></p>}
      {t.name === "list_songs" && <p className="mt-2 text-sm text-paper/70">{r.songs.length} song{r.songs.length === 1 ? "" : "s"}</p>}
      {t.name === "list_plans" && <p className="mt-2 text-sm text-paper/70">{r.plans.length} plan{r.plans.length === 1 ? "" : "s"}</p>}
    </div>
  );
}
