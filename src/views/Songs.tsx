import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Music2, Pause, Play, Plus, Sparkles, Upload, X } from "lucide-react";
import { api, API, ApiError, fmtTime, type Song } from "../api";
import { getToken } from "../auth";
import { useStudio } from "../store";
import { Button, Empty, Select, Spinner } from "../ui";
import { readTags } from "../tags";

export default function SongsView() {
  const { songs, songId, setSongId, refresh, loaded } = useStudio();
  const [adding, setAdding] = useState(false);
  const showUpload = adding || (loaded && !songs.length);
  const selectSong = (id: string) => { setSongId(id); setAdding(false); };
  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {songs.length > 0 && <div className="grid min-w-0 shrink-0 gap-2 border-b border-white/10 p-3 sm:grid-cols-[minmax(0,1fr)_auto] lg:hidden">
        <Select label="Song library" value={showUpload ? "" : songId ?? ""} onChange={(id) => { if (id) selectSong(id); }} className="w-full">
          <option value="" disabled>Choose a song</option>
          {songs.map((s) => <option key={s.songId} value={s.songId}>{s.title ?? "Untitled"}{s.artist ? ` · ${s.artist}` : ""}</option>)}
        </Select>
        {!showUpload && <Button variant="soft" onClick={() => setAdding(true)}><Upload size={16} /> Upload a song</Button>}
      </div>}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/[0.07] lg:flex xl:w-72">
        <div className="p-4"><Button className="w-full" onClick={() => setAdding(true)}><Upload size={16} /> Upload a song</Button></div>
        <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {songs.map((s) => (
            <button key={s.songId} onClick={() => selectSong(s.songId)}
              className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${s.songId === songId && !showUpload ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-leaf/15 text-leaf"><Music2 size={18} /></span>
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{s.title ?? "Untitled"}</span>
                <span className="block truncate text-xs text-paper/50">{s.artist ?? "Unknown artist"} · {Math.round(s.bpm)} BPM · {fmtTime(s.durationSec)}</span></span>
            </button>
          ))}
        </div>
      </aside>
      <section className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        {showUpload ? <UploadForm onDone={async (id) => { await refresh(); setSongId(id); setAdding(false); }} />
          : !loaded ? <div className="grid h-full place-items-center"><Spinner /></div>
          : songId ? <SongDetail key={songId} id={songId} /> : <Empty icon={<Music2 />} title="No song selected" text="Choose a song from your library." />}
      </section>
    </div>
  );
}

