import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Clapperboard, Link2, Music2, Pause, Play, Sparkles, Upload } from "lucide-react";
import { api, API, ApiError, fmtTime, type Song } from "../api";
import { getToken } from "../auth";
import { useStudio } from "../store";
import { Button, Empty, Select, Spinner } from "../ui";
import { readTags } from "../tags";
import { MakeVideos } from "./MakeVideos";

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

function UploadForm({ onDone }: { onDone(id: string): void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [filled, setFilled] = useState<{ source: string; title?: string; artist?: string } | null>(null);
  const [link, setLink] = useState("");
  const [rights, setRights] = useState(false);
  const [importing, setImporting] = useState(false);
  const platform = /spotify\.com/i.test(link) ? "spotify" : /soundcloud\.com/i.test(link) ? "soundcloud" : /youtu\.?be/i.test(link) ? "youtube" : "";
  const [linkError, setLinkError] = useState("");
  async function importLink(e: React.FormEvent) {
    e.preventDefault();
    if (platform !== "spotify" && !rights) { setLinkError("Tick “I own the rights to this song” first."); return; }
    setImporting(true); setLinkError("");
    try {
      const s = await api<Song>("/analyze-link", { method: "POST", body: JSON.stringify({ url: /^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`, rights, lyrics: lyrics.trim() || undefined }) });
      onDone(s.songId);
    } catch (err) {
      const meta = err instanceof ApiError ? (err.data.metadata as { title?: string; artist?: string; lyrics?: string } | undefined) : undefined;
      if (meta) {
        setTitle(meta.title ?? ""); setArtist(meta.artist ?? "");
        setFilled({ source: "spotify", title: meta.title, artist: meta.artist });
      }
      setLinkError((err as Error).message);
      setImporting(false);
    }
  }
  async function pick(f: File | null) {
    setFile(f); setFilled(null);
    if (!f) return;
    const t = await readTags(f);
    // fill fields that are empty or still hold what we filled in last time
    setTitle((cur) => (!cur || cur === filled?.title) && t.title ? t.title : cur);
    setArtist((cur) => (!cur || cur === filled?.artist) && t.artist ? t.artist : cur);
    if (t.source !== "none") setFilled({ source: t.source, title: t.title, artist: t.artist });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true); setError("");
    const fd = new FormData();
    fd.append("audio", file); fd.append("title", title); fd.append("artist", artist); if (lyrics.trim()) fd.append("lyrics", lyrics);
    try { const s = await api<Song>("/analyze", { method: "POST", body: fd }); onDone(s.songId); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <div className="mx-auto w-full max-w-xl min-w-0 space-y-4 p-4 sm:p-8">
      <h2 className="text-2xl font-bold">Add a song</h2>
      <p className="text-sm text-paper/60">We find the beat and the best 15 seconds.</p>
    <form onSubmit={importLink} className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <label className="block"><span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-paper/50"><Link2 size={13} /> YouTube, SoundCloud or Spotify link</span>
        <div className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} type="text" inputMode="url" autoComplete="off" placeholder="Paste a link" className="min-h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-ink px-3 text-base placeholder:text-paper/30" />
          <Button type="submit" disabled={!link.trim() || importing}>{importing ? <><Spinner /> {platform === "spotify" ? "Reading…" : "Importing…"}</> : "Import"}</Button>
        </div></label>
      {!link.trim() ? null : platform === "spotify"
        ? <p className="text-xs text-paper/50">Spotify gives us the title and artist only. Add the file below.</p>
        : <label className="flex items-start gap-2 text-xs text-paper/60"><input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 accent-leaf" />
            I own the rights to this song.</label>}
      {linkError && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{linkError}</p>}
    </form>
    <p className="text-center text-xs text-paper/40">or</p>
    <form onSubmit={submit} className="space-y-4">
      <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void pick(f); }}
        className={`flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-3 py-5 text-center transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-leaf ${drag ? "border-leaf bg-leaf/10" : "border-white/15 hover:border-white/30"}`}>
        <Upload className="text-leaf" />
        <span className="max-w-full font-semibold wrap-anywhere">{file ? file.name : "Drop an audio file"}</span>
        <span className="text-xs text-paper/65">{file ? `${(file.size / 1e6).toFixed(1)} MB` : "MP3, WAV or M4A"}</span>
        <input type="file" aria-label="Choose an audio file" accept="audio/*,.mp3,.wav,.m4a" className="sr-only" onChange={(e) => void pick(e.target.files?.[0] ?? null)} />
      </label>
      {(file || filled) && <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Title</span><input value={title} onChange={(e) => setTitle(e.target.value)} required className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
        <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Artist</span><input value={artist} onChange={(e) => setArtist(e.target.value)} required className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
        {filled && <p className="col-span-full -mt-1 text-xs text-leaf/90">{filled.source === "spotify" ? "Filled in from Spotify. Now add the song file." : filled.source === "tags" ? "Filled in from the file's tags. Edit if needed." : "Guessed from the file name. Check before uploading."}</p>}
      </div>
      <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Lyrics (optional, one line per row)</span>
        <textarea value={lyrics} onChange={(e) => setLyrics(e.target.value)} rows={3} className="w-full rounded-xl border border-white/10 bg-ink p-3 text-base" /></label>
      {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
      <Button type="submit" className="w-full" disabled={!file || busy}>{busy ? <><Spinner /> Analysing…</> : "Add song"}</Button>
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
  const [making, setMaking] = useState(false);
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
        <Button variant="soft" onClick={() => navigate("/agent")}><Sparkles size={16} /> Ask the agent</Button>
        <Button onClick={() => setMaking(true)}><Clapperboard size={16} /> Make videos</Button>
        {making && <MakeVideos songId={id} onClose={() => setMaking(false)} />}
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[["Tempo", `${song.bpm.toFixed(1)} BPM`], ["Length", fmtTime(song.durationSec)], ["Hook", `${fmtTime(song.hook.start)}–${fmtTime(song.hook.end)}`], ["Bars", String(song.bars.length)]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-ink p-4"><p className="text-xs text-paper/50">{k}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>
        ))}
      </div>

      <div className="rounded-2xl bg-ink p-5">
        <div className="mb-3 flex items-center gap-3">
          <button onClick={playHook} disabled={!src} aria-label={playing ? "Pause" : "Play the hook"} className="grid h-11 w-11 place-items-center rounded-full bg-leaf text-ink disabled:opacity-40">{playing ? <Pause size={18} /> : <Play size={18} />}</button>
          <div className="min-w-0 flex-1"><p className="font-semibold">{dirty ? "Your hook" : "The hook Earcut found"} · {fmtTime(h.start)}–{fmtTime(h.end)} ({Math.round(h.end - h.start)} s)</p><p className="text-xs text-paper/50">Drag the green window to move it, or its edges to resize (5–30 s). It snaps to bar lines · {fmtTime(t)}</p></div>
          {dirty && <><Button variant="ghost" onClick={() => setHook(null)} disabled={saving}>Reset</Button><Button onClick={saveHook} disabled={saving}>{saving ? <Spinner /> : null} Save hook</Button></>}
          {saved && !dirty && <span className="text-xs text-leaf">Saved. Videos rebuild on the new hook when you open Videos.</span>}
        </div>
        <div ref={track} className="relative h-28 touch-none select-none" onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <div onPointerDown={(e) => onDown(e, "move")} className="absolute inset-y-0 z-10 cursor-grab rounded-lg bg-leaf/15 ring-1 ring-leaf/60 active:cursor-grabbing" style={{ left: pct(h.start), width: pct(h.end - h.start) }}>
            <span onPointerDown={(e) => onDown(e, "start")} role="slider" aria-label="Hook start" aria-valuenow={Math.round(h.start)} className="absolute inset-y-0 -left-1.5 w-3 cursor-ew-resize rounded bg-leaf/80" />
            <span onPointerDown={(e) => onDown(e, "end")} role="slider" aria-label="Hook end" aria-valuenow={Math.round(h.end)} className="absolute inset-y-0 -right-1.5 w-3 cursor-ew-resize rounded bg-leaf/80" />
          </div>
          <div className="absolute inset-0 flex items-center gap-px">
            {song.peaks.map((p, i) => {
              const at = (i / song.peaks.length) * song.durationSec;
              const inHook = at >= h.start && at <= h.end;
              return <span key={i} className={`flex-1 rounded-full ${inHook ? "bg-leaf" : "bg-paper/30"}`} style={{ height: `${Math.max(4, (p / max) * 100)}%` }} />;
            })}
          </div>
          <div className="absolute inset-y-0 w-0.5 bg-paper" style={{ left: pct(t) }} />
        </div>
        <audio ref={audio} src={src} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      </div>

      {song.lyrics.length > 0 && (
        <div className="rounded-2xl bg-ink p-5">
          <p className="mb-3 font-semibold">Lyrics on the beat</p>
          <ol className="space-y-1.5">
            {song.lyrics.map((l, i) => {
              const now = t >= l.t && t < l.end;
              return <li key={i} className={`flex gap-4 text-sm ${now ? "text-leaf" : ""}`}><span className="w-12 shrink-0 font-mono text-xs text-paper/40">{fmtTime(l.t)}</span><span className={now ? "font-semibold" : "text-paper/80"}>{l.text}</span></li>;
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
