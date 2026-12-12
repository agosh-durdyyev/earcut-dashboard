import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { CalendarDays, Music2, Pause, Play, Sparkles, Upload } from "lucide-react";
import { api, API, fmtTime, type Song } from "../api";
import { getToken } from "../auth";
import { useStudio } from "../store";
import { Button, Empty, Spinner } from "../ui";
import { readTags } from "../tags";

export default function SongsView() {
  const { songs, songId, setSongId, refresh, loaded } = useStudio();
  const [adding, setAdding] = useState(false);
  const showUpload = adding || (loaded && !songs.length);
  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-72 shrink-0 flex-col border-r border-white/[0.07]">
        <div className="p-4"><Button className="w-full" onClick={() => setAdding(true)}><Upload size={16} /> Upload a song</Button></div>
        <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {songs.map((s) => (
            <button key={s.songId} onClick={() => { setSongId(s.songId); setAdding(false); }}
              className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${s.songId === songId && !showUpload ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-leaf/15 text-leaf"><Music2 size={18} /></span>
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{s.title ?? "Untitled"}</span>
                <span className="block truncate text-xs text-paper/50">{s.artist ?? "Unknown artist"} · {Math.round(s.bpm)} BPM · {fmtTime(s.durationSec)}</span></span>
            </button>
          ))}
        </div>
      </aside>
      <section className="min-w-0 flex-1 overflow-y-auto">
        {showUpload ? <UploadForm onDone={async (id) => { await refresh(); setSongId(id); setAdding(false); }} />
          : songId ? <SongDetail key={songId} id={songId} /> : <Empty icon={<Music2 />} title="No song selected" text="Pick a song on the left." />}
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
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-4 p-8">
      <h2 className="text-2xl font-bold">Upload a song</h2>
      <p className="text-sm text-paper/60">Earcut finds the tempo, the beat grid and the strongest 15-second hook, then times your lyrics to it. Use music you have the rights to.</p>
      <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void pick(f); }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-10 text-center transition ${drag ? "border-leaf bg-leaf/10" : "border-white/15 hover:border-white/30"}`}>
        <Upload className="text-leaf" />
        <span className="font-semibold">{file ? file.name : "Drop an MP3, WAV or M4A here"}</span>
        <span className="text-xs text-paper/50">{file ? `${(file.size / 1e6).toFixed(1)} MB` : "or click to choose a file"}</span>
        <input type="file" accept="audio/*" className="sr-only" onChange={(e) => void pick(e.target.files?.[0] ?? null)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Title</span><input value={title} onChange={(e) => setTitle(e.target.value)} required className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
        <label><span className="mb-1.5 block text-xs font-medium text-paper/50">Artist</span><input value={artist} onChange={(e) => setArtist(e.target.value)} required className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
        {filled && <p className="col-span-full -mt-1 text-xs text-leaf/90">{filled.source === "tags" ? "Filled in from the file's tags. Edit if needed." : "Guessed from the file name. Check before uploading."}</p>}
      </div>
      <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Lyrics of the hook section (optional, one line per row)</span>
        <textarea value={lyrics} onChange={(e) => setLyrics(e.target.value)} rows={5} className="w-full rounded-xl border border-white/10 bg-ink p-3 text-base" /></label>
      {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
      <Button type="submit" className="w-full" disabled={!file || busy}>{busy ? <><Spinner /> Analysing…</> : "Analyse song"}</Button>
    </form>
  );
}

function SongDetail({ id }: { id: string }) {
  const [song, setSong] = useState<Song | null>(null);
  const [src, setSrc] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let url: string | undefined;
    api<Song>(`/songs/${id}`).then(setSong);
    // audio needs the auth header, so fetch it as a blob
    fetch(`${API}/songs/${id}/audio`, { headers: { authorization: `Bearer ${getToken() ?? ""}` } }).then((r) => r.blob()).then((b) => { url = URL.createObjectURL(b); setSrc(url); }).catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [id]);

  if (!song) return <div className="grid h-full place-items-center text-paper/50"><Spinner /></div>;
  const pct = (s: number) => `${(s / song.durationSec) * 100}%`;
  const max = Math.max(...song.peaks, 0.001);
  const playHook = () => { const a = audio.current; if (!a) return; if (playing) { a.pause(); return; } a.currentTime = song.hook.start; a.play().catch(() => {}); };

  return (
    <div className="space-y-6 p-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1"><h2 className="truncate text-3xl font-extrabold tracking-tight">{song.title ?? "Untitled"}</h2><p className="text-paper/60">{song.artist}</p></div>
        <Button variant="soft" onClick={() => navigate("/agent")}><Sparkles size={16} /> Ask the agent</Button>
        <Button onClick={() => navigate("/calendar")}><CalendarDays size={16} /> Plan release week</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[["Tempo", `${song.bpm.toFixed(1)} BPM`], ["Length", fmtTime(song.durationSec)], ["Hook", `${fmtTime(song.hook.start)}–${fmtTime(song.hook.end)}`], ["Bars", String(song.bars.length)]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-ink p-4"><p className="text-xs text-paper/50">{k}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>
        ))}
      </div>

      <div className="rounded-2xl bg-ink p-5">
        <div className="mb-3 flex items-center gap-3">
          <button onClick={playHook} disabled={!src} aria-label={playing ? "Pause" : "Play the hook"} className="grid h-11 w-11 place-items-center rounded-full bg-leaf text-ink disabled:opacity-40">{playing ? <Pause size={18} /> : <Play size={18} />}</button>
          <div><p className="font-semibold">The hook Earcut found</p><p className="text-xs text-paper/50">Loudest 15-second window, starting on a bar line · {fmtTime(t)}</p></div>
        </div>
        <div className="relative h-28">
          <div className="absolute inset-y-0 rounded-lg bg-leaf/15 ring-1 ring-leaf/50" style={{ left: pct(song.hook.start), width: pct(song.hook.end - song.hook.start) }} />
          <div className="absolute inset-0 flex items-center gap-px">
            {song.peaks.map((p, i) => {
              const at = (i / song.peaks.length) * song.durationSec;
              const inHook = at >= song.hook.start && at <= song.hook.end;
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
