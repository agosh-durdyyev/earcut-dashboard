import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { AlertTriangle, CalendarDays, Clapperboard, Download, Film, Package, RefreshCw, Sparkles } from "lucide-react";
import { api, TEMPLATE_LABEL, type Plan, type Video } from "../api";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";
import { Preview } from "../video/Preview";

const busyStatus = (v: Video) => v.status === "queued" || v.status === "rendering";

export default function VideosView() {
  const { plans, planId, setPlanId, loaded } = useStudio();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const current = useRef(planId);
  current.current = planId;

  const reload = useCallback(async (id: string) => {
    const v = await api<{ videos: Video[] }>(`/videos?planId=${id}`);
    if (current.current === id) setVideos(v.videos);
    return v.videos;
  }, []);

  useEffect(() => {
    setVideos(null); setPlan(null); setError("");
    if (!planId) return;
    Promise.all([reload(planId), api<Plan>(`/plan/${planId}`)]).then(([, p]) => setPlan(p)).catch((e) => setError(e.message));
  }, [planId, reload]);

  // poll while anything is rendering
  const anyBusy = !!videos?.some(busyStatus);
  useEffect(() => {
    if (!anyBusy || !planId) return;
    const t = setInterval(() => { reload(planId).catch(() => {}); }, 2500);
    return () => clearInterval(t);
  }, [anyBusy, planId, reload]);

  async function makeAll() {
    if (!plan) return;
    setError("");
    const todo = plan.markets.flatMap((m) => m.posts.map((_, index) => ({ market: m.market, index })));
    for (const [n, p] of todo.entries()) {
      setBusy(`Building ${n + 1} of ${todo.length}…`);
      try { await api<Video>("/videos", { method: "POST", body: JSON.stringify({ planId: plan.planId, ...p }) }); }
      catch (e) { setError((e as Error).message); break; }
    }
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

  async function downloadPack() {
    if (!plan) return;
    try { const { url } = await api<{ url: string }>(`/plans/${plan.planId}/pack-link`); window.location.href = url; }
    catch (e) { setError((e as Error).message); }
  }

  if (!loaded) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;
  if (!plans.length) return <Empty icon={<Clapperboard />} title="No videos yet" text="Plan a release week first; every planned post becomes a video cut to the song's beat." action={<Button onClick={() => navigate("/calendar")}><CalendarDays size={16} /> Go to release week</Button>} />;

  const total = plan?.markets.reduce((n, m) => n + m.posts.length, 0) ?? 0;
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
          {!!videos?.length && <Button variant="soft" onClick={makeAll} disabled={!!busy || !plan}><RefreshCw size={16} /> Sync with plan</Button>}
          {!!videos?.length && <Button variant="soft" onClick={renderAll} disabled={!needsRender}><Film size={16} /> Render all MP4s</Button>}
          {videos?.length ? <Button onClick={downloadPack} disabled={!ready}><Package size={16} /> Download pack{ready ? ` (${ready})` : ""}</Button>
            : <Button onClick={makeAll} disabled={!!busy || !plan}><Sparkles size={16} /> Make all videos</Button>}
        </div>
      </div>
      {error && <p className="mx-5 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {!videos ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div>
          : !videos.length ? <Empty icon={<Clapperboard />} title="Turn the plan into videos" text={`Earcut builds ${total} vertical videos from this plan, each cut to the song's bars with its hook, lyrics and end card. They preview instantly here; render MP4s when you like them.`} action={<Button onClick={makeAll} disabled={!!busy}><Sparkles size={16} /> Make all videos</Button>} />
          : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5">
              {videos.map((v) => {
                const post = plan?.markets.find((m) => m.market === v.market)?.posts[v.index];
                return (
                  <figure key={v.videoId} className="space-y-2">
                    <Preview spec={v.spec} audioUrl={v.audioUrl} />
                    <figcaption className="flex items-center gap-2 text-xs text-paper/60">
                      <MarketBadge code={v.market} small /><span>{post ? `${post.day === 0 ? "Release day" : `D${post.day > 0 ? "+" : ""}${post.day}`} · ${post.time}` : ""}</span><span className="ml-auto truncate">{TEMPLATE_LABEL[v.template] ?? v.template}</span>
                    </figcaption>
                    <RenderBar v={v} onRender={() => renderOne(v)} />
                  </figure>
                );
              })}
            </div>
          )}
      </div>
    </div>
  );
}

function RenderBar({ v, onRender }: { v: Video; onRender(): void }) {
  if (v.downloadUrl)
    return <a href={v.downloadUrl} className="flex h-9 items-center justify-center gap-2 rounded-xl bg-leaf text-sm font-semibold text-ink hover:brightness-110"><Download size={15} /> Download MP4</a>;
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
