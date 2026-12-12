import { useState } from "react";
import { useNavigate } from "react-router";
import { Sparkles, X } from "lucide-react";
import { api, MARKET_COLOR, type Brief, type Plan, type Deal } from "../api";
import { useStudio } from "../store";
import { Button, Select, Spinner } from "../ui";
import { BriefPicker, defaultBrief } from "./Look";
import { DealForm, dealReady, emptyDeal } from "./Deal";

// One dialog to go from a song to videos: language(s), how many, and the look. Claude writes the hooks
// and directs the look; the Videos tab then builds every video automatically.

export function MakeVideos({ onClose, songId: initial }: { onClose(): void; songId?: string }) {
  const { songs, markets, footage, aiVideo, songId: selected, setPlanId, refresh } = useStudio();
  const navigate = useNavigate();
  const [songId, setSongId] = useState(initial ?? selected ?? songs[0]?.songId ?? "");
  const languages = Object.keys(markets);
  const [chosen, setChosen] = useState<string[]>(languages.length ? languages : ["EN", "RO"]);
  const [count, setCount] = useState(5);
  const [brief, setBrief] = useState<Brief>(() => ({ ...defaultBrief(), background: aiVideo ? "ai" : footage ? "footage" : "clips" }));
  const [deal, setDeal] = useState<Deal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    setBusy(true); setError("");
    try {
      const p = await api<Plan>("/plan", { method: "POST", body: JSON.stringify({ songId, markets: chosen, postsPerMarket: count, brief, deal: dealReady(deal) ? deal : undefined }) });
      await refresh();
      setPlanId(p.planId);
      navigate("/videos");
      onClose();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const total = count * chosen.length;

  return (
    <div role="dialog" aria-modal aria-label="Make videos" className="fixed inset-0 z-20 grid place-items-center bg-black/60 p-4" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-panel p-6">
        <div className="mb-5 flex items-center"><h2 className="text-xl font-bold">Make videos</h2>
          <button onClick={onClose} disabled={busy} aria-label="Close" className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06]"><X size={18} /></button></div>
        <div className="space-y-5">
          <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Song</span>
            <Select label="Song" value={songId} onChange={setSongId} className="w-full">{songs.map((s) => <option key={s.songId} value={s.songId}>{s.title ?? "Untitled"}{s.artist ? ` · ${s.artist}` : ""}</option>)}</Select></label>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <div><p className="mb-1.5 text-xs font-medium text-paper/50">Languages</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(markets).map(([code, m]) => {
                  const on = chosen.includes(code);
                  return <button key={code} type="button" aria-pressed={on} onClick={() => setChosen(on ? chosen.filter((c) => c !== code) : [...chosen, code])}
                    className={`min-h-10 rounded-xl px-4 text-sm font-semibold transition ${on ? "text-ink" : "bg-white/[0.05] text-paper/70 hover:bg-white/10"}`} style={on ? { background: MARKET_COLOR[code] } : undefined}>{m.name}</button>;
                })}
              </div></div>
            <div><p className="mb-1.5 text-xs font-medium text-paper/50">Videos per language</p>
              <div className="flex gap-1">{[3, 5, 7, 10].map((n) => (
                <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}
                  className={`min-h-10 w-11 rounded-xl text-sm font-semibold ${count === n ? "bg-paper text-ink" : "bg-white/[0.05] text-paper/70 hover:bg-white/10"}`}>{n}</button>
              ))}</div></div>
          </div>

          <div>
            <button type="button" onClick={() => setDeal(deal ? null : emptyDeal())} aria-expanded={!!deal}
              className={`mb-2 min-h-9 rounded-xl px-3 text-sm font-medium transition ${deal ? "bg-leaf text-ink" : "bg-white/[0.05] text-paper/70 hover:bg-white/10"}`}>{deal ? "✓ Brand deal" : "+ Brand deal (optional)"}</button>
            {deal && <DealForm value={deal} onChange={setDeal} />}
          </div>

          <div><p className="mb-1.5 text-xs font-medium text-paper/50">Look</p>
            {songs.find((s) => s.songId === songId)?.hasVideo
              ? <p className="mb-2 rounded-xl bg-leaf/10 px-3 py-2 text-xs text-leaf">This song has its music video: the videos are cut from it, in sync.</p>
              : !footage && <div className="mb-2 rounded-xl bg-[#C84B5C]/12 px-3 py-2.5 text-xs text-[#f0c2c8]">
                  No footage yet, so the videos would be plain colour. Add the <button type="button" className="font-semibold underline" onClick={() => { onClose(); navigate("/songs"); }}>music video</button> or <button type="button" className="font-semibold underline" onClick={() => { onClose(); navigate("/clips"); }}>your clips</button> first.
                </div>}
            <BriefPicker value={brief} onChange={setBrief} footage={footage} />
            {brief.background === "ai" && <p className="mt-2 text-xs text-paper/55">We make 4 AI shots from your lyrics once for this song (~$1.60, a couple of minutes). Videos start with stock footage and switch to the AI shots when they're ready; reopen Videos to see them.</p>}</div>


          {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
          <Button className="w-full" disabled={busy || !songId || !chosen.length} onClick={create}>
            {busy ? <><Spinner /> Writing hooks and directing the look… (~20 s)</> : <><Sparkles size={16} /> Make {total} videos</>}
          </Button>
        </div>
      </div>
    </div>
  );
}
