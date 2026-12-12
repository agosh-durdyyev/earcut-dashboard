import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { CalendarDays, Check, Clapperboard, LayoutGrid, List, X } from "lucide-react";
import { api, MARKET_COLOR, TEMPLATE_LABEL, type CampaignWindow, type Channel, type Plan, type Post, type PostStatus, type Promotion, type Video } from "../api";
import { Preview } from "../video/Preview";
import { EditVideoText } from "../video/TextEditor";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";

const STATUSES: PostStatus[] = ["draft", "approved", "scheduled", "posted"];
const CHANNELS: Record<Channel, string> = { instagram: "Instagram Reels", tiktok: "TikTok", youtube: "YouTube Shorts" };
const PROMOTIONS: Record<Promotion, string> = { organic: "Organic", boost: "Optional boost" };
const STATUS_STYLE: Record<PostStatus, string> = { draft: "bg-white/30", approved: "bg-leaf", scheduled: "bg-[#5B9BD5]", posted: "bg-paper" };
const field = "w-full rounded-xl border border-white/10 bg-ink px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-leaf";
const dateField = `${field} min-h-11 [color-scheme:dark]`;
const dateLabel = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
type Item = Post & { market: string; index: number };
const itemKey = ({ market, index }: Pick<Item, "market" | "index">) => `${market}-${index}`;

function postDate(campaign: CampaignWindow, post: Post) {
  if (post.scheduledDate) return post.scheduledDate;
  const start = Date.parse(campaign.start);
  const days = (Date.parse(campaign.end) - start) / 86_400_000;
  const offset = Math.round(days * Math.max(0, Math.min(9, post.day + 3)) / 9);
  return new Date(start + offset * 86_400_000).toISOString().slice(0, 10);
}

export default function CalendarView() {
  const { plans, planId, loaded } = useStudio();
  const navigate = useNavigate();
  const accepted = plans.filter((plan) => plan.offerAccepted);
  const selected = accepted.find((plan) => plan.planId === planId) ?? accepted[0];
  if (!loaded) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;
  if (!selected) return <Empty icon={<CalendarDays />} title="Schedule a paid partnership" text="Your campaign calendar opens when a brand offer is accepted." action={<Button onClick={() => navigate("/deals")}>Browse offers</Button>} />;
  return <CampaignCalendar key={selected.planId} planId={selected.planId} />;
}

