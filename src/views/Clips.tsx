import { useEffect, useState } from "react";
import { Film, Trash2, Upload } from "lucide-react";
import { api, fmtTime } from "../api";
import { Empty, Spinner } from "../ui";

// The artist's own footage. Earcut cuts these to the beat when a look uses "My clips".

export type UserClip = { clipId: string; name: string; duration: number; url: string };

export default function ClipsView() {
  const [clips, setClips] = useState<UserClip[] | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);

  useEffect(() => { api<{ clips: UserClip[] }>("/clips").then((r) => setClips(r.clips)).catch((e) => setError(e.message)); }, []);

  async function upload(files: FileList | File[]) {
    const list = [...files].filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name));
    if (!list.length) return;
    setError("");
    setQueue((q) => [...q, ...list.map((f) => f.name)]);
    for (const f of list) {
      const fd = new FormData();
      fd.append("video", f);
      try { const c = await api<UserClip>("/clips", { method: "POST", body: fd }); setClips((cs) => [c, ...(cs ?? [])]); }
      catch (e) { setError(`${f.name}: ${(e as Error).message}`); }
      setQueue((q) => q.slice(1));
    }
  }
  async function remove(id: string) {
    setClips((cs) => cs?.filter((c) => c.clipId !== id) ?? null);
    await api(`/clips/${id}`, { method: "DELETE" }).catch(() => {});
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8">
      <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void upload(e.dataTransfer.files); }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition focus-within:outline-2 focus-within:outline-leaf ${drag ? "border-leaf bg-leaf/10" : "border-white/15 hover:border-white/30"}`}>
        <Upload className="text-leaf" />
        <span className="font-semibold">Drop your clips</span>
        <span className="text-xs text-paper/55">Phone videos, shows, behind the scenes. MP4 or MOV, up to 60 s each.</span>
        <input type="file" multiple accept="video/*,.mov,.mp4" className="sr-only" onChange={(e) => e.target.files && void upload(e.target.files)} />
      </label>
      {queue.length > 0 && <p className="mt-3 flex items-center gap-2 text-sm text-paper/60"><Spinner /> Preparing {queue[0]}{queue.length > 1 ? ` and ${queue.length - 1} more` : ""}…</p>}
      {error && <p className="mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}

      {!clips ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div>
        : !clips.length ? <div className="mt-8"><Empty icon={<Film />} title="No clips yet" text="Upload a few clips, then pick “My clips” as the background when you make videos." /></div>
        : (
          <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4">
            {clips.map((c) => (
              <figure key={c.clipId} className="group relative overflow-hidden rounded-2xl bg-ink">
                <video src={`${c.url}#t=0.5`} muted playsInline preload="metadata" className="aspect-[9/16] w-full object-cover"
                  onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => { e.currentTarget.pause(); e.currentTarget.currentTime = 0.5; }} />
                <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/80 to-transparent p-2 text-xs">
                  <span className="truncate">{c.name}</span><span className="ml-auto shrink-0 text-paper/60">{fmtTime(c.duration)}</span>
                </figcaption>
                <button onClick={() => remove(c.clipId)} aria-label={`Delete ${c.name}`} className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg bg-black/60 text-paper/80 opacity-0 transition hover:text-white group-hover:opacity-100 focus-visible:opacity-100"><Trash2 size={14} /></button>
              </figure>
            ))}
          </div>
        )}
    </div>
  );
}
