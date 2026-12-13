import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { AlertTriangle, Clapperboard, Download, Film, Mic, MoreHorizontal, Package, Sparkles, Trash2 } from "lucide-react";
import { api, TEMPLATE_LABEL, type Plan, type Video } from "../api";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";
import { Preview } from "../video/Preview";
import { EditVideoText } from "../video/TextEditor";
import { LookPanel } from "./Look";
import { EditSequence } from "../video/SequenceEditor";

const busyStatus = (v: Video) => v.status === "queued" || v.status === "rendering";

// Pitch demo: the Fizz & Co deal on "Versus" plays an ad made ahead of time with the same Higgsfield shots
// (fictional lead, the song's 15 s hook), so the live demo doesn't wait minutes for generation.
const DEMO_AD = { planId: "828bab50-0fa9-4ef6-8756-12eb819b4092", src: "/demo/fizz-sparkling-lime.mp4", product: "https://api.earcut.com/media/deal/97de279c-8e51-4fa9-8b54-2de9679aa3d3.jpg" };
const DEMO_STEPS = ["Reading the brief and the song's hook…", "Writing the shot list from the lyrics…", "Generating shots with Higgsfield (Seedance 2.5)…", "Animating the product shot…", "Cutting every shot on the beat…", "Rendering the MP4…"];

