import { cleanTitle } from "../video/EarcutVideo";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { CalendarDays, Check, Clapperboard, LayoutGrid, List, Plus, Sparkles, X } from "lucide-react";
import { api, MARKET_COLOR, TEMPLATE_LABEL, type Plan, type Post, type PostStatus, type Video } from "../api";
import { Preview } from "../video/Preview";
import { EditVideoText } from "../video/TextEditor";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";
import { MakeVideos } from "./MakeVideos";

const DAYS = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const STATUSES: PostStatus[] = ["draft", "approved", "scheduled", "posted"];
const STATUS_STYLE: Record<PostStatus, string> = { draft: "bg-white/30", approved: "bg-leaf", scheduled: "bg-[#5B9BD5]", posted: "bg-paper" };
type Item = Post & { market: string; index: number };

const dayLabel = (d: number) => (d === 0 ? "Release day" : d === -1 ? "Day before" : d === 1 ? "Day after" : d < 0 ? `${-d} days before` : `${d} days after`);
function realDate(release: string | undefined, d: number) {
  if (!release) return "";
  const [y, m, day] = release.split("-").map(Number);
  return new Date(y, m - 1, day + d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export default function CalendarView() {
  const { plans, songs, planId, loaded } = useStudio();
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const navigate = useNavigate();
  const selected = plans.find((p) => p.planId === planId) ?? plans[0];

  if (!loaded) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;

  return (
    <>
      {selected ? <ReleaseCalendar key={selected.planId} planId={selected.planId} view={view} onView={setView} onCreate={() => setCreating(true)} />
        : <Empty icon={<CalendarDays />} title="Nothing scheduled yet" text={songs.length ? "Make videos for a song to start a release calendar." : "Add a song first."}
          action={songs.length ? <Button onClick={() => setCreating(true)}><Plus size={16} /> Make videos</Button> : <Button onClick={() => navigate("/songs")}>Upload a song</Button>} />}
      {creating && <MakeVideos onClose={() => setCreating(false)} />}
    </>
  );
}

const itemKey = ({ market, index }: Pick<Item, "market" | "index">) => `${market}-${index}`;
const TOGGLE = "rounded-lg px-2.5 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-leaf";
const ACTIVE = "bg-paper font-semibold text-ink";
const INACTIVE = "text-paper/70 hover:bg-white/[0.07] hover:text-paper";

function ReleaseCalendar({ planId, view, onView, onCreate }: { planId: string; view: "grid" | "list"; onView(view: "grid" | "list"): void; onCreate(): void }) {
  const { plans, setPlanId, refresh } = useStudio();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [status, setStatus] = useState<PostStatus | "all">("all");
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const trigger = useRef<HTMLElement | null>(null);
  const mutating = useRef(false);

  useEffect(() => {
    let active = true;
    api<Plan>(`/plan/${planId}`).then((data) => {
      if (active) setPlan(data);
    }).catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [planId, attempt]);

  const allItems = (plan?.markets ?? []).flatMap((market) => market.posts.map((post, index) => ({ ...post, market: market.market, index })));
  const visible = allItems.filter((post) => !hidden.includes(post.market));
  const items = visible.filter((post) => status === "all" || post.status === status)
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const selected = allItems.find((post) => itemKey(post) === open);
  const release = plan?.releaseDate;

  async function save(path: string, patch: unknown) {
    if (mutating.current) return false;
    mutating.current = true;
    setSaving(true);
    setError("");
    try {
      setPlan(await api<Plan>(path, { method: "PATCH", body: JSON.stringify(patch) }));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      mutating.current = false;
      setSaving(false);
    }
  }

  function patchPost(item: Item, patch: Partial<Post>) {
    return save(`/plan/${planId}/posts`, { market: item.market, index: item.index, ...patch });
  }

  function openPost(item: Item) {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(itemKey(item));
  }

  function closePost() {
    setOpen(undefined);
    setError("");
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      <section className={`@container/calendar min-w-0 flex-1 flex-col ${selected ? "hidden lg:flex" : "flex"}`}>
        <header className="shrink-0 space-y-3 border-b border-white/[0.07] p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">Release calendar</h2>
              <p className="text-xs text-paper/60">{release ? `Release on ${realDate(release, 0)}` : "Add a release date to see calendar dates."}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="soft" onClick={onCreate}><Plus size={16} /> Make videos</Button>
              <Button variant="ghost" onClick={() => navigate("/agent")}><Sparkles size={16} /> Ask the agent</Button>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
            <label className="min-w-32 flex-1 @min-[38rem]/calendar:max-w-80">
              <span className="mb-1 block text-xs font-medium text-paper/65">Plan</span>
              <Select label="Plan" value={planId} onChange={(id) => !mutating.current && setPlanId(id)} className="w-full">
                {plans.map((p) => <option key={p.planId} value={p.planId}>{cleanTitle(p.song.title, p.song.artist).title} · {p.song.artist}{p.markets.length ? ` (${p.markets.join(", ")})` : ""}</option>)}
              </Select>
            </label>
            {plan && <label className="min-w-32">
              <span className="mb-1 block text-xs font-medium text-paper/65">Release date</span>
              <input type="date" value={release ?? ""} disabled={saving} onChange={async (e) => {
                if (await save(`/plan/${planId}`, { releaseDate: e.target.value || null })) void refresh();
              }} className="min-h-11 w-full rounded-xl border border-white/15 bg-ink px-3 text-sm text-paper [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-leaf" />
            </label>}
            {plan && plan.markets.length > 1 && <div className="min-w-0">
              <p className="mb-1 text-xs font-medium text-paper/65">Languages</p>
              <div role="group" aria-label="Filter by language" className="flex flex-wrap gap-1">
                {plan.markets.map((m) => {
                  const on = !hidden.includes(m.market);
                  return <button key={m.market} aria-pressed={on} onClick={() => setHidden((current) => on ? [...current, m.market] : current.filter((x) => x !== m.market))}
                    className={`${TOGGLE} min-h-11 border border-white/10 ${on ? "bg-white/10 text-paper" : INACTIVE}`}><MarketBadge code={m.market} small /> {m.name}</button>;
                })}
              </div>
            </div>}
          </div>
        </header>
        {plan && <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:px-4">
          <div role="group" aria-label="Filter by status" className="flex max-w-full flex-wrap gap-0.5 rounded-xl bg-ink p-1">
            {(["all", ...STATUSES] as const).map((s) => <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s}
              className={`${TOGGLE} capitalize ${status === s ? ACTIVE : INACTIVE}`}>
              {s} <span className="opacity-65">{s === "all" ? visible.length : visible.filter((post) => post.status === s).length}</span>
            </button>)}
          </div>
          <div role="group" aria-label="Calendar layout" className="flex gap-0.5 rounded-xl bg-ink p-1">
            <button onClick={() => onView("grid")} aria-pressed={view === "grid"} className={`${TOGGLE} flex items-center gap-1.5 ${view === "grid" ? ACTIVE : INACTIVE}`}><LayoutGrid size={14} /> Grid</button>
            <button onClick={() => onView("list")} aria-pressed={view === "list"} className={`${TOGGLE} flex items-center gap-1.5 ${view === "list" ? ACTIVE : INACTIVE}`}><List size={14} /> List</button>
          </div>
        </div>}
        {error && !selected && <div role="alert" className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">
          {error}{!plan && <Button variant="soft" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Retry</Button>}
        </div>}
        {!plan ? !error && <div role="status" className="grid flex-1 place-items-center text-paper/50"><span className="sr-only">Loading the release plan</span><Spinner /></div>
          : view === "grid" ? <Week items={items} release={release} selected={open} onOpen={openPost} onMove={(item, day) => void patchPost(item, { day })} saving={saving} />
          : <ListView items={items} release={release} selected={open} onOpen={openPost} />}
      </section>
      {selected && <Editor key={itemKey(selected)} item={selected} release={release} planId={planId} onClose={closePost}
        onSave={(patch) => patchPost(selected, patch)} saving={saving} error={error} />}
    </div>
  );
}

function PostCard({ it, selected, onOpen, onDragStart, onDragEnd }: { it: Item; selected: boolean; onOpen(it: Item): void; onDragStart?: React.DragEventHandler<HTMLButtonElement>; onDragEnd?(): void }) {
  return (
    <button draggable={!!onDragStart} onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={() => onOpen(it)} aria-pressed={selected}
      className={`w-full rounded-xl border bg-ink p-3 text-left transition hover:border-white/30 focus-visible:outline-2 focus-visible:outline-leaf ${selected ? "border-leaf/70" : "border-white/10"}`}
      style={{ borderLeft: `3px solid ${MARKET_COLOR[it.market] ?? "#9AA3AE"}` }}>
      <span className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-paper/65">
        <MarketBadge code={it.market} small /><span>{it.time}</span>
        <span className="ml-auto flex items-center gap-1.5 capitalize"><span className={`size-1.5 rounded-full ${STATUS_STYLE[it.status]}`} />{it.status}</span>
      </span>
      <span className="line-clamp-3 text-sm font-semibold [overflow-wrap:anywhere]">{it.hook}</span>
      <span className="mt-1.5 block truncate text-xs text-paper/55">{TEMPLATE_LABEL[it.template] ?? it.template}</span>
    </button>
  );
}

function Week({ items, release, selected, onOpen, onMove, saving }: { items: Item[]; release?: string; selected?: string; onOpen(it: Item): void; onMove(it: Item, day: number): void; saving: boolean }) {
  const [dragged, setDragged] = useState<Item | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const days = [...new Set([...DAYS, ...items.map((item) => item.day)])].sort((a, b) => a - b);
  function endDrag() { setOver(null); setDragged(null); }

  return (
    <>
      <p className="shrink-0 px-3 pt-2 text-xs text-paper/55 sm:px-4">{items.length ? "Open a post to preview or reschedule it. You can also drag it to another day." : "No posts match these filters."}</p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid min-h-full gap-2.5 p-3 sm:p-4 @min-[18rem]/calendar:grid-cols-2 @min-[33rem]/calendar:grid-cols-3 @min-[48rem]/calendar:grid-cols-5">
          {days.map((day) => {
            const date = realDate(release, day);
            const posts = items.filter((it) => it.day === day);
            const target = !saving && !!dragged && DAYS.includes(day);
            return <div key={day} onDragOver={target ? (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOver(day); } : undefined}
              onDragLeave={(e) => { if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setOver(null); }}
              onDrop={target ? (e) => { e.preventDefault(); endDrag(); if (dragged.day !== day) onMove(dragged, day); } : undefined}
              className={`min-h-36 min-w-0 space-y-2 rounded-2xl border p-2.5 ${over === day ? "border-leaf bg-leaf/15" : day === 0 ? "border-leaf/40 bg-leaf/[0.08]" : "border-white/[0.06] bg-white/[0.025]"}`}>
              <header className="px-0.5">
                <h3 className={`text-sm font-bold ${day === 0 ? "text-leaf" : ""}`}>{date || dayLabel(day)}</h3>
                {date && <p className="text-xs text-paper/55">{dayLabel(day)}</p>}
              </header>
              {posts.length ? posts.map((it) => <PostCard key={itemKey(it)} it={it} onOpen={onOpen} selected={itemKey(it) === selected}
                onDragStart={saving ? undefined : (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", it.hook); setDragged(it); }} onDragEnd={endDrag} />)
                : <p className="px-0.5 text-xs text-paper/45">No posts</p>}
            </div>;
          })}
        </div>
      </div>
    </>
  );
}

function ListView({ items, release, selected, onOpen }: { items: Item[]; release?: string; selected?: string; onOpen(it: Item): void }) {
  if (!items.length) return <p className="p-4 text-sm text-paper/60">No posts match these filters.</p>;
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 sm:p-4">
      {[...new Set(items.map((item) => item.day))].map((day) => (
        <section key={day}>
          <h3 className={`mb-2 text-sm font-semibold ${day === 0 ? "text-leaf" : "text-paper/75"}`}>{realDate(release, day) ? `${realDate(release, day)} · ` : ""}{dayLabel(day)}</h3>
          <div className="grid gap-2 @min-[30rem]/calendar:grid-cols-2 @min-[48rem]/calendar:grid-cols-3">
            {items.filter((it) => it.day === day).map((it) => <PostCard key={itemKey(it)} it={it} onOpen={onOpen} selected={itemKey(it) === selected} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function Editor({ item, release, planId, onClose, onSave, saving, error }: { item: Item; release?: string; planId: string; onClose(): void; onSave(p: Partial<Post>): Promise<boolean>; saving: boolean; error: string }) {
  const { markets } = useStudio();
  const heading = useRef<HTMLHeadingElement>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [videoError, setVideoError] = useState("");
  const [hook, setHook] = useState(item.hook);
  const [caption, setCaption] = useState(item.caption);
  const [time, setTime] = useState(item.time);
  const [day, setDay] = useState(item.day);
  const [status, setStatus] = useState(item.status);
  const days = DAYS.includes(item.day) ? DAYS : [...DAYS, item.day].sort((a, b) => a - b);
  const dirty = hook.trim() !== item.hook || caption.trim() !== item.caption || time !== item.time || day !== item.day || status !== item.status;
  const field = "w-full rounded-xl border border-white/10 bg-ink px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-leaf";
  useEffect(() => { heading.current?.focus(); }, []);

  async function preview() {
    setLoadingVideo(true); setVideoError("");
    try { setVideo(await api<Video>("/videos", { method: "POST", body: JSON.stringify({ planId, market: item.market, index: item.index }) })); }
    catch (e) { setVideoError((e as Error).message); }
    finally { setLoadingVideo(false); }
  }

  async function submit() {
    if (!dirty || !hook.trim() || !time || saving) return;
    const textChanged = hook.trim() !== item.hook || caption.trim() !== item.caption;
    const patch: Partial<Post> = {};
    if (hook.trim() !== item.hook) patch.hook = hook.trim();
    if (caption.trim() !== item.caption) patch.caption = caption.trim();
    if (time !== item.time) patch.time = time;
    if (day !== item.day) patch.day = day;
    if (status !== item.status) patch.status = status;
    if (await onSave(patch) && textChanged) setVideo(null);
  }

  return (
    <aside aria-labelledby="calendar-post-heading" className="flex min-h-0 min-w-0 flex-1 flex-col bg-panel lg:w-[23rem] lg:flex-none lg:border-l lg:border-white/[0.07]"
      onKeyDown={(e) => { if (e.key === "Escape" && e.target instanceof Element && !e.target.closest("dialog")) onClose(); }}>
      <header className="flex shrink-0 items-center gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <MarketBadge code={item.market} />
        <div className="min-w-0">
          <h2 id="calendar-post-heading" ref={heading} tabIndex={-1} className="font-semibold outline-none">Edit post</h2>
          <p className="text-xs text-paper/60">{TEMPLATE_LABEL[item.template] ?? item.template} · Post {item.index + 1}</p>
        </div>
        <Button type="button" variant="ghost" onClick={onClose} aria-label="Close post editor" className="ml-auto !px-2.5"><X size={18} /></Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <fieldset disabled={saving} className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="min-w-0 text-xs text-paper/65">Posting day
                <Select label="Posting day" value={String(day)} onChange={(value) => setDay(Number(value))} className="mt-1 w-full">
                  {days.map((d) => <option key={d} value={d}>{realDate(release, d) || dayLabel(d)}{release && d === 0 ? " · Release day" : ""}</option>)}
                </Select>
              </label>
              <label className="min-w-0 text-xs text-paper/65">Local time
                <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={`${field} mt-1 min-h-11 [color-scheme:dark]`} />
              </label>
              <label className="col-span-2 text-xs text-paper/65">Status
                <Select label="Status" value={status} onChange={(value) => setStatus(value as PostStatus)} className="mt-1 w-full">
                  {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                </Select>
              </label>
            </div>
            <p className="text-xs text-paper/55">{markets[item.market]?.tz ? `Time zone: ${markets[item.market].tz.replaceAll("_", " ")}. ` : ""}Status is tracked in Earcut.</p>
            {video ? <div className="mx-auto w-48 max-w-full space-y-2"><Preview spec={video.spec} audioUrl={video.previewAudioUrl ?? video.audioUrl} voiceoverUrl={video.voiceoverUrl} /><EditVideoText video={video} onSaved={setVideo} /></div>
              : <Button type="button" variant="soft" className="w-full" onClick={preview} disabled={loadingVideo}>{loadingVideo ? <Spinner /> : <Clapperboard size={16} />} {loadingVideo ? "Loading preview…" : "Preview video"}</Button>}
            {videoError && <p role="alert" className="text-sm text-[#f0a3ad]">{videoError}</p>}
            <label className="block text-xs text-paper/65">Hook (first on-screen line)
              <textarea required maxLength={200} value={hook} onChange={(e) => setHook(e.target.value)} rows={2} className={`${field} mt-1 block font-semibold text-paper`} />
            </label>
            <label className="block text-xs text-paper/65">Caption
              <textarea maxLength={500} value={caption} onChange={(e) => setCaption(e.target.value)} rows={3} className={`${field} mt-1 block text-paper`} />
            </label>
            <div className="space-y-1 rounded-xl bg-white/[0.04] p-3 text-xs text-paper/65">
              <p><span className="font-semibold text-paper">Goal</span> {item.goal}</p>
              <p><span className="font-semibold text-paper">Angle</span> {item.angle.replaceAll("_", " ")}</p>
            </div>
          </fieldset>
        </div>
        <div className="shrink-0 space-y-2 border-t border-white/[0.07] p-3 sm:p-4">
          {error && <p role="alert" className="text-sm text-[#f0a3ad]">{error}</p>}
          <div className="flex gap-2">
            <Button type="button" className="flex-1" onClick={submit} disabled={!dirty || !hook.trim() || !time || saving}>{saving ? <Spinner /> : <Check size={16} />} {saving ? "Saving…" : "Save changes"}</Button>
            <Button type="button" variant="ghost" onClick={onClose}>Close</Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