function CampaignCalendar({ planId }: { planId: string }) {
  const { plans, setPlanId } = useStudio();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [status, setStatus] = useState<PostStatus | "all">("all");
  const [open, setOpen] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const trigger = useRef<HTMLElement | null>(null);
  const mutating = useRef(false);
  const dragged = useRef<Item | null>(null);
  const [over, setOver] = useState("");

  useEffect(() => {
    let mounted = true;
    api<Plan>(`/plan/${planId}`).then((loaded) => {
      if (!mounted) return;
      setPlan(loaded);
      setStart(loaded.campaign?.start ?? "");
      setEnd(loaded.campaign?.end ?? "");
    }).catch((e) => { if (mounted) setError(e.message); });
    return () => { mounted = false; };
  }, [planId, attempt]);

  async function save(path: string, patch: unknown) {
    if (mutating.current) return false;
    mutating.current = true;
    setSaving(true); setError("");
    try { setPlan(await api<Plan>(path, { method: "PATCH", body: JSON.stringify(patch) })); return true; }
    catch (e) { setError((e as Error).message); return false; }
    finally { mutating.current = false; setSaving(false); }
  }
  function patchPost(item: Item, patch: Partial<Post>) {
    return save(`/plan/${planId}/posts`, { market: item.market, index: item.index, ...patch });
  }
  function closeEditor() {
    setOpen(undefined); setError("");
    requestAnimationFrame(() => trigger.current?.focus());
  }

  const campaign = plan?.campaign;
  const all = (plan?.markets ?? []).flatMap((market) => market.posts.flatMap((post, index) => post.removed ? [] : [{ ...post, market: market.market, index }]));
  const selected = all.find((item) => itemKey(item) === open);
  const items = all.filter((item) => status === "all" || item.status === status).sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const groups = new Map<string, Item[]>();
  if (campaign) {
    groups.set(campaign.start, []);
    groups.set(campaign.end, []);
    for (const item of items) {
      const date = postDate(campaign, item);
      const group = groups.get(date) ?? [];
      group.push(item);
      groups.set(date, group);
    }
  } else groups.set("", items);
  const scheduled = all.filter((item) => item.status === "scheduled").length;
  const posted = all.filter((item) => item.status === "posted").length;

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      <section className={`min-w-0 flex-1 flex-col ${selected ? "hidden lg:flex" : "flex"}`}>
        <header className="shrink-0 space-y-4 border-b border-white/[0.07] p-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Campaign calendar</h2>
              {plan?.deal && <p className="mt-1 text-sm font-medium text-leaf">Paid partnership · {plan.deal.brand}</p>}
            </div>
            <Select label="Campaign" value={planId} onChange={(id) => !mutating.current && setPlanId(id)} className="w-full sm:w-64">
              {plans.filter((p) => p.offerAccepted).map((p) => <option key={p.planId} value={p.planId}>{p.song.title} · {p.markets.join(", ")}</option>)}
            </Select>
          </div>
          {plan && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void save(`/plan/${planId}`, { campaign: { start, end } }); }}>
            <label className="min-w-32 flex-1 text-xs text-paper/65 sm:flex-none">Campaign start
              <input type="date" className={`${dateField} mt-1`} required value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="min-w-32 flex-1 text-xs text-paper/65 sm:flex-none">Campaign end
              <input type="date" className={`${dateField} mt-1`} required value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
            </label>
            <Button type="submit" disabled={saving || !start || !end || (start === campaign?.start && end === campaign.end)}>Save dates</Button>
          </form>}
        </header>
        {plan && <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 sm:px-6">
          <p className="text-xs text-paper/65">{all.length} posts · {scheduled} scheduled · {posted} posted</p>
          <div className="flex items-center gap-2">
            <Select label="Filter by status" value={status} onChange={(value) => setStatus(value as typeof status)}><option value="all">All posts</option>{STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</Select>
            <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")} className="rounded-lg p-2.5 text-paper/70 aria-pressed:bg-sel aria-pressed:text-on-sel"><LayoutGrid size={16} /></button>
            <button type="button" aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")} className="rounded-lg p-2.5 text-paper/70 aria-pressed:bg-sel aria-pressed:text-on-sel"><List size={16} /></button>
          </div>
        </div>}
        {error && !selected && <div role="alert" className="mx-4 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error} {!plan && <Button variant="soft" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Retry</Button>}</div>}
        {!plan ? !error && <div className="grid flex-1 place-items-center"><Spinner /></div> : (
          <div className={`min-h-0 flex-1 overflow-y-auto p-4 sm:px-6 ${view === "grid" ? "grid auto-rows-min items-start gap-3 md:grid-cols-2 xl:grid-cols-3" : "space-y-3"}`}>
            {[...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, posts]) => (
              <section key={date} className={`space-y-2 rounded-2xl border p-3 ${over === date && date ? "border-leaf bg-leaf/10" : "border-white/10 bg-ink/40"}`}
                onDragOver={(e) => { if (date && dragged.current && !saving) { e.preventDefault(); setOver(date); } }}
                onDrop={(e) => { e.preventDefault(); const item = dragged.current; dragged.current = null; setOver(""); if (date && item) void patchPost(item, { scheduledDate: date }); }}>
                <h3 className="text-sm font-semibold text-paper/85">{date ? dateLabel.format(new Date(date)) : "Posts without dates"}{date && date === campaign?.start && <small className="ml-2 text-leaf">Start</small>}{date && date === campaign?.end && <small className="ml-2 text-leaf">End</small>}</h3>
                {[...posts].sort((a, b) => a.time.localeCompare(b.time)).map((item) => (
                  <button type="button" key={itemKey(item)} draggable={!!date && !saving} onDragStart={(e) => { dragged.current = item; e.dataTransfer.setData("text/plain", itemKey(item)); }} onDragEnd={() => { dragged.current = null; setOver(""); }}
                    onClick={() => { trigger.current = document.activeElement as HTMLElement; setOpen(itemKey(item)); }} aria-pressed={itemKey(item) === open}
                    className="w-full rounded-xl border border-white/10 bg-ink px-3 py-2.5 text-left hover:border-white/30 focus-visible:outline-2 focus-visible:outline-leaf aria-pressed:border-leaf/70"
                    style={{ borderLeft: `3px solid ${MARKET_COLOR[item.market] ?? "#9AA3AE"}` }}>
                    <span className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-paper/65"><MarketBadge code={item.market} small />{item.time}<span className="ml-auto flex items-center gap-1 capitalize"><span className={`size-1.5 rounded-full ${STATUS_STYLE[item.status]}`} />{item.status}</span></span>
                    <span className="line-clamp-2 text-sm font-semibold">{item.hook}</span>
                    <span className="mt-1 block text-xs text-paper/55">{item.platform ? CHANNELS[item.platform] : "Choose platform"} · {PROMOTIONS[item.promotion ?? "organic"]}</span>
                  </button>
                ))}
                {!posts.length && <p className="text-xs text-paper/50">No posts scheduled</p>}
              </section>
            ))}
          </div>
        )}
      </section>
      {selected && <PostEditor key={itemKey(selected)} item={selected} campaign={campaign} brand={plan?.deal?.brand} planId={planId} onClose={closeEditor} onSave={(patch) => patchPost(selected, patch)} saving={saving} error={error} />}
    </div>
  );
}