export function UploadForm({ onDone, bare }: { onDone(id: string): void; bare?: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [filled, setFilled] = useState<{ source: string; title?: string; artist?: string } | null>(null);
  const [link, setLink] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [releaseLink, setReleaseLink] = useState("");
  const [importing, setImporting] = useState(false);
  const platform = /spotify\.com/i.test(link) ? "spotify" : /soundcloud\.com/i.test(link) ? "soundcloud" : /youtu\.?be/i.test(link) ? "youtube" : "";
  const [linkError, setLinkError] = useState("");
  async function importLink(e: React.FormEvent) {
    e.preventDefault();
    if (platform !== "spotify" && !confirmed) return;
    setImporting(true); setLinkError("");
    const url = /^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`;
    try {
      const s = await api<Song>("/analyze-link", { method: "POST", body: JSON.stringify({ url, rights: confirmed, released: confirmed, lyrics: lyrics.trim() || undefined }) });
      onDone(s.songId);
    } catch (err) {
      const meta = err instanceof ApiError ? (err.data.metadata as { title?: string; artist?: string; lyrics?: string } | undefined) : undefined;
      if (meta) {
        setTitle(meta.title ?? ""); setArtist(meta.artist ?? "");
        setFilled({ source: platform || "link", title: meta.title, artist: meta.artist });
        if (platform === "spotify") setReleaseLink(url);
      }
      if (!meta || platform !== "spotify") setLinkError((err as Error).message);
      setImporting(false);
    }
  }
  async function pick(f: File | null) {
    setFile(f); setLinkError(""); setConfirmed(false);
    if (filled?.source === "spotify") return;
    setFilled(null);
    if (!f) return;
    const t = await readTags(f);
    // fill fields that are empty or still hold what we filled in last time
    setTitle((cur) => (!cur || cur === filled?.title) && t.title ? t.title : cur);
    setArtist((cur) => (!cur || cur === filled?.artist) && t.artist ? t.artist : cur);
    if (t.source !== "none") setFilled({ source: t.source, title: t.title, artist: t.artist });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !confirmed) return;
    setBusy(true); setError("");
    const fd = new FormData();
    fd.append("audio", file); fd.append("title", title); fd.append("artist", artist);
    fd.append("released", "true"); fd.append("rights", "true");
    if (releaseLink) fd.append("releaseLink", releaseLink);
    if (lyrics.trim()) fd.append("lyrics", lyrics);
    try { const s = await api<Song>("/analyze", { method: "POST", body: fd }); onDone(s.songId); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <div className="mx-auto w-full max-w-xl min-w-0 space-y-4 p-4 sm:p-8">
      {!bare && <h2 className="text-2xl font-bold">Add a released song</h2>}
    <form onSubmit={(e) => (file ? submit(e) : importLink(e))}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) { setLink(""); void pick(f); } }}
      className={`space-y-3 rounded-2xl border bg-white/[0.03] p-3 shadow-xl transition ${drag ? "border-leaf bg-leaf/10" : "border-white/10"}`}>
      <div className="flex items-center gap-2">
        <label title="Upload a song or music video" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-white/[0.07] text-paper/80 transition hover:bg-white/15 focus-within:outline-2 focus-within:outline-leaf">
          <Plus size={20} />
          <input type="file" aria-label="Upload an audio file" accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov" className="sr-only" onChange={(e) => { setLink(""); void pick(e.target.files?.[0] ?? null); }} />
        </label>
        {file
          ? <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl bg-ink px-3 text-sm"><Music2 size={15} className="shrink-0 text-leaf" /><span className="truncate">{file.name}</span>
              <button type="button" onClick={() => { setFile(null); setFilled(null); }} aria-label="Remove file" className="ml-auto shrink-0 text-paper/50 hover:text-paper"><X size={15} /></button></div>
          : <input value={link} onChange={(e) => { setLink(e.target.value); setConfirmed(false); setReleaseLink(""); }} type="text" inputMode="url" autoComplete="off" aria-label="Song link"
              placeholder="Paste a YouTube, SoundCloud or Spotify link, or drop a file" className="min-h-11 min-w-0 flex-1 rounded-xl bg-ink px-3 text-base placeholder:text-paper/35" />}
        <Button type="submit" className="min-h-11 shrink-0 px-5" disabled={busy || importing || (!file && !link.trim()) || ((!!file || platform !== "spotify") && !confirmed)}>
          {busy || importing ? <><Spinner /> {platform === "spotify" ? "Reading…" : <Stages />}</> : !file && platform === "spotify" ? "Get details" : "Add song"}</Button>
      </div>
      {file || platform !== "spotify" ? <label className="flex min-h-8 cursor-pointer items-center gap-2 text-xs text-paper/75">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="accent-leaf" /> This song is released and I have rights to use it in a brand campaign.
      </label> : <p className="text-xs text-paper/65">Use a public Spotify track link to fill in the song details, then add the audio or music video you have rights to use.</p>}
      {filled?.source === "spotify" && !file && <p className="text-xs text-leaf">Song details filled in. Upload the audio or music video to continue.</p>}
      {(linkError || error) && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{linkError || error}</p>}
      {(file || filled) && <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Title</span><input value={title} onChange={(e) => setTitle(e.target.value)} required={!!file} className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
        <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Artist</span><input value={artist} onChange={(e) => setArtist(e.target.value)} required={!!file} className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
      </div>
      <div><span className="mb-1.5 flex items-center justify-between text-xs font-medium text-paper/50"><label htmlFor="lyrics-text">Lyrics (optional)</label>
          <span className="relative cursor-pointer rounded-full bg-white/[0.06] px-2.5 py-1 text-paper/70 hover:bg-white/10">Upload .txt or .lrc
            <input type="file" accept=".txt,.lrc,text/plain" aria-label="Upload lyrics file" className="absolute inset-0 cursor-pointer opacity-0"
              onChange={async (e) => { const f = e.target.files?.[0]; if (f) setLyrics((await f.text()).slice(0, 50_000)); }} /></span></span>
        <textarea id="lyrics-text" value={lyrics} onChange={(e) => setLyrics(e.target.value)} rows={3} placeholder="Paste lyrics, one line per row" className="w-full rounded-xl border border-white/10 bg-ink p-3 text-base placeholder:text-paper/30" /></div>
      </>}
    </form>
    </div>
  );
}

function SongDetail({ id }: { id: string }) {
  const [song, setSong] = useState<Song | null>(null);
  const [src, setSrc] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [hook, setHook] = useState<{ start: number; end: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | "start" | "end"; x: number; start: number; end: number } | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let url: string | undefined;
    api<Song>(`/songs/${id}`).then(setSong);
    // audio needs the auth header, so fetch it as a blob
    fetch(`${API}/songs/${id}/audio`, { headers: { authorization: `Bearer ${getToken() ?? ""}` } }).then((r) => r.blob()).then((b) => { url = URL.createObjectURL(b); setSrc(url); }).catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [id]);

  if (!song) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;
  const h = hook ?? song.hook;
  const dirty = !!hook && (Math.abs(hook.start - song.hook.start) > 0.01 || Math.abs(hook.end - song.hook.end) > 0.01);
  const dur = song.durationSec;
  // Snap to the nearest bar line so cuts and lyrics stay on the beat.
  const snap = (x: number) => song.bars.reduce((best, b) => (Math.abs(b - x) < Math.abs(best - x) ? b : best), x);
  function onDown(e: React.PointerEvent, mode: "move" | "start" | "end") {
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, x: e.clientX, start: h.start, end: h.end };
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current, el = track.current;
    if (!d || !el || !song) return;
    const dt = ((e.clientX - d.x) / el.clientWidth) * song.durationSec;
    const dur = song.durationSec;
    if (d.mode === "move") {
      const len = d.end - d.start;
      const start = Math.min(Math.max(0, snap(d.start + dt)), dur - len);
      setHook({ start, end: Math.min(dur, start + len) });
    } else if (d.mode === "start") {
      setHook({ start: Math.min(Math.max(0, d.end - 30, snap(d.start + dt)), d.end - 5), end: d.end });
    } else {
      setHook({ start: d.start, end: Math.max(Math.min(dur, d.start + 30, snap(d.end + dt)), d.start + 5) });
    }
    setSaved(false);
  }
  async function saveHook() {
    if (!hook) return;
    setSaving(true);
    try { const s = await api<Song>(`/songs/${id}`, { method: "PATCH", body: JSON.stringify({ hook }) }); setSong(s); setHook(null); setSaved(true); }
    finally { setSaving(false); }
  }
  const pct = (s: number) => `${(s / song.durationSec) * 100}%`;
  const max = Math.max(...song.peaks, 0.001);
  const playHook = () => { const a = audio.current; if (!a) return; if (playing) { a.pause(); return; } a.currentTime = h.start; a.play().catch(() => {}); };

  return (
    <div className="space-y-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1"><h2 className="text-3xl font-extrabold tracking-tight wrap-anywhere">{song.title ?? "Untitled"}</h2><p className="text-paper/60 wrap-anywhere">{song.artist}</p></div>
        <Button variant="soft" onClick={() => navigate("/deals")}>Find a brand offer</Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[["Tempo", `${Math.round(song.bpm)} BPM`], ["Length", fmtTime(song.durationSec)], ["Best part", `${fmtTime(song.hook.start)}–${fmtTime(song.hook.end)}`]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-ink p-4"><p className="text-xs text-paper/50">{k}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>
        ))}
      </div>

      <div className="rounded-2xl bg-ink p-5">
        <div className="mb-3 flex items-center gap-3">
          <button onClick={playHook} disabled={!src} aria-label={playing ? "Pause" : "Play the hook"} className="grid h-11 w-11 place-items-center rounded-full bg-leaf text-ink disabled:opacity-40">{playing ? <Pause size={18} /> : <Play size={18} />}</button>
          <div className="min-w-0 flex-1"><p className="font-semibold">{dirty ? "Your best part" : "Best part"} <span className="font-normal text-paper/60">{fmtTime(h.start)}–{fmtTime(h.end)}</span></p><p className="text-xs text-paper/50">Drag it, or click the song where it should start</p></div>
          <div role="group" aria-label="Length" className="flex rounded-full bg-white/[0.06] p-0.5 text-xs">
            {[10, 15, 30].map((len) => {
              const on = Math.round(h.end - h.start) === len;
              return <button key={len} onClick={() => setHook({ start: Math.min(h.start, Math.max(0, dur - len)), end: Math.min(dur, Math.min(h.start, Math.max(0, dur - len)) + len) })} aria-pressed={on}
                className={`min-h-8 rounded-full px-3 font-medium transition ${on ? "bg-leaf text-ink" : "text-paper/70 hover:text-paper"}`}>{len} s</button>;
            })}
          </div>
          {dirty && <><Button variant="ghost" onClick={() => setHook(null)} disabled={saving}>Reset</Button><Button onClick={saveHook} disabled={saving}>{saving ? <Spinner /> : null} Save hook</Button></>}
          {saved && !dirty && <span className="text-xs text-leaf">Saved</span>}
        </div>
        <div ref={track} className="relative h-28 cursor-pointer touch-none select-none" onPointerDown={(e) => {
            if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.wave) return;
            const r = e.currentTarget.getBoundingClientRect();
            const len = h.end - h.start;
            const start = Math.min(Math.max(0, snap(((e.clientX - r.left) / r.width) * dur)), dur - len);
            setHook({ start, end: start + len });
          }} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <div onPointerDown={(e) => onDown(e, "move")} className="absolute inset-y-0 z-10 cursor-grab rounded-lg bg-leaf/15 ring-1 ring-leaf/60 active:cursor-grabbing" style={{ left: pct(h.start), width: pct(h.end - h.start) }}>
            <span onPointerDown={(e) => onDown(e, "start")} role="slider" aria-label="Hook start" aria-valuenow={Math.round(h.start)} className="absolute inset-y-0 -left-2 grid w-4 cursor-ew-resize place-items-center rounded-md bg-leaf"><span className="h-6 w-0.5 rounded bg-ink/60" /></span>
            <span onPointerDown={(e) => onDown(e, "end")} role="slider" aria-label="Hook end" aria-valuenow={Math.round(h.end)} className="absolute inset-y-0 -right-2 grid w-4 cursor-ew-resize place-items-center rounded-md bg-leaf"><span className="h-6 w-0.5 rounded bg-ink/60" /></span>
          </div>
          <div data-wave="1" className="absolute inset-0 flex items-center gap-px">
            {song.peaks.map((p, i) => {
              const at = (i / song.peaks.length) * song.durationSec;
              const inHook = at >= h.start && at <= h.end;
              return <span key={i} data-wave="1" className={`flex-1 rounded-full ${inHook ? "bg-leaf" : "bg-paper/30"}`} style={{ height: `${Math.max(4, (p / max) * 100)}%` }} />;
            })}
          </div>
          {playing && <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-paper" style={{ left: pct(t) }} />}
        </div>
        <div className="relative mt-1.5 h-4 text-[10px] text-paper/40" aria-hidden>
          {Array.from({ length: Math.floor(dur / 30) + 1 }, (_, i) => i * 30).map((s) => <span key={s} className="absolute -translate-x-1/2" style={{ left: pct(s) }}>{fmtTime(s)}</span>)}
        </div>
        <audio ref={audio} src={src} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      </div>

      <AiShots song={song} onChange={setSong} />
      <details className="group rounded-2xl bg-ink p-5">
        <summary className="flex cursor-pointer list-none items-center gap-2">
          <span className="font-semibold">Lyrics <span className="font-normal text-paper/50">(optional)</span></span>
          <span className="text-xs text-paper/50">{song.lyrics.length ? `${song.lyrics.length} ${song.lyrics.length === 1 ? "line" : "lines"} in the best part · used to pick shots` : "none yet"}</span>
          <span className="ml-auto text-xs text-paper/50 group-open:hidden">Show</span><span className="ml-auto hidden text-xs text-paper/50 group-open:inline">Hide</span>
        </summary>
        <div className="mt-4">
      {song.lyrics.length === 0 && <FindLyrics songId={song.songId} onFound={setSong} />}
      {song.lyrics.length > 0 && (
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            
            {song.lyricsFrom && <span className="rounded-full bg-leaf/15 px-2.5 py-1 text-xs text-leaf">{LYRICS_FROM[song.lyricsFrom]}</span>}
            <span className="text-xs text-paper/50">{song.lyrics.length} {song.lyrics.length === 1 ? "line" : "lines"} in the best part{song.lrc ? ` · ${song.lrc.split("\n").filter((l) => /\[\d+:\d/.test(l) && l.replace(/\[[^\]]*\]/g, "").trim()).length} in the song` : ""}</span>
            <ReplaceLyrics songId={song.songId} onDone={setSong} />
          </div>
          <ol className="space-y-1.5">
            {song.lyrics.map((l, i) => {
              const now = t >= l.t && t < l.end;
              return <li key={i} className={`flex gap-4 text-sm ${now ? "text-leaf" : ""}`}><span className="w-12 shrink-0 font-mono text-xs text-paper/40">{fmtTime(l.t)}</span><span className={now ? "font-semibold" : "text-paper/80"}>{l.text}</span></li>;
            })}
          </ol>
        </div>
      )}
        </div>
      </details>
    </div>
  );
}

function FindLyrics({ songId, onFound }: { songId: string; onFound(s: Song): void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function find() {
    setBusy(true); setError("");
    try { onFound(await api<Song>(`/songs/${songId}/find-lyrics`, { method: "POST" })); }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-ink p-5">
      <div className="min-w-0 flex-1"><p className="font-semibold">No lyrics yet</p><p className="text-xs text-paper/50">{error || "We can look them up or listen to the song."}</p></div>
      <Button onClick={find} disabled={busy}>{busy ? <><Spinner /> Finding…</> : "Find lyrics"}</Button>
    </div>
  );
}

const LYRICS_FROM: Record<string, string> = { lrclib: "Found online, timed", transcribed: "Heard in the song", description: "From the video description", user: "Added by you" };

// What the analysis is doing right now (roughly: the steps run in this order on the server).
function Stages() {
  const steps = ["Uploading…", "Finding the beat…", "Picking the best part…", "Looking for lyrics…", "Almost done…"];
  const [i, setI] = useState(0);
  useEffect(() => { const id = setInterval(() => setI((x) => Math.min(x + 1, steps.length - 1)), 6000); return () => clearInterval(id); }, [steps.length]);
  return <span aria-live="polite">{steps[i]}</span>;
}

function ReplaceLyrics({ songId, onDone }: { songId: string; onDone(s: Song): void }) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  async function upload(f: File) {
    setBusy("Saving…"); setMsg("");
    try { onDone(await api<Song>(`/songs/${songId}`, { method: "PATCH", body: JSON.stringify({ lyrics: (await f.text()).slice(0, 50_000) }) })); setMsg("Saved"); }
    catch (e) { setMsg((e as Error).message); }
    setBusy("");
  }
  async function findAgain() {
    setBusy("Searching…"); setMsg("");
    try { onDone(await api<Song>(`/songs/${songId}/find-lyrics`, { method: "POST" })); setMsg("Updated"); }
    catch (e) { setMsg((e as Error).message); }
    setBusy("");
  }
  return (
    <span className="ml-auto flex items-center gap-2 text-xs">
      {busy ? <span className="flex items-center gap-1.5 text-paper/60"><Spinner /> {busy}</span> : msg && <span className="text-paper/60">{msg}</span>}
      <button onClick={findAgain} disabled={!!busy} className="min-h-8 rounded-full bg-white/[0.06] px-3 text-paper/75 hover:bg-white/10 disabled:opacity-40">Find again</button>
      <label className="relative min-h-8 cursor-pointer rounded-full bg-white/[0.06] px-3 leading-8 text-paper/75 hover:bg-white/10">Upload .lrc or .txt
        <input type="file" accept=".txt,.lrc,text/plain" className="absolute inset-0 cursor-pointer opacity-0" aria-label="Upload lyrics file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} /></label>
    </span>
  );
}

// Generated b-roll for this song (Veo via fal). Every video of the song cuts these on the beat.
function AiShots({ song, onChange }: { song: Song; onChange(s: Song): void }) {
  const navigate = useNavigate();
  const { aiVideo, plans } = useStudio();
  const unlocked = plans.some((p) => p.songId === song.songId && p.offerAccepted);
  const [error, setError] = useState("");
  const st = song.aiShotsState;
  const running = st?.state === "running";
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => { api<Song>(`/songs/${song.songId}`).then(onChange).catch(() => {}); }, 5000);
    return () => clearInterval(id);
  }, [running, song.songId, onChange]);
  async function start() {
    setError("");
    try { await api(`/songs/${song.songId}/ai-shots`, { method: "POST", body: JSON.stringify({ count: 4 }) }); onChange({ ...song, aiShotsState: { state: "running", done: 0, total: 4 } }); }
    catch (e) { setError((e as Error).message); }
  }
  const generated = song.aiShots ?? [];
  const shots = new Set(generated.map((shot) => shot.src)).size >= 4 ? generated : [];
  return (
    <div className="rounded-2xl bg-ink p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">AI shots</p>
          <p className="text-xs text-paper/50">{running ? `${st!.done} of ${st!.total} requests completed · ${st!.generated ?? 0} shots saved` : !shots.length && (st?.state === "failed" || generated.length) ? "The last batch is incomplete. Regenerate it or choose another footage source." : shots.length ? "These shots are available for this song’s campaigns." : "Generate four shots from your lyrics for this song."}</p>
          {!running && st?.error && <p className="mt-1 text-xs text-[#f0a3ad]">{st.error}</p>}
          {error && <p className="mt-1 text-xs text-[#f0a3ad]">{error}</p>}
        </div>
        {!unlocked
          ? <Button variant="soft" onClick={() => navigate("/deals")}>Apply to a brand offer to unlock AI shots</Button>
          : aiVideo
          ? <Button onClick={start} disabled={running}>{running ? <><Spinner /> Generating…</> : <><Sparkles size={16} /> {shots.length ? "Regenerate" : "Generate 4 shots"} <span className="text-xs opacity-70">Paid generation</span></>}</Button>
          : <span className="rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-paper/60">AI video isn't connected yet</span>}
      </div>
      {running && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-leaf transition-all" style={{ width: `${Math.max(5, (st!.done / st!.total) * 100)}%` }} /></div>}
      {shots.length > 0 && (
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
          {shots.map((s, i) => (
            <figure key={i} className="overflow-hidden rounded-xl bg-black" title={s.prompt}>
              <video src={`${s.src}#t=1`} muted loop playsInline preload="metadata" className="aspect-[9/16] w-full object-cover"
                onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} />
              {s.line && <figcaption className="truncate px-1.5 py-1 text-[10px] text-paper/60">{s.line}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
