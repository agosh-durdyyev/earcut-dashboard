import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight, CalendarCheck, CalendarDays, Check, Clapperboard, Copy, Download, X } from "lucide-react";
import { api, MARKET_COLOR, TEMPLATE_LABEL, type CampaignWindow, type Channel, type Plan, type Post, type PostStatus, type Promotion, type Video } from "../api";
import { Preview } from "../video/Preview";
import { DEMO_ADS } from "../demoAds";
import { EditVideoText } from "../video/TextEditor";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";

const STATUSES: PostStatus[] = ["draft", "approved", "scheduled", "posted"];
const CHANNELS: Record<Channel, string> = { instagram: "Instagram Reels", tiktok: "TikTok", youtube: "YouTube Shorts" };
const PROMOTIONS: Record<Promotion, string> = { organic: "Organic", boost: "Optional boost" };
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

const isoDay = (d: Date) => d.toLocaleDateString("en-CA");
const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);
const PLATFORM_SHORT: Record<Channel, string> = { tiktok: "TikTok", instagram: "Reels", youtube: "Shorts" };

function CampaignCalendar({ planId }: { planId: string }) {
  const { plans, setPlanId } = useStudio();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [editingDates, setEditingDates] = useState(false);
  const [open, setOpen] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [files, setFiles] = useState<Record<string, Video>>({});
  const [copied, setCopied] = useState("");
  const [brands, setBrands] = useState<Record<string, string>>({});
  const trigger = useRef<HTMLElement | null>(null);
  const mutating = useRef(false);

  useEffect(() => {
    let mounted = true;
    api<{ videos: Video[] }>(`/videos?planId=${planId}`).then(({ videos }) => {
      if (mounted) setFiles(Object.fromEntries(videos.map((v) => [itemKey(v), v])));
    }).catch(() => {});
    api<{ offers: { planId: string | null; acceptedByMe: boolean; deal: { brand: string } }[] }>("/offers").then(({ offers }) => {
      if (mounted) setBrands(Object.fromEntries(offers.filter((o) => o.planId && o.acceptedByMe).map((o) => [o.planId!, o.deal.brand])));
    }).catch(() => {});
    return () => { mounted = false; };
  }, [planId]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let loaded = await api<Plan>(`/plan/${planId}`);
      // The deal sets the campaign: if no dates were chosen yet, run from today to the brand's due date
      // (two weeks when the offer has no usable due date).
      if (!loaded.campaign && loaded.offerAccepted) {
        const today = isoDay(new Date());
        const { offers } = await api<{ offers: { planId: string | null; acceptedByMe: boolean; details?: { deadline?: string } }[] }>("/offers").catch(() => ({ offers: [] }));
        const due = offers.find((o) => o.planId === planId && o.acceptedByMe)?.details?.deadline?.slice(0, 10);
        const end = due && /^\d{4}-\d{2}-\d{2}$/.test(due) && due >= today ? due : addDays(today, 13);
        loaded = await api<Plan>(`/plan/${planId}`, { method: "PATCH", body: JSON.stringify({ campaign: { start: today, end } }) });
      }
      if (!mounted) return;
      setPlan(loaded);
      setStart(loaded.campaign?.start ?? "");
      setEnd(loaded.campaign?.end ?? "");
      const first = loaded.markets.flatMap((m) => m.posts.flatMap((p, index) => p.removed ? [] : [{ ...p, market: m.market, index }]))
        .sort((a, b) => (loaded.campaign ? postDate(loaded.campaign, a).localeCompare(postDate(loaded.campaign, b)) : 0) || a.time.localeCompare(b.time))[0];
      if (first && window.matchMedia("(min-width: 1024px)").matches) setOpen((o) => o ?? itemKey(first));
    })().catch((e) => { if (mounted) setError(e.message); });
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
  async function scheduleAll(drafts: Item[]) {
    if (mutating.current) return;
    mutating.current = true; setBulk(true); setSaving(true); setError("");
    try {
      let latest: Plan | null = null;
      for (const item of drafts) {
        latest = await api<Plan>(`/plan/${planId}/posts`, { method: "PATCH", body: JSON.stringify({ market: item.market, index: item.index, status: "scheduled", ...(item.platform ? {} : { platform: "tiktok" }) }) });
      }
      if (latest) setPlan(latest);
    } catch (e) { setError((e as Error).message); setAttempt((n) => n + 1); }
    finally { mutating.current = false; setBulk(false); setSaving(false); }
  }
  function closeEditor() {
    setOpen(undefined); setError("");
    requestAnimationFrame(() => trigger.current?.focus());
  }

  const campaign = plan?.campaign;
  const all = (plan?.markets ?? []).flatMap((market) => market.posts.flatMap((post, index) => post.removed ? [] : [{ ...post, market: market.market, index }]));
  const selected = all.find((item) => itemKey(item) === open);
  const dated = all.map((item) => ({ item, date: campaign ? postDate(campaign, item) : "" }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.item.time.localeCompare(b.item.time));
  const days = new Map<string, Item[]>();
  for (const { item, date } of dated) days.set(date, [...(days.get(date) ?? []), item]);
  const drafts = all.filter((item) => item.status === "draft" || item.status === "approved");
  const scheduled = all.filter((item) => item.status === "scheduled").length;
  const posted = all.filter((item) => item.status === "posted").length;
  const allPosted = all.length > 0 && posted === all.length;

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      <section className={`min-w-0 flex-1 flex-col ${selected ? "hidden lg:flex" : "flex"}`}>
        <header className="shrink-0 space-y-4 border-b border-white/[0.07] p-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-bold">Schedule and post</h2>
              <p className="mt-1 text-sm text-paper/65">
                {plan?.deal && <span className="font-medium text-leaf">Paid partnership · {plan.deal.brand}</span>}
                {campaign && !editingDates && <>
                  <span className="text-paper/30"> · </span>{dateLabel.format(new Date(campaign.start))} – {dateLabel.format(new Date(campaign.end))}
                  <button type="button" className="ml-2 font-medium text-paper/80 underline underline-offset-2 hover:text-paper" onClick={() => setEditingDates(true)}>Change</button>
                </>}
              </p>
            </div>
            {plans.filter((p) => p.offerAccepted).length > 1 && <Select label="Campaign" value={planId} onChange={(id) => !mutating.current && setPlanId(id)} className="w-full sm:w-64">
              {plans.filter((p) => p.offerAccepted).map((p) => <option key={p.planId} value={p.planId}>{p.song.title} · {brands[p.planId] ?? p.markets.join(", ")}</option>)}
            </Select>}
          </div>
          {editingDates && <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await save(`/plan/${planId}`, { campaign: { start, end } })) setEditingDates(false); }}>
            <label className="min-w-32 flex-1 text-xs text-paper/65 sm:flex-none">Campaign start
              <input type="date" className={`${dateField} mt-1`} required value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="min-w-32 flex-1 text-xs text-paper/65 sm:flex-none">Campaign end
              <input type="date" className={`${dateField} mt-1`} required value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
            </label>
            <Button type="submit" disabled={saving || !start || !end}>Save</Button>
            <Button type="button" variant="ghost" onClick={() => { setEditingDates(false); setStart(campaign?.start ?? ""); setEnd(campaign?.end ?? ""); }}>Cancel</Button>
          </form>}
          {plan && all.length > 0 && <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-48 flex-1">
              <div className="flex h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                <span className="bg-paper" style={{ width: `${(posted / all.length) * 100}%` }} />
                <span className="bg-[#5B9BD5]" style={{ width: `${(scheduled / all.length) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-xs tabular-nums text-paper/65">{all.length} videos · {scheduled} scheduled · {posted} posted</p>
              <p className="mt-0.5 text-xs text-paper/50">This is your posting plan. Earcut never posts for you: download each video and post it from your own account on its day.</p>
            </div>
            {allPosted ? <Button onClick={() => navigate("/deals?view=campaigns")}>Go to invoice <ArrowRight size={16} /></Button>
              : drafts.length > 0 ? <Button onClick={() => void scheduleAll(drafts)} disabled={saving || !campaign}>{bulk ? <Spinner /> : <CalendarCheck size={16} />} Schedule {drafts.length === all.length ? `all ${all.length}` : `${drafts.length} more`}</Button>
              : <p className="text-sm text-paper/70">Post each video from your account, then mark it posted.</p>}
          </div>}
        </header>
        {error && !selected && <div role="alert" className="mx-4 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error} {!plan && <Button variant="soft" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Retry</Button>}</div>}
        {!plan ? !error && <div className="grid flex-1 place-items-center"><Spinner /></div> : (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:px-6">
            {[...days.entries()].map(([date, posts]) => (
              <section key={date}>
                <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-paper/55">
                  {date ? dateLabel.format(new Date(date)) : "Dates"}
                  {date && date === isoDay(new Date()) && <span className="rounded-full bg-leaf/20 px-2 py-0.5 normal-case tracking-normal text-leaf">Today</span>}
                </h3>
                <ul className="space-y-2">
                  {posts.map((item) => (
                    <li key={itemKey(item)} className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-ink px-3 py-2.5 ${itemKey(item) === open ? "border-leaf/70" : "border-white/10 hover:border-white/25"}`}
                      style={{ borderLeft: `3px solid ${MARKET_COLOR[item.market] ?? "#9AA3AE"}` }}>
                      <button type="button" className="flex min-w-0 flex-1 basis-64 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-leaf"
                        onClick={() => { trigger.current = document.activeElement as HTMLElement; setOpen(itemKey(item)); }} aria-pressed={itemKey(item) === open}>
                        <span className="w-11 shrink-0 text-sm font-semibold tabular-nums">{item.time}</span>
                        <MarketBadge code={item.market} small />
                        <span className="line-clamp-1 min-w-0 text-sm font-medium">{item.hook}</span>
                      </button>
                      <div className="flex items-center gap-1" role="group" aria-label="Platform">
                        {(Object.keys(PLATFORM_SHORT) as Channel[]).map((ch) => (
                          <button key={ch} type="button" aria-pressed={(item.platform ?? "tiktok") === ch} disabled={saving || item.status === "posted"}
                            onClick={() => (item.platform ?? "tiktok") !== ch && void patchPost(item, { platform: ch })}
                            className="rounded-full px-2.5 py-1 text-xs text-paper/55 hover:text-paper aria-pressed:bg-white/10 aria-pressed:text-paper disabled:opacity-60">{PLATFORM_SHORT[ch]}</button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        {(() => { const f = files[itemKey(item)]; const ad = DEMO_ADS[planId]; return ad
                          ? <a href={ad.src} download className="flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-paper/80 hover:bg-white/[0.06] hover:text-paper" title="Download MP4"><Download size={14} /> MP4</a>
                          : f?.downloadUrl && !f.stale
                          ? <a href={f.downloadUrl} className="flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-paper/80 hover:bg-white/[0.06] hover:text-paper" title="Download MP4"><Download size={14} /> MP4</a>
                          : <button type="button" onClick={() => { setPlanId(planId); navigate("/videos"); }} className="min-h-8 rounded-full px-2.5 text-xs text-paper/55 hover:bg-white/[0.06] hover:text-paper" title="Render this video in Campaign videos">Render</button>; })()}
                        <button type="button" aria-label="Copy caption" title="Copy caption" className="grid size-8 place-items-center rounded-full text-paper/55 hover:bg-white/[0.06] hover:text-paper"
                          onClick={() => { void navigator.clipboard?.writeText(item.caption).then(() => { setCopied(itemKey(item)); setTimeout(() => setCopied(""), 1500); }); }}>
                          {copied === itemKey(item) ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>
                      {item.status === "posted" ? <span className="flex items-center gap-1 text-xs font-medium text-paper/80"><Check size={14} /> Posted</span>
                        : item.status === "scheduled" ? <Button variant="soft" className="!min-h-8 !px-3 !py-1 text-xs" disabled={saving} onClick={() => void patchPost(item, { status: "posted" })}>Mark posted</Button>
                        : <span className="flex items-center gap-1.5 text-xs text-paper/55"><span className="size-1.5 rounded-full bg-white/30" />Draft</span>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {!all.length && <p className="text-sm text-paper/60">No videos in this campaign yet. Make them in Campaign videos first.</p>}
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
  const [platform, setPlatform] = useState<Channel | "">(item.platform ?? "tiktok");
  const [promotion, setPromotion] = useState<Promotion>(item.promotion ?? "organic");
  const textChanged = hook.trim() !== item.hook || caption.trim() !== item.caption;
  const dirty = textChanged || time !== item.time || date !== defaultDate || status !== item.status || platform !== (item.platform ?? "tiktok") || promotion !== (item.promotion ?? "organic");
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
          {DEMO_ADS[planId] ? <div className="mx-auto w-full max-w-[17rem]"><video src={DEMO_ADS[planId].src} controls playsInline className="aspect-[9/16] w-full rounded-xl bg-ink object-cover" /></div>
            : video ? <div className="mx-auto w-full max-w-[17rem] space-y-2"><Preview spec={video.spec} audioUrl={video.previewAudioUrl ?? video.audioUrl} voiceoverUrl={video.voiceoverUrl} /><EditVideoText video={video} onSaved={setVideo} /></div>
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
