import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { CalendarDays, Clapperboard, Sparkles } from "lucide-react";
import { api, TEMPLATE_LABEL, type Plan, type Video } from "../api";
import { useStudio } from "../store";
import { Button, Empty, MarketBadge, Select, Spinner } from "../ui";
import { Preview } from "../video/Preview";

export default function VideosView() {
  const { plans, planId, setPlanId, loaded } = useStudio();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    setVideos(null); setPlan(null);
    if (!planId) return;
    Promise.all([api<{ videos: Video[] }>(`/videos?planId=${planId}`), api<Plan>(`/plan/${planId}`)]).then(([v, p]) => { setVideos(v.videos); setPlan(p); }).catch((e) => setError(e.message));
  }, [planId]);

  async function makeAll() {
    if (!plan) return;
    setError("");
    const todo = plan.markets.flatMap((m) => m.posts.map((_, index) => ({ market: m.market, index })));
    const out: Video[] = [];
    for (const [n, p] of todo.entries()) {
      setBusy(`Building ${n + 1} of ${todo.length}…`);
      try { out.push(await api<Video>("/videos", { method: "POST", body: JSON.stringify({ planId: plan.planId, ...p }) })); }
      catch (e) { setError((e as Error).message); break; }
    }
    setVideos(out); setBusy("");
  }

  if (!loaded) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;
  if (!plans.length) return <Empty icon={<Clapperboard />} title="No videos yet" text="Plan a release week first; every planned post becomes a video cut to the song's beat." action={<Button onClick={() => navigate("/calendar")}><CalendarDays size={16} /> Go to release week</Button>} />;
  const total = plan?.markets.reduce((n, m) => n + m.posts.length, 0) ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.07] px-5 py-3">
        <Select label="Plan" value={planId ?? ""} onChange={setPlanId} className="w-72">{plans.map((p) => <option key={p.planId} value={p.planId}>{p.song.title} · {p.markets.join(", ")}</option>)}</Select>
        <p className="text-sm text-paper/50">{videos ? `${videos.length} of ${total} videos` : ""}</p>
        <div className="ml-auto flex items-center gap-2">
          {busy && <span className="flex items-center gap-2 text-sm text-paper/60"><Spinner /> {busy}</span>}
          <Button onClick={makeAll} disabled={!!busy || !plan}><Sparkles size={16} /> {videos?.length ? "Rebuild missing videos" : "Make all videos"}</Button>
        </div>
      </div>
      {error && <p className="mx-5 mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {!videos ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div>
          : !videos.length ? <Empty icon={<Clapperboard />} title="Turn the plan into videos" text={`Earcut builds ${total} vertical videos from this plan, each cut to the song's bars with its hook, lyrics and end card. They preview instantly here.`} action={<Button onClick={makeAll} disabled={!!busy}><Sparkles size={16} /> Make all videos</Button>} />
          : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5">
              {videos.map((v) => {
                const post = plan?.markets.find((m) => m.market === v.market)?.posts[v.index];
                return (
                  <figure key={v.videoId} className="space-y-2">
                    <Preview spec={v.spec} audioUrl={v.audioUrl} />
                    <figcaption className="flex items-center gap-2 text-xs text-paper/60">
                      <MarketBadge code={v.market} small /><span>{post ? `${post.day === 0 ? "Release day" : `D${post.day > 0 ? "+" : ""}${post.day}`} · ${post.time}` : ""}</span><span className="ml-auto">{TEMPLATE_LABEL[v.template] ?? v.template}</span>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
      </div>
    </div>
  );
}