function PostEditor({ item, campaign, brand, planId, onClose, onSave, saving, error }: { item: Item; campaign?: CampaignWindow; brand?: string; planId: string; onClose(): void; onSave(p: Partial<Post>): Promise<boolean>; saving: boolean; error: string }) {
  const { markets } = useStudio();
  const heading = useRef<HTMLHeadingElement>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [videoError, setVideoError] = useState("");
  const [hook, setHook] = useState(item.hook);
  const [caption, setCaption] = useState(item.caption);
  const [time, setTime] = useState(item.time);
  const defaultDate = campaign ? postDate(campaign, item) : "";
  const [date, setDate] = useState(defaultDate);
  const [status, setStatus] = useState(item.status);
  const [platform, setPlatform] = useState<Channel | "">(item.platform ?? "");
  const [promotion, setPromotion] = useState<Promotion>(item.promotion ?? "organic");
  const textChanged = hook.trim() !== item.hook || caption.trim() !== item.caption;
  const dirty = textChanged || time !== item.time || date !== defaultDate || status !== item.status || platform !== (item.platform ?? "") || promotion !== (item.promotion ?? "organic");
  useEffect(() => { heading.current?.focus(); }, []);

  async function preview() {
    setLoadingVideo(true); setVideoError("");
    try { setVideo(await api<Video>("/videos", { method: "POST", body: JSON.stringify({ planId, market: item.market, index: item.index }) })); }
    catch (e) { setVideoError((e as Error).message); }
    finally { setLoadingVideo(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const patch: Partial<Post> = { hook: hook.trim(), caption: caption.trim(), time, status, promotion };
    if (date && date !== defaultDate) patch.scheduledDate = date;
    if (platform) patch.platform = platform;
    if (await onSave(patch) && textChanged) setVideo(null);
  }

  return (
    <aside aria-labelledby="calendar-post-heading" className="flex min-h-0 min-w-0 flex-1 flex-col bg-panel lg:w-[23rem] lg:flex-none lg:border-l lg:border-white/[0.07]"
      onKeyDown={(e) => { if (e.key === "Escape" && e.target instanceof Element && !e.target.closest("dialog")) onClose(); }}>
      <header className="flex shrink-0 items-center gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <MarketBadge code={item.market} />
        <div className="min-w-0"><h2 id="calendar-post-heading" ref={heading} tabIndex={-1} className="font-semibold outline-none">Edit campaign post</h2><p className="text-xs text-leaf">Paid partnership{brand ? ` · ${brand}` : ""}</p></div>
        <Button type="button" variant="ghost" onClick={onClose} aria-label="Close post editor" className="ml-auto !px-2.5"><X size={18} /></Button>
      </header>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
        <fieldset disabled={saving} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0 text-xs text-paper/65">Post date
              <input type="date" required={!!campaign} disabled={!campaign} value={date} min={campaign?.start} max={campaign?.end} onChange={(e) => setDate(e.target.value)} className={`${dateField} mt-1 disabled:opacity-40`} />
            </label>
            <label className="min-w-0 text-xs text-paper/65">Local time
              <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={`${dateField} mt-1`} />
            </label>
            <label className="col-span-2 text-xs text-paper/65">Platform
              <Select label="Platform" value={platform} onChange={(value) => setPlatform(value as Channel)} className="mt-1 w-full"><option value="" disabled>Choose platform</option>{Object.entries(CHANNELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select>
            </label>
            <label className="text-xs text-paper/65">Promotion
              <Select label="Promotion" value={promotion} onChange={(value) => setPromotion(value as Promotion)} className="mt-1 w-full">{Object.entries(PROMOTIONS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select>
            </label>
            <label className="text-xs text-paper/65">Status
              <Select label="Status" value={status} onChange={(value) => setStatus(value as PostStatus)} className="mt-1 w-full">{STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</Select>
            </label>
          </div>
          <p className="text-xs text-paper/55">{markets[item.market]?.tz?.replaceAll("_", " ")}{promotion === "boost" ? " · Boost the published post on the selected platform." : ""}</p>
          {video ? <div className="mx-auto w-48 max-w-full space-y-2"><Preview spec={video.spec} audioUrl={video.previewAudioUrl ?? video.audioUrl} voiceoverUrl={video.voiceoverUrl} /><EditVideoText video={video} onSaved={setVideo} /></div>
            : <Button type="button" variant="soft" className="w-full" onClick={preview} disabled={loadingVideo}>{loadingVideo ? <Spinner /> : <Clapperboard size={16} />} Preview video</Button>}
          {videoError && <p role="alert" className="text-sm text-[#f0a3ad]">{videoError}</p>}
          <label className="block text-xs text-paper/65">Opening line<textarea required maxLength={200} value={hook} onChange={(e) => setHook(e.target.value)} rows={2} className={`${field} mt-1 block`} /></label>
          <label className="block text-xs text-paper/65">Caption<textarea maxLength={500} value={caption} onChange={(e) => setCaption(e.target.value)} rows={3} className={`${field} mt-1 block`} /></label>
          <p className="text-xs text-paper/55">{TEMPLATE_LABEL[item.template] ?? item.template} · Post {item.index + 1}. Use the paid partnership label when you publish.</p>
        </fieldset>
        <footer className="shrink-0 space-y-2 border-t border-white/[0.07] p-3 sm:p-4">
          {error && <p role="alert" className="text-sm text-[#f0a3ad]">{error}</p>}
          <Button type="submit" className="w-full" disabled={!dirty || !hook.trim() || !time || saving}>{saving ? <Spinner /> : <Check size={16} />} {saving ? "Saving…" : "Save post"}</Button>
        </footer>
      </form>
    </aside>
  );
}