function DemoAd() {
  // Opened from "Start generating with AI" on the deal: the generation starts right away.
  const [params] = useSearchParams();
  const [step, setStep] = useState(() => (params.get("start") ? 0 : -1));
  const done = step >= DEMO_STEPS.length;
  useEffect(() => {
    if (step < 0 || done) return;
    const t = setTimeout(() => setStep((s) => s + 1), step === 2 ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [step, done]);
  const pct = Math.round((Math.max(0, step) / DEMO_STEPS.length) * 100);
  return (
    <div className="mx-auto flex max-w-5xl flex-col items-center gap-8 py-4 sm:flex-row sm:items-center">
      <div className="aspect-[9/16] w-full max-w-[420px] shrink-0 overflow-hidden rounded-2xl sm:h-[min(78vh,760px)] sm:w-auto sm:max-w-none bg-ink ring-1 ring-white/[0.08]">
        {done ? <video src={DEMO_AD.src} controls autoPlay playsInline className="h-full w-full object-cover" />
          : step < 0 ? <img src={DEMO_AD.product} alt="Fizz & Co Sparkling Lime, 330 ml can" className="h-full w-full bg-white object-contain" />
          : <div className="relative h-full w-full"><img src={DEMO_AD.product} alt="" className="h-full w-full bg-white object-contain opacity-40 blur-[2px]" /><div className="absolute inset-0 grid place-items-center"><Spinner /></div></div>}
      </div>
      <div className="min-w-0 flex-1 space-y-4">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-leaf">Fizz &amp; Co · paid partnership</p>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Sparkling Lime, 330 ml can</h2>
          <p className="mt-2 text-sm text-paper/60">A 15 s vertical ad on the hook of "Versus" by The Motans: realistic shots with a fictional lead, the product, cut on the beat.</p></div>
        {step < 0 ? <Button onClick={() => setStep(0)} className="min-h-12 px-6 text-base"><Sparkles size={18} /> Start generating</Button>
          : !done ? <div className="space-y-2" role="status">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-leaf transition-all duration-700" style={{ width: `${Math.max(4, pct)}%` }} /></div>
              <ul className="space-y-1 text-sm">{DEMO_STEPS.map((s, i) => <li key={s} className={i < step ? "text-leaf" : i === step ? "text-paper" : "text-paper/35"}>{i < step ? "✓ " : i === step ? "• " : ""}{s}</li>)}</ul>
            </div>
          : <div className="flex flex-wrap gap-2">
              <a href={DEMO_AD.src} download="fizz-sparkling-lime.mp4"><Button><Download size={16} /> Download MP4</Button></a>
              <Button variant="ghost" onClick={() => setStep(0)}>Generate again</Button>
            </div>}
      </div>
    </div>
  );
}

type Progress = { state: "running" | "done" | "failed"; done: number; total: number; error?: string };
type ProductShots = { state: "running" | "done" | "failed"; done: number; total: number; ready: number };

export default function VideosView() {
  const { plans, planId, setPlanId, loaded, footage, refresh } = useStudio();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [voiceoverEnabled, setVoiceoverEnabled] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState("");
  const [product, setProduct] = useState<ProductShots | null>(null);
  const [generating, setGenerating] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const current = useRef(planId);
  current.current = planId;

  const reload = useCallback(async (id: string) => {
    const v = await api<{ videos: Video[]; voiceoverEnabled?: boolean; productShots?: ProductShots | null; generating?: Progress | null }>(`/videos?planId=${id}`);
    if (current.current === id) {
      setVideos((items) => {
        const previous = new Map(items?.map((item) => [item.videoId, item]));
        return v.videos.map((video) => {
          const item = previous.get(video.videoId);
          return item && item.version > video.version ? item : video;
        });
      });
      setVoiceoverEnabled(!!v.voiceoverEnabled);
      setProduct(v.productShots ?? null);
      setGenerating(v.generating ?? null);
    }
    return v.videos;
  }, []);

  // Opening a plan builds any missing videos and rebuilds ones whose post, hook or look changed.
  const synced = useRef("");
  useEffect(() => {
    setVideos(null); setPlan(null); setError("");
    if (!planId) return;
    Promise.all([reload(planId), api<Plan>(`/plan/${planId}`)]).then(([, p]) => {
      if (current.current !== p.planId) return;
      setPlan(p);
      if (p.offerAccepted && p.planId !== DEMO_AD.planId && synced.current !== planId) { synced.current = planId; void makeAll(p, true); }
    }).catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, reload]);

  // Product shots are made in the background: check every few seconds, then rebuild the videos to use them.
  const productRunning = product?.state === "running" || generating?.state === "running";
  const wasRunning = useRef(false);
  useEffect(() => {
    if (productRunning) { wasRunning.current = true; }
    else if (wasRunning.current && plan) { wasRunning.current = false; void makeAll(plan, true); }
    if (!productRunning || !planId) return;
    const t = setInterval(() => { reload(planId).catch(() => {}); }, 6000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productRunning, planId, reload]);

  // poll while anything is rendering
  const anyBusy = !!videos?.some(busyStatus);
  useEffect(() => {
    if (!anyBusy || !planId) return;
    const t = setInterval(() => { reload(planId).catch(() => {}); }, 2500);
    return () => clearInterval(t);
  }, [anyBusy, planId, reload]);

  async function makeAll(target: Plan | null = plan, quiet = false) {
    const plan = target;
    if (!plan?.offerAccepted) return;
    setError("");
    const todo = plan.markets.flatMap((m) => m.posts.flatMap((p, index) => (p.removed ? [] : [{ market: m.market, index }])));
    let done = 0;
    setBusy(quiet ? "Checking videos…" : `Building 0 of ${todo.length}…`);
    // three at a time: footage downloads dominate, the API handles the rest quickly
    const queue = [...todo];
    await Promise.all(Array.from({ length: 3 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try { const v = await api<Video>("/videos", { method: "POST", body: JSON.stringify({ planId: plan.planId, ...p }) }); updateVideo(v, true); }
        catch (e) { if (!(e as Error).message.startsWith("AI footage is being prepared")) setError((e as Error).message); }
        setBusy(`Building ${++done} of ${todo.length}…`);
      }
    }));
    await reload(plan.planId);
    setBusy("");
  }

  async function renderAll() {
    if (!plan) return;
    setError("");
    try { await api(`/plans/${plan.planId}/render`, { method: "POST" }); await reload(plan.planId); }
    catch (e) { setError((e as Error).message); }
  }

  async function renderOne(v: Video) {
    try { await api(`/videos/${v.videoId}/render`, { method: "POST" }); if (planId) await reload(planId); }
    catch (e) { setError((e as Error).message); }
  }

  function updateVideo(video: Video, add = false) {
    if (current.current !== video.planId) return;
    setVideos((items) => {
      const list = items ?? [];
      if (!list.some((item) => item.videoId === video.videoId)) return add ? [...list, video] : list;
      return list.map((item) => item.videoId === video.videoId && item.version <= video.version ? video : item);
    });
  }

  async function downloadPack() {
    if (!plan) return;
    try { const { url } = await api<{ url: string }>(`/plans/${plan.planId}/pack-link`); window.location.href = url; }
    catch (e) { setError((e as Error).message); }
  }

  if (!loaded) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;
  const browseOffers = <Button onClick={() => navigate("/deals")}>Browse brand offers</Button>;
  if (!plans.length) return <Empty icon={<Clapperboard />} title="Videos start with a brand offer" text="Accept a bid or get your application approved to make campaign videos." action={browseOffers} />;

  const unlocked = !!plan?.offerAccepted;
  const total = plan?.markets.reduce((n, m) => n + m.posts.filter((p) => !p.removed).length, 0) ?? 0;
  const ready = videos?.filter((v) => v.downloadUrl).length ?? 0;
  const rendering = videos?.filter(busyStatus).length ?? 0;
  const needsRender = videos?.some((v) => !v.downloadUrl && !busyStatus(v));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.07] px-5 py-3">
        <Select label="Plan" value={planId ?? ""} onChange={setPlanId} className="w-72">{plans.map((p) => <option key={p.planId} value={p.planId}>{p.song.title} · {p.markets.join(", ")}</option>)}</Select>
        <p className="text-sm text-paper/50">
          {videos ? `${videos.length} of ${total} videos · ${ready} MP4${ready === 1 ? "" : "s"} ready` : ""}
          {rendering > 0 && <span className="ml-2 text-leaf">· rendering {rendering}</span>}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {busy && <span className="flex items-center gap-2 text-sm text-paper/60"><Spinner /> {busy}</span>}
          {productRunning && <span className="flex items-center gap-2 text-sm text-paper/60" role="status"><Spinner /> Generating shots {(generating?.done ?? 0) + (product?.state === "running" ? product.done : 0)}/{(generating?.total ?? 0) + (product?.state === "running" ? product.total : 0)} on fal. Videos appear when they're ready</span>}
          {plan?.deal && <span className="text-sm font-semibold text-leaf">{plan.deal.brand}</span>}
          {plan && <MoreMenu items={[
            ...(unlocked && videos?.length ? [{ label: "Rebuild all videos", onClick: () => void makeAll(), disabled: !!busy }, { label: "Render all MP4s", onClick: () => void renderAll(), disabled: !needsRender }] : []),
            { label: "Delete plan and videos", danger: true, onClick: async () => { await api(`/plans/${plan.planId}`, { method: "DELETE" }); await refresh(); } },
          ]} />}
          {planId === DEMO_AD.planId ? null : ready > 0 ? <Button onClick={downloadPack}><Package size={16} /> Download all ({ready})</Button>
            : unlocked && (videos?.length ? <Button onClick={renderAll} disabled={!needsRender}><Package size={16} /> Render all to download</Button>
              : <Button onClick={() => makeAll()} disabled={!!busy}><Sparkles size={16} /> Make videos</Button>)}
        </div>
      </div>
      {plan?.offerAccepted && <LookPanel key={plan.planId} plan={plan} footage={footage} onRestyled={(p) => { setPlan(p); if (videos?.length) void makeAll(p); }} />}
      {generating?.state === "failed" && <p role="alert" className="mx-5 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">Some shots couldn't be generated{generating.error ? `: ${generating.error}` : ""}. Use Rebuild all videos to try again.</p>}
      {error && <p className="mx-5 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {planId === DEMO_AD.planId ? <DemoAd /> : (!videos || !plan) && !error ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div>
          : !videos ? null : !videos.length ? unlocked
            ? <Empty icon={<Clapperboard />} title="Make your campaign videos" text={`Earcut builds ${total} vertical videos using your song and the brand's product.`} action={<Button onClick={() => makeAll()} disabled={!!busy}><Sparkles size={16} /> Make all videos</Button>} />
            : <Empty icon={<Clapperboard />} title="This plan needs an accepted brand offer" text="Accept a bid or get your application approved to generate campaign videos." action={browseOffers} />
          : (
            <>
            {!unlocked && <div className="mb-4 flex flex-wrap items-center gap-3"><p className="text-sm text-paper/60">An accepted brand offer unlocks new videos and renders for this plan.</p>{browseOffers}</div>}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-5">
              {videos.map((v) => {
                const post = plan?.markets.find((m) => m.market === v.market)?.posts[v.index];
                return (
                  <figure key={v.videoId} className="flex flex-col gap-2 rounded-2xl bg-white/[0.03] p-2 ring-1 ring-white/[0.06]">
                    <Preview spec={v.spec} audioUrl={v.previewAudioUrl ?? v.audioUrl} voiceoverUrl={v.voiceoverUrl} lazyAudio />
                    <figcaption className="space-y-1 px-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug" title={post?.hook}>{post?.hook ?? TEMPLATE_LABEL[v.template] ?? v.template}</p>
                      <p className="flex items-center gap-2 text-[11px] text-paper/50">
                        <MarketBadge code={v.market} small />
                        <span>{post ? `${post.day === 0 ? "Release day" : `D${post.day > 0 ? "+" : ""}${post.day}`} · ${post.time}` : ""}</span>
                        <span className="ml-auto rounded-full bg-[#36271f] px-1.5 py-px text-[9px] text-[#f4dfc8]" title="Made with AI assistance. Turn on the platform's AI label when you post.">AI</span>
                      </p>
                    </figcaption>
                    {unlocked ? <div className="grid min-w-0 grid-cols-[repeat(3,minmax(0,1fr))_auto] gap-1.5">
                      <EditVideoText video={v} onSaved={updateVideo} />
                      <EditSequence video={v} onSaved={updateVideo} />
                      <RenderBar v={v} onRender={() => renderOne(v)} />
                      <MoreMenu compact items={[{ label: "Delete video", danger: true, onClick: async () => { await api(`/videos/${v.videoId}`, { method: "DELETE" }); setVideos((vs) => vs?.filter((x) => x.videoId !== v.videoId) ?? null); setPlan((p) => p && { ...p, markets: p.markets.map((m) => m.market !== v.market ? m : { ...m, posts: m.posts.map((po, i) => (i === v.index ? { ...po, removed: true } : po)) }) }); } }]} />
                    </div> : v.downloadUrl && <RenderBar v={v} onRender={() => {}} />}
                    {unlocked && voiceoverEnabled && (v.template === "green_screen" || post?.angle === "story") && <VoiceoverControl video={v} onGenerated={updateVideo} />}
                  </figure>
                );
              })}
            </div>
            </>
          )}
      </div>
    </div>
  );
}

function VoiceoverControl({ video, onGenerated }: { video: Video; onGenerated(video: Video): void }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    setWorking(true);
    setError("");
    try { onGenerated(await api<Video>(`/videos/${video.videoId}/voiceover`, { method: "POST" })); }
    catch (err) { setError((err as Error).message); }
    finally { setWorking(false); }
  }

  if (video.spec.voiceover) return <p role="status" className="flex items-center gap-2 text-xs text-paper/75"><Mic size={14} aria-hidden="true" /> AI voice ready</p>;
  return (
    <div className="space-y-1">
      <Button variant="soft" onClick={generate} disabled={working} aria-busy={working} className="min-h-11 w-full">
        {working ? <Spinner /> : <Mic size={16} aria-hidden="true" />} {working ? "Generating voiceover…" : "Add AI voiceover"}
      </Button>
      {error && <p role="alert" className="text-xs text-[#f0a3ad]">{error}</p>}
    </div>
  );
}

function RenderBar({ v, onRender }: { v: Video; onRender(): void }) {
  const base = "flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold";
  if (v.downloadUrl && !v.stale) return <a href={v.downloadUrl} className={`${base} bg-leaf text-ink hover:brightness-110`} title="Download MP4"><Download size={14} /> MP4</a>;
  if (busyStatus(v)) return <span className={`${base} relative overflow-hidden bg-white/[0.06] text-paper/80`} title="Rendering"><span className="absolute inset-y-0 left-0 bg-leaf/30" style={{ width: `${v.status === "queued" ? 0 : v.progress ?? 0}%` }} /><span className="relative flex items-center gap-1"><Spinner /> {v.status === "queued" ? "…" : `${v.progress ?? 0}%`}</span></span>;
  return (
    <button onClick={onRender} className={`${base} bg-white/[0.06] text-paper/85 hover:bg-white/[0.1]`} title={v.status === "failed" ? "Render failed, try again" : "Render the MP4"}>
      {v.status === "failed" ? <AlertTriangle size={14} className="text-[#f0a3ad]" /> : <Film size={14} />} {v.status === "failed" ? "Retry" : "Render"}
    </button>
  );
}


// Small "more" menu: secondary and destructive actions. Destructive items ask for a second click.
function MoreMenu({ items, compact }: { items: { label: string; onClick(): void | Promise<void>; disabled?: boolean; danger?: boolean }[]; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open) setArmed(""); }, [open]);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-label="More actions" aria-expanded={open}
        className={`grid place-items-center rounded-xl bg-white/[0.06] text-paper/75 hover:bg-white/[0.1] hover:text-paper ${compact ? "size-9" : "h-10 w-10"}`}><MoreHorizontal size={16} /></button>
      {open && <>
        <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
        <div role="menu" className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-xl bg-panel p-1 shadow-2xl ring-1 ring-white/10">
          {items.map((it) => (
            <button key={it.label} role="menuitem" disabled={it.disabled || busy}
              onClick={async () => {
                if (it.danger && armed !== it.label) return setArmed(it.label);
                setBusy(true); try { await it.onClick(); } finally { setBusy(false); setOpen(false); }
              }}
              className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm disabled:opacity-40 ${it.danger ? (armed === it.label ? "bg-[#C84B5C] text-white" : "text-[#f0a3ad] hover:bg-white/[0.06]") : "hover:bg-white/[0.06]"}`}>
              {it.danger && <Trash2 size={14} />}{armed === it.label ? "Click again to confirm" : it.label}
            </button>
          ))}
        </div>
      </>}
    </div>
  );
}
