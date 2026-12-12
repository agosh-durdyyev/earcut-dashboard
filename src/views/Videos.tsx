import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { AlertTriangle, Clapperboard, Download, Film, Mic, Package, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { api, TEMPLATE_LABEL, type Plan, type Video } from "../api";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";
import { Preview } from "../video/Preview";
import { EditVideoText } from "../video/TextEditor";
import { LookPanel } from "./Look";
import { DealButton } from "./Deal";
import { EditSequence } from "../video/SequenceEditor";

const busyStatus = (v: Video) => v.status === "queued" || v.status === "rendering";

export default function VideosView() {
  const { plans, planId, setPlanId, loaded, footage, refresh } = useStudio();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [voiceoverEnabled, setVoiceoverEnabled] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const current = useRef(planId);
  current.current = planId;

  const reload = useCallback(async (id: string) => {
    const v = await api<{ videos: Video[]; voiceoverEnabled?: boolean }>(`/videos?planId=${id}`);
    if (current.current === id) {
      setVideos((items) => {
        const previous = new Map(items?.map((item) => [item.videoId, item]));
        return v.videos.map((video) => {
          const item = previous.get(video.videoId);
          return item && item.version > video.version ? item : video;
        });
      });
      setVoiceoverEnabled(!!v.voiceoverEnabled);
    }
    return v.videos;
  }, []);

  // Opening a plan builds any missing videos and rebuilds ones whose post, hook or look changed.
  const synced = useRef("");
  useEffect(() => {
    setVideos(null); setPlan(null); setError("");
    if (!planId) return;
    Promise.all([reload(planId), api<Plan>(`/plan/${planId}`)]).then(([, p]) => {
      setPlan(p);
      if (synced.current !== planId) { synced.current = planId; void makeAll(p, true); }
    }).catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, reload]);

  // poll while anything is rendering
  const anyBusy = !!videos?.some(busyStatus);
  useEffect(() => {
    if (!anyBusy || !planId) return;
    const t = setInterval(() => { reload(planId).catch(() => {}); }, 2500);
    return () => clearInterval(t);
  }, [anyBusy, planId, reload]);

  async function makeAll(target: Plan | null = plan, quiet = false) {
    const plan = target;
    if (!plan) return;
    setError("");
    const todo = plan.markets.flatMap((m) => m.posts.flatMap((p, index) => (p.removed ? [] : [{ market: m.market, index }])));
    let done = 0;
    setBusy(quiet ? "Checking videos…" : `Building 0 of ${todo.length}…`);
    // three at a time: footage downloads dominate, the API handles the rest quickly
    const queue = [...todo];
    await Promise.all(Array.from({ length: 3 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try { const v = await api<Video>("/videos", { method: "POST", body: JSON.stringify({ planId: plan.planId, ...p }) }); updateVideo(v, true); }
        catch (e) { setError((e as Error).message); }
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
  if (!plans.length) return <Empty icon={<Clapperboard />} title="No videos yet" text="Add a song, then press Make videos. Earcut writes the hooks, picks footage and cuts every video to the beat." action={<Button onClick={() => navigate("/songs")}><Sparkles size={16} /> Go to songs</Button>} />;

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
          {!!videos?.length && <Button variant="soft" onClick={() => makeAll()} disabled={!!busy || !plan}><RefreshCw size={16} /> Rebuild</Button>}
          {plan && <DealButton plan={plan} onSaved={(p) => { setPlan(p); void makeAll(p); }} />}
          {plan && <DeleteButton label="Delete all" onConfirm={async () => { await api(`/plans/${plan.planId}`, { method: "DELETE" }); await refresh(); }} />}
          {!!videos?.length && <Button variant="soft" onClick={renderAll} disabled={!needsRender}><Film size={16} /> Render all MP4s</Button>}
          {videos?.length ? <Button onClick={downloadPack} disabled={!ready}><Package size={16} /> Download pack{ready ? ` (${ready})` : ""}</Button>
            : <Button onClick={() => makeAll()} disabled={!!busy || !plan}><Sparkles size={16} /> Make all videos</Button>}
        </div>
      </div>
      {plan && <LookPanel key={plan.planId} plan={plan} footage={footage} onRestyled={(p) => { setPlan(p); if (videos?.length) void makeAll(p); }} />}
      {error && <p className="mx-5 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {!videos ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div>
          : !videos.length ? <Empty icon={<Clapperboard />} title="Turn the plan into videos" text={`Earcut builds ${total} vertical videos from this plan, each cut to the song's bars with its hook, lyrics and end card. They preview instantly here; render MP4s when you like them.`} action={<Button onClick={() => makeAll()} disabled={!!busy}><Sparkles size={16} /> Make all videos</Button>} />
          : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5">
              {videos.map((v) => {
                const post = plan?.markets.find((m) => m.market === v.market)?.posts[v.index];
                return (
                  <figure key={v.videoId} className="space-y-2">
                    <Preview spec={v.spec} audioUrl={v.previewAudioUrl ?? v.audioUrl} voiceoverUrl={v.voiceoverUrl} lazyAudio />
                    <figcaption className="flex items-center gap-2 text-xs text-paper/60">
                      <MarketBadge code={v.market} small /><span>{post ? `${post.day === 0 ? "Release day" : `D${post.day > 0 ? "+" : ""}${post.day}`} · ${post.time}` : ""}</span><span className="ml-auto truncate">{TEMPLATE_LABEL[v.template] ?? v.template}</span><span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-paper/60" title="Made with AI assistance. Turn on the platform's AI label when you post.">AI-assisted</span>
                    </figcaption>
                    <div className="grid grid-cols-2 gap-2"><EditVideoText video={v} onSaved={updateVideo} /><EditSequence video={v} onSaved={updateVideo} /></div>
                    {voiceoverEnabled && (v.template === "green_screen" || post?.angle === "story") && <VoiceoverControl video={v} onGenerated={updateVideo} />}
                    <RenderBar v={v} onRender={() => renderOne(v)} />
                    <DeleteButton label="Delete video" onConfirm={async () => { await api(`/videos/${v.videoId}`, { method: "DELETE" }); setVideos((vs) => vs?.filter((x) => x.videoId !== v.videoId) ?? null); setPlan((p) => p && { ...p, markets: p.markets.map((m) => m.market !== v.market ? m : { ...m, posts: m.posts.map((po, i) => (i === v.index ? { ...po, removed: true } : po)) }) }); }} />
                  </figure>
                );
              })}
            </div>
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
  if (v.downloadUrl)
    return (
      <div className="flex flex-wrap gap-2">
        <a href={v.downloadUrl} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-leaf px-3 text-sm font-semibold whitespace-nowrap text-ink hover:brightness-110"><Download size={15} /> Download MP4</a>
        <Button variant="soft" onClick={onRender} aria-label="Render MP4 again" title="Render MP4 again" className="size-11 px-0"><RefreshCw size={15} aria-hidden="true" /></Button>
      </div>
    );
  if (busyStatus(v)) {
    const p = v.progress ?? 0;
    return (
      <div className="relative h-9 overflow-hidden rounded-xl bg-white/[0.06] text-sm">
        <div className="absolute inset-y-0 left-0 bg-leaf/30 transition-[width] duration-500" style={{ width: `${v.status === "queued" ? 0 : p}%` }} />
        <span className="relative flex h-full items-center justify-center gap-2 text-paper/80"><Spinner /> {v.status === "queued" ? "Waiting to render…" : `Rendering ${p}%`}</span>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <button onClick={onRender} className="flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-white/[0.06] text-sm font-medium text-paper/85 hover:bg-white/[0.1]">
        {v.status === "failed" ? <AlertTriangle size={15} className="text-[#f0a3ad]" /> : <Film size={15} />}
        {v.status === "failed" ? "Retry render" : v.stale ? "Render new version" : "Render MP4"}
      </button>
      {v.status === "failed" && v.error && <p className="line-clamp-2 text-[11px] text-[#f0a3ad]/80" title={v.error}>{v.error}</p>}
    </div>
  );
}

// Two-step delete: no browser dialog, a second click confirms.
function DeleteButton({ label, onConfirm }: { label: string; onConfirm(): Promise<void> }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return (
    <button type="button" disabled={busy} onClick={async () => { if (!armed) return setArmed(true); setBusy(true); try { await onConfirm(); } finally { setBusy(false); setArmed(false); } }}
      className={`flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium transition ${armed ? "bg-[#C84B5C] text-white" : "bg-white/[0.04] text-paper/55 hover:bg-white/10 hover:text-paper"}`}>
      {busy ? <Spinner /> : <Trash2 size={14} />} {armed ? "Click again to delete" : label}
    </button>
  );
}
