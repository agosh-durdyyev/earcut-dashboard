import { useMemo, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { Scissors, Shuffle, Trash2, X } from "lucide-react";
import { api, type Video } from "../api";
import { Button, Spinner } from "../ui";
import { Preview } from "./Preview";
import type { FootageCut, VideoSpec } from "./spec";

// Timeline editor: drag where the hook scene ends and the end card starts, drag footage cut points,
// remove a cut or swap its clip. Everything snaps to the song's beats. Saved as a new video version.

const round = (t: number) => Math.round(t * 1000) / 1000;
const ROLE_COLOR: Record<string, string> = { hook: "#74A54D", body: "#3f7f8f", end: "#a8873f" };

export function EditSequence({ video, onSaved }: { video: Video; onSaved(video: Video): void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="soft" className="min-h-9 w-full px-2 text-xs" onClick={() => setOpen(true)} title="Edit the cuts and timing"><Scissors size={14} /> Cuts</Button>
      {open && <SequenceDialog key={video.version} video={video} onClose={() => setOpen(false)} onSaved={(v, keepOpen) => { onSaved(v); if (!keepOpen) setOpen(false); }} />}
    </>
  );
}

function SequenceDialog({ video, onClose, onSaved }: { video: Video; onClose(): void; onSaved(v: Video, keepOpen?: boolean): void }) {
  const spec = video.spec;
  const len = spec.song.end - spec.song.start;
  const scene = (role: string) => spec.scenes.find((s) => s.role === role);
  const [hookEnd, setHookEnd] = useState(scene("hook")?.end ?? 0);
  const [endStart, setEndStart] = useState(scene("end")?.start ?? len);
  const [cuts, setCuts] = useState<FootageCut[]>(spec.footage ?? []);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const track = useRef<HTMLDivElement>(null);
  const player = useRef<PlayerRef>(null);
  const drag = useRef<((t: number) => void) | null>(null);

  const snap = (t: number) => spec.beats.length ? spec.beats.reduce((b, x) => (Math.abs(x - t) < Math.abs(b - t) ? x : b), t) : round(t);
  const timeAt = (clientX: number) => { const r = track.current!.getBoundingClientRect(); return Math.min(len, Math.max(0, ((clientX - r.left) / r.width) * len)); };
  const pct = (t: number) => `${(t / len) * 100}%`;

  const draft: VideoSpec = useMemo(() => ({
    ...spec,
    footage: spec.footage ? cuts : undefined,
    scenes: spec.scenes.map((s) => s.role === "hook" ? { ...s, end: hookEnd } : s.role === "body" ? { ...s, start: hookEnd, end: endStart } : s.role === "end" ? { ...s, start: endStart } : s),
  }), [spec, cuts, hookEnd, endStart]);
  const dirty = hookEnd !== scene("hook")?.end || endStart !== scene("end")?.start || JSON.stringify(cuts) !== JSON.stringify(spec.footage ?? []);

  function startDrag(e: React.PointerEvent, apply: (t: number) => void) {
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = apply;
  }
  const moveScene = (which: "hook" | "end") => (t: number) => {
    const x = snap(t);
    if (which === "hook") setHookEnd(round(Math.min(Math.max(1, x), endStart - 1)));
    else setEndStart(round(Math.min(Math.max(hookEnd + 1, x), len - 1)));
  };
  const moveCut = (i: number) => (t: number) => setCuts((cs) => {
    const x = round(Math.min(Math.max(cs[i - 1].from + 0.3, snap(t)), cs[i].to - 0.3));
    return cs.map((c, k) => (k === i - 1 ? { ...c, to: x } : k === i ? { ...c, from: x } : c));
  });
  function removeCut(i: number) {
    setCuts((cs) => {
      if (cs.length < 2) return cs;
      const next = cs.filter((_, k) => k !== i);
      if (i === 0) next[0] = { ...next[0], from: 0 }; else next[i - 1] = { ...next[i - 1], to: cs[i].to };
      return next;
    });
    setSelected(null);
  }
  async function save(extra: { swap?: number } = {}) {
    setBusy(extra.swap !== undefined ? "Finding another clip…" : "Saving…"); setError("");
    try {
      const v = await api<Video>(`/videos/${video.videoId}/sequence`, { method: "PATCH", body: JSON.stringify({ version: video.version, hookEnd, endStart, ...(spec.footage ? { cuts } : {}), ...extra }) });
      onSaved(v, extra.swap !== undefined);
    } catch (e) { setError((e as Error).message); setBusy(""); }
  }
  const seek = (t: number) => player.current?.seekTo(Math.round(t * spec.format.fps));

  return (
    <div role="dialog" aria-modal aria-label="Edit sequence" className="fixed inset-0 z-30 grid place-items-center bg-black/70 p-4" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col gap-5 overflow-y-auto rounded-3xl border border-white/10 bg-panel p-6 md:flex-row">
        <div className="mx-auto w-full max-w-[260px] shrink-0"><Preview spec={draft} audioUrl={video.previewAudioUrl ?? video.audioUrl} voiceoverUrl={video.voiceoverUrl} playerRef={player} /></div>
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex items-center"><h2 className="text-xl font-bold">Edit sequence</h2>
            <button onClick={onClose} disabled={!!busy} aria-label="Close" className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06]"><X size={18} /></button></div>
          <p className="text-sm text-paper/60">Drag the white handles. Everything snaps to the beat. Click a block to jump the preview there.</p>

          <div ref={track} className="relative touch-none select-none space-y-2" onPointerMove={(e) => drag.current?.(timeAt(e.clientX))} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
            <div className="relative h-4">{spec.beats.map((b, i) => <span key={i} className="absolute top-1 h-2 w-px bg-paper/25" style={{ left: pct(b) }} />)}</div>
            <Row label="Scenes">
              {[["hook", 0, hookEnd], ["body", hookEnd, endStart], ["end", endStart, len]].map(([role, a, b]) => (
                <button key={role as string} type="button" onClick={() => seek(a as number)} className="absolute inset-y-0 overflow-hidden rounded-md px-2 text-left text-[11px] font-semibold text-ink"
                  style={{ left: pct(a as number), width: pct((b as number) - (a as number)), background: ROLE_COLOR[role as string] }}>{role === "hook" ? "Hook" : role === "body" ? "Body" : "End card"}</button>
              ))}
              <Handle at={pct(hookEnd)} label="Hook end" onDown={(e) => startDrag(e, moveScene("hook"))} />
              <Handle at={pct(endStart)} label="End card start" onDown={(e) => startDrag(e, moveScene("end"))} />
            </Row>
            {spec.footage && (
              <Row label={`Footage · ${cuts.length} cuts`}>
                {cuts.map((c, i) => (
                  <button key={i} type="button" onClick={() => { setSelected(i); seek(c.from + 0.05); }} aria-pressed={selected === i}
                    className={`absolute inset-y-0 overflow-hidden rounded-md bg-black ring-2 ${selected === i ? "z-10 ring-leaf" : "ring-transparent"}`} style={{ left: pct(c.from), width: pct(c.to - c.from) }}>
                    <video src={`${c.src}#t=${c.offset + 0.1}`} muted preload="metadata" className="h-full w-full object-cover opacity-80" />
                  </button>
                ))}
                {cuts.slice(1).map((c, k) => <Handle key={k} at={pct(c.from)} label={`Cut ${k + 2}`} onDown={(e) => startDrag(e, moveCut(k + 1))} />)}
              </Row>
            )}
          </div>

          {selected !== null && cuts[selected] && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/[0.03] p-3 text-sm">
              <span className="text-paper/70">Cut {selected + 1} · {cuts[selected].from.toFixed(2)}–{cuts[selected].to.toFixed(2)} s</span>
              <Button variant="soft" className="ml-auto" disabled={!!busy} onClick={() => save({ swap: selected })}><Shuffle size={15} /> Swap clip</Button>
              <Button variant="ghost" disabled={!!busy || cuts.length < 2} onClick={() => removeCut(selected)}><Trash2 size={15} /> Remove cut</Button>
            </div>
          )}
          {!spec.footage && <p className="text-xs text-paper/40">This video uses a colour background. Pick “Filmed footage” in Restyle to cut clips here.</p>}
          {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
          <div className="flex gap-2">
            <Button className="flex-1" disabled={!dirty || !!busy} onClick={() => save()}>{busy ? <><Spinner /> {busy}</> : "Save as new version"}</Button>
            <Button variant="ghost" disabled={!!busy || !dirty} onClick={() => { setHookEnd(scene("hook")?.end ?? 0); setEndStart(scene("end")?.start ?? len); setCuts(spec.footage ?? []); }}>Undo changes</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><p className="mb-1 text-[11px] font-medium text-paper/45">{label}</p><div className="relative h-14 rounded-lg bg-ink">{children}</div></div>;
}
function Handle({ at, label, onDown }: { at: string; label: string; onDown(e: React.PointerEvent): void }) {
  return <span role="slider" aria-label={label} onPointerDown={onDown} className="absolute -top-1 -bottom-1 z-20 w-2 -translate-x-1/2 cursor-ew-resize rounded-full bg-paper shadow ring-2 ring-black/40" style={{ left: at }} />;
}
