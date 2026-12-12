import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { CalendarDays, Check, Clapperboard, LayoutGrid, List, Plus, Sparkles, X } from "lucide-react";
import { api, MARKET_COLOR, TEMPLATE_LABEL, type Brief, type Plan, type Post, type PostStatus, type Video } from "../api";
import { Preview } from "../video/Preview";
import { EditVideoText } from "../video/TextEditor";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";
import { BriefPicker, defaultBrief } from "./Look";

const DAYS = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const STATUSES: PostStatus[] = ["draft", "approved", "scheduled", "posted"];
const STATUS_STYLE: Record<PostStatus, string> = { draft: "bg-white/30", approved: "bg-leaf", scheduled: "bg-[#5B9BD5]", posted: "bg-paper" };
type Item = Post & { market: string; index: number };

const dayLabel = (d: number) => (d === 0 ? "Release day" : d < 0 ? `D${d}`.replace("-", "−") : `D+${d}`);
function realDate(release: string | undefined, d: number) {
  if (!release) return "";
  const [y, m, day] = release.split("-").map(Number);
  return new Date(y, m - 1, day + d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export default function CalendarView() {
  const { plans, songs, planId, setPlanId, refresh, loaded } = useStudio();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [view, setView] = useState<"week" | "list">("week");
  const [status, setStatus] = useState<PostStatus | "all">("all");
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState<Item | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    setPlan(null); setError("");
    if (planId) api<Plan>(`/plan/${planId}`).then(setPlan).catch((e) => setError(e.message));
  }, [planId]);

  const items = useMemo<Item[]>(() => (plan?.markets ?? []).flatMap((m) => m.posts.map((p, index) => ({ ...p, market: m.market, index })))
    .filter((p) => !hidden.includes(p.market) && (status === "all" || p.status === status))
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)), [plan, hidden, status]);

  async function patchPost(it: Item, patch: Partial<Post>) {
    const prev = plan;
    if (plan) setPlan({ ...plan, markets: plan.markets.map((m) => m.market !== it.market ? m : { ...m, posts: m.posts.map((p, i) => (i === it.index ? { ...p, ...patch } : p)) }) });
    try { setPlan(await api<Plan>(`/plan/${plan!.planId}/posts`, { method: "PATCH", body: JSON.stringify({ market: it.market, index: it.index, ...patch }) })); }
    catch (e) { setPlan(prev); setError((e as Error).message); }
  }
  async function setRelease(date: string) {
    try { setPlan(await api<Plan>(`/plan/${plan!.planId}`, { method: "PATCH", body: JSON.stringify({ releaseDate: date || null }) })); refresh(); }
    catch (e) { setError((e as Error).message); }
  }

  if (!loaded) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;
  if (!plans.length)
    return (
      <>
        <Empty icon={<CalendarDays />} title="Plan your first release week" text={songs.length ? "Pick a song and the markets you release in. Earcut writes native hooks and lays them out from D−3 to D+6." : "Upload a song first; Earcut finds its beat and hook, then plans the week."}
          action={songs.length ? <Button onClick={() => setCreating(true)}><Plus size={16} /> New plan</Button> : <Button onClick={() => navigate("/songs")}>Upload a song</Button>} />
        {creating && <NewPlan onClose={() => setCreating(false)} onCreated={(p) => { setCreating(false); refresh().then(() => setPlanId(p.planId)); }} />}
      </>
    );

  const counts = Object.fromEntries(STATUSES.map((s) => [s, (plan?.markets ?? []).reduce((n, m) => n + m.posts.filter((p) => p.status === s).length, 0)]));

  return (
    <div className="flex h-full min-h-0">
      {/* Left column: plan + markets, like a channel list */}
      <aside className="flex w-64 shrink-0 flex-col gap-5 overflow-y-auto border-r border-white/[0.07] p-5">
        <div>
          <p className="mb-2 text-xs font-medium text-paper/50">Plan</p>
          <Select label="Plan" value={planId ?? ""} onChange={setPlanId} className="w-full">
            {plans.map((p) => <option key={p.planId} value={p.planId}>{p.song.title} · {p.markets.join(", ")}</option>)}
          </Select>
          <Button variant="soft" className="mt-2 w-full" onClick={() => setCreating(true)}><Plus size={16} /> New plan</Button>
        </div>
        {plan && (
          <>
            <label className="block">
              <span className="mb-2 block text-xs font-medium text-paper/50">Release date</span>
              <input type="date" value={plan.releaseDate ?? ""} onChange={(e) => setRelease(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base text-paper [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-leaf" />
            </label>
            <div>
              <p className="mb-2 text-xs font-medium text-paper/50">Markets</p>
              <div className="flex flex-col gap-1">
                {plan.markets.map((m) => {
                  const on = !hidden.includes(m.market);
                  return (
                    <button key={m.market} onClick={() => setHidden(on ? [...hidden, m.market] : hidden.filter((x) => x !== m.market))}
                      className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-sm transition ${on ? "bg-white/[0.05]" : "opacity-40"}`}>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: MARKET_COLOR[m.market] }} />
                      <span className="flex-1">{m.name}</span><span className="text-xs text-paper/40">{m.posts.length}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {plan.markets.some((m) => m.localNote) && (
              <div className="space-y-2 text-xs text-paper/50">
                <p className="font-medium">What changed per market</p>
                {plan.markets.map((m) => <p key={m.market}><MarketBadge code={m.market} small /> {m.localNote}</p>)}
              </div>
            )}
          </>
        )}
      </aside>

      {/* Main: toolbar + week grid or list */}
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.07] px-5 py-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{plan ? `${plan.song.title} — ${plan.song.artist}` : "Loading…"}</p>
            <p className="text-xs text-paper/50">{plan?.releaseDate ? `Releases ${realDate(plan.releaseDate, 0)}` : "Set a release date to see real dates"}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-ink p-1 text-sm">
              {(["all", ...STATUSES] as const).map((s) => (
                <button key={s} onClick={() => setStatus(s)} className={`min-h-8 rounded-lg px-3 capitalize ${status === s ? "bg-paper font-semibold text-ink" : "text-paper/60 hover:text-paper"}`}>
                  {s}{s !== "all" && plan ? <span className="ml-1 opacity-60">{counts[s]}</span> : null}
                </button>
              ))}
            </div>
            <div className="flex rounded-xl bg-ink p-1">
              <button aria-label="Week view" onClick={() => setView("week")} className={`grid h-8 w-9 place-items-center rounded-lg ${view === "week" ? "bg-paper text-ink" : "text-paper/60"}`}><LayoutGrid size={16} /></button>
              <button aria-label="List view" onClick={() => setView("list")} className={`grid h-8 w-9 place-items-center rounded-lg ${view === "list" ? "bg-paper text-ink" : "text-paper/60"}`}><List size={16} /></button>
            </div>
            <Button variant="soft" onClick={() => navigate("/agent")}><Sparkles size={16} /> Ask the agent</Button>
          </div>
        </div>
        {error && <p className="mx-5 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
        {!plan ? <div className="grid flex-1 place-items-center text-paper/50"><Spinner /></div>
          : view === "week" ? <Week items={items} release={plan.releaseDate} onOpen={setOpen} onMove={(it, day) => patchPost(it, { day })} />
          : <ListView items={items} release={plan.releaseDate} onOpen={setOpen} />}
      </section>

      {open && plan && <Editor key={`${open.market}-${open.index}`} item={plan.markets.find((m) => m.market === open.market)!.posts[open.index] && { ...plan.markets.find((m) => m.market === open.market)!.posts[open.index], market: open.market, index: open.index }}
        release={plan.releaseDate} planId={plan.planId} onClose={() => setOpen(null)} onSave={(patch) => patchPost(open, patch)} />}
      {creating && <NewPlan onClose={() => setCreating(false)} onCreated={(p) => { setCreating(false); refresh().then(() => setPlanId(p.planId)); }} />}
    </div>
  );
}

function PostCard({ it, onOpen, draggable }: { it: Item; onOpen(it: Item): void; draggable?: boolean }) {
  return (
    <button draggable={draggable} onDragStart={(e) => e.dataTransfer.setData("text/plain", JSON.stringify({ market: it.market, index: it.index }))} onClick={() => onOpen(it)}
      className="w-full rounded-xl border border-white/[0.08] bg-ink p-3 text-left transition hover:border-white/25 focus-visible:outline-2 focus-visible:outline-leaf" style={{ borderLeft: `3px solid ${MARKET_COLOR[it.market]}` }}>
      <div className="mb-1.5 flex min-w-0 items-center gap-2 text-[11px] text-paper/50">
        <MarketBadge code={it.market} small /><span>{it.time}</span>
        <span title={it.status} aria-label={it.status} className={`ml-auto h-2 w-2 shrink-0 rounded-full ${STATUS_STYLE[it.status]}`} />
      </div>
      <p className="line-clamp-4 text-[13px] font-semibold leading-snug">{it.hook}</p>
      <p className="mt-1.5 truncate text-[11px] text-paper/45">{TEMPLATE_LABEL[it.template] ?? it.template}</p>
    </button>
  );
}

function Week({ items, release, onOpen, onMove }: { items: Item[]; release?: string; onOpen(it: Item): void; onMove(it: Item, day: number): void }) {
  const [over, setOver] = useState<number | null>(null);
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="grid grid-cols-[repeat(10,minmax(150px,1fr))] gap-2 p-4">
        {DAYS.map((d) => (
          <div key={d} onDragOver={(e) => { e.preventDefault(); setOver(d); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); const k = JSON.parse(e.dataTransfer.getData("text/plain")); const it = items.find((x) => x.market === k.market && x.index === k.index); if (it && it.day !== d) onMove(it, d); }}
            className={`flex min-h-[60vh] flex-col gap-2 rounded-2xl p-2 transition ${d === 0 ? "bg-leaf/[0.08] ring-1 ring-leaf/30" : "bg-white/[0.025]"} ${over === d ? "ring-2 ring-leaf" : ""}`}>
            <div className="px-1 pb-1 pt-0.5">
              <p className={`text-sm font-bold ${d === 0 ? "text-leaf" : ""}`}>{dayLabel(d)}</p>
              <p className="text-[11px] text-paper/45">{realDate(release, d) || (d < 0 ? "Tease" : d === 0 ? "Drop" : "Momentum")}</p>
            </div>
            {items.filter((it) => it.day === d).map((it) => <PostCard key={`${it.market}-${it.index}`} it={it} onOpen={onOpen} draggable />)}
          </div>
        ))}
      </div>
      <p className="px-5 pb-4 text-xs text-paper/40">Drag a post to another day. Times are local to each market.</p>
    </div>
  );
}

function ListView({ items, release, onOpen }: { items: Item[]; release?: string; onOpen(it: Item): void }) {
  if (!items.length) return <p className="p-8 text-sm text-paper/50">No posts match this filter.</p>;
  return (
    <div className="min-h-0 flex-1 overflow-auto p-4">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-paper/45"><tr><th className="p-2 font-medium">When</th><th className="p-2 font-medium">Market</th><th className="p-2 font-medium">Template</th><th className="p-2 font-medium">Hook</th><th className="p-2 font-medium">Status</th></tr></thead>
        <tbody>
          {items.map((it) => (
            <tr key={`${it.market}-${it.index}`} onClick={() => onOpen(it)} className="cursor-pointer border-t border-white/[0.06] hover:bg-white/[0.03]">
              <td className="whitespace-nowrap p-2">{dayLabel(it.day)} · {it.time}<div className="text-xs text-paper/40">{realDate(release, it.day)}</div></td>
              <td className="p-2"><MarketBadge code={it.market} /></td>
              <td className="whitespace-nowrap p-2 text-paper/70">{TEMPLATE_LABEL[it.template] ?? it.template}</td>
              <td className="p-2 font-medium">{it.hook}<div className="text-xs font-normal text-paper/45">{it.caption}</div></td>
              <td className="p-2"><span className="inline-flex items-center gap-2 capitalize"><span className={`h-2 w-2 rounded-full ${STATUS_STYLE[it.status]}`} />{it.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Editor({ item, release, planId, onClose, onSave }: { item: Item; release?: string; planId: string; onClose(): void; onSave(p: Partial<Post>): void }) {
  const [video, setVideo] = useState<Video | null>(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [videoError, setVideoError] = useState("");
  async function preview() {
    setLoadingVideo(true); setVideoError("");
    try { setVideo(await api<Video>("/videos", { method: "POST", body: JSON.stringify({ planId, market: item.market, index: item.index }) })); }
    catch (e) { setVideoError((e as Error).message); }
    setLoadingVideo(false);
  }
  const [hook, setHook] = useState(item.hook);
  const [caption, setCaption] = useState(item.caption);
  const [time, setTime] = useState(item.time);
  const [day, setDay] = useState(item.day);
  const dirty = hook !== item.hook || caption !== item.caption || time !== item.time || day !== item.day;
  return (
    <aside className="flex w-[380px] shrink-0 flex-col border-l border-white/[0.07] bg-panel">
      <div className="flex items-center gap-2 border-b border-white/[0.07] px-5 py-4">
        <MarketBadge code={item.market} /><span className="text-sm text-paper/60">{TEMPLATE_LABEL[item.template]} · post {item.index + 1}</span>
        <button onClick={onClose} aria-label="Close" className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06]"><X size={18} /></button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {video ? <div className="mx-auto w-56 space-y-2"><Preview spec={video.spec} audioUrl={video.audioUrl} voiceoverUrl={video.voiceoverUrl} /><EditVideoText video={video} onSaved={setVideo} /></div>
          : <Button variant="soft" className="w-full" onClick={preview} disabled={loadingVideo}>{loadingVideo ? <Spinner /> : <Clapperboard size={16} />} Preview video</Button>}
        {videoError && <p className="text-sm text-[#f0a3ad]">{videoError}</p>}
        <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Hook (first on-screen line)</span>
          <textarea value={hook} onChange={(e) => setHook(e.target.value)} rows={3} className="w-full rounded-xl border border-white/10 bg-ink p-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-leaf" /></label>
        <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Caption</span>
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={3} className="w-full rounded-xl border border-white/10 bg-ink p-3 text-base focus-visible:outline-2 focus-visible:outline-leaf" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Day</span>
            <Select label="Day" value={String(day)} onChange={(value) => setDay(Number(value))} className="w-full">
              {DAYS.map((d) => <option key={d} value={d}>{dayLabel(d)}{release ? ` · ${realDate(release, d)}` : ""}</option>)}
            </Select></label>
          <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Local time</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base [color-scheme:dark]" /></label>
        </div>
        <div className="rounded-xl bg-white/[0.03] p-3 text-xs text-paper/55"><p><span className="font-semibold text-paper/80">Goal:</span> {item.goal}</p><p className="mt-1"><span className="font-semibold text-paper/80">Angle:</span> {item.angle.replace("_", " ")}</p></div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-paper/50">Status</p>
          <div className="grid grid-cols-2 gap-2">
            {STATUSES.map((s) => (
              <button key={s} onClick={() => onSave({ status: s })} className={`flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm capitalize ${item.status === s ? "bg-paper font-semibold text-ink" : "bg-white/[0.05] hover:bg-white/10"}`}>
                <span className={`h-2 w-2 rounded-full ${STATUS_STYLE[s]}`} />{s}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-paper/40">Status is tracked in Earcut only; nothing is posted for you.</p>
        </div>
      </div>
      <div className="flex gap-2 border-t border-white/[0.07] p-4">
        <Button className="flex-1" disabled={!dirty} onClick={() => onSave({ hook, caption, time, day })}><Check size={16} /> Save changes</Button>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </div>
    </aside>
  );
}

function NewPlan({ onClose, onCreated }: { onClose(): void; onCreated(p: Plan): void }) {
  const { songs, markets, footage, songId: selected } = useStudio();
  const [brief, setBrief] = useState<Brief>(() => ({ ...defaultBrief(), background: footage ? "footage" : "gradient" }));
  const [songId, setSongId] = useState(selected ?? songs[0]?.songId ?? "");
  const [chosen, setChosen] = useState<string[]>(["RO", "ES", "TR"]);
  const [posts, setPosts] = useState(7);
  const [releaseDate, setReleaseDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    setBusy(true); setError("");
    try { onCreated(await api<Plan>("/plan", { method: "POST", body: JSON.stringify({ songId, markets: chosen, postsPerMarket: posts, releaseDate: releaseDate || undefined, brief }) })); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <div role="dialog" aria-modal aria-label="New plan" className="fixed inset-0 z-20 grid place-items-center bg-black/60 p-4" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-panel p-6">
        <div className="mb-5 flex items-center"><h2 className="text-xl font-bold">New release-week plan</h2>
          <button onClick={onClose} disabled={busy} aria-label="Close" className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06]"><X size={18} /></button></div>
        <div className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Song</span>
            <Select label="Song" value={songId} onChange={setSongId} className="w-full">{songs.map((s) => <option key={s.songId} value={s.songId}>{s.title ?? "Untitled"}{s.artist ? ` — ${s.artist}` : ""}</option>)}</Select></label>
          <div><p className="mb-1.5 text-xs font-medium text-paper/50">Markets ({chosen.length})</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(markets).map(([code, m]) => {
                const on = chosen.includes(code);
                return <button key={code} onClick={() => setChosen(on ? chosen.filter((c) => c !== code) : [...chosen, code])} title={m.language}
                  className={`min-h-10 rounded-xl px-3 text-sm font-semibold transition ${on ? "text-ink" : "bg-white/[0.05] text-paper/70 hover:bg-white/10"}`} style={on ? { background: MARKET_COLOR[code] } : undefined}>{code} <span className="font-normal opacity-70">{m.name}</span></button>;
              })}
            </div></div>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Posts per market</span>
              <input type="number" min={3} max={10} value={posts} onChange={(e) => setPosts(Number(e.target.value))} className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
            <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Release date (optional)</span>
              <input type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base [color-scheme:dark]" /></label>
          </div>
          <div><p className="mb-1.5 text-xs font-medium text-paper/50">Creative brief: how should the videos look?</p>
            <BriefPicker value={brief} onChange={setBrief} footage={footage} /></div>
          {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
          <Button className="w-full" disabled={busy || !songId || !chosen.length} onClick={create}>
            {busy ? <><Spinner /> Writing hooks for {chosen.length} market{chosen.length > 1 ? "s" : ""} and directing the look… (~20 s)</> : <><Sparkles size={16} /> Plan the week</>}
          </Button>
        </div>
      </div>
    </div>
  );
}
