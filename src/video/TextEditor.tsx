import { useEffect, useId, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { Pencil, X } from "lucide-react";
import { api, type Video } from "../api";
import { Button, MarketBadge, Spinner } from "../ui";
import { Preview } from "./Preview";
import type { VideoSpec } from "./spec";

type TextField = { key: string; label: string; original: string; at: number };

function preparePreview(source: VideoSpec, edits: Record<string, string>) {
  const spec = structuredClone(source);
  const groups = spec.scenes.map((scene) => {
    const fields: TextField[] = [];
    const position = scene.start + Math.min(0.8, (scene.end - scene.start) / 2);
    for (const layer of scene.layers) {
      const read = (field: string, label: string, original: string, at = position) => {
        const key = `${scene.id}/${layer.id}/${field}`;
        fields.push({ key, label, original, at });
        return edits[key]?.trim() || original;
      };
      switch (layer.type) {
        case "text":
          layer.text = read("text", { hook: "Hook", caption: "On-screen caption", reaction: "Reaction", story: "Story text" }[layer.role], layer.text);
          break;
        case "reply":
          layer.username = read("username", "Comment username", layer.username);
          layer.comment = read("comment", "Comment text", layer.comment);
          break;
        case "lyrics":
          layer.lines.forEach((line, i) => { line.text = read(`line-${i}`, `Lyric line ${i + 1}`, line.text, Math.max(scene.start, line.t) + 0.1); });
          break;
        case "endcard":
          layer.title = read("title", "Song title", layer.title);
          layer.artist = read("artist", "Artist", layer.artist);
          layer.cta = read("cta", "Call to action", layer.cta);
          break;
      }
    }
    return { id: scene.id, label: { hook: "Opening", body: "Main scene", end: "End card" }[scene.role], fields };
  });
  return { spec, groups };
}

export function EditVideoText({ video, onSaved }: { video: Video; onSaved(video: Video): void }) {
  const [editing, setEditing] = useState<Video | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setLoading(true);
    setError("");
    try { setEditing(await api<Video>(`/videos/${video.videoId}`)); }
    catch (err) { setError((err as Error).message); }
    finally { setLoading(false); }
  }

  return (
    <>
      <Button variant="soft" className="min-h-9 w-full px-2 text-xs" onClick={open} disabled={loading} title="Edit the on-screen text">
        {loading ? <Spinner /> : <Pencil size={15} aria-hidden="true" />} Text
      </Button>
      {error && <p role="alert" className="text-xs text-[#f0a3ad]">{error}</p>}
      {editing && <Editor video={editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
    </>
  );
}

function Editor({ video, onSaved, onClose }: { video: Video; onSaved(video: Video): void; onClose(): void }) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<PlayerRef>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { spec, groups } = preparePreview(video.spec, edits);
  const changes = groups.flatMap(({ fields }) => fields.flatMap(({ key, original }) => {
    const text = edits[key]?.trim();
    return text !== undefined && text !== original ? [{ key, text }] : [];
  }));
  const blocked = !changes.length || changes.some(({ text }) => !text) || saving;

  useEffect(() => { dialog.current?.showModal(); }, []);

  async function save() {
    if (blocked) return;
    setSaving(true);
    setError("");
    try {
      onSaved(await api<Video>(`/videos/${video.videoId}/text`, {
        method: "PATCH", body: JSON.stringify({ version: video.version, edits: changes }),
      }));
      dialog.current?.close();
    } catch (err) { setError((err as Error).message); }
    finally { setSaving(false); }
  }

  return (
    <dialog ref={dialog} onClose={onClose} onCancel={(event) => { if (saving) event.preventDefault(); }} aria-labelledby={titleId}
      className="m-auto max-h-[92dvh] w-[min(94vw,52rem)] max-w-none overflow-y-auto rounded-3xl border border-white/10 bg-panel text-paper shadow-2xl backdrop:bg-black/70">
      <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <header className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3"><h2 id={titleId} className="text-lg font-semibold">Edit video text</h2><MarketBadge code={video.market} /></div>
          <button type="button" aria-label="Close editor" disabled={saving} onClick={() => dialog.current?.close()} className="grid size-11 shrink-0 place-items-center rounded-xl text-paper/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-leaf"><X size={20} /></button>
        </header>
        <div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)]">
          <div className="mx-auto w-full max-w-36 sm:sticky sm:top-4 sm:col-start-2 sm:row-start-1 sm:max-w-none sm:self-start">
            <Preview spec={spec} audioUrl={video.previewAudioUrl ?? video.audioUrl} voiceoverUrl={video.voiceoverUrl} playerRef={player} />
          </div>
          <div className="space-y-5 sm:col-start-1 sm:row-start-1">
            {groups.filter(({ fields }) => fields.length).map(({ id, label, fields }) => (
              <fieldset key={id} className="space-y-3 rounded-xl border border-white/10 px-4 pb-4">
                <legend className="px-2 text-sm font-semibold text-paper/85">{label}</legend>
                {fields.map(({ key, label, original, at }) => (
                  <label key={key} className="block space-y-1.5">
                    <span className="block text-sm text-paper/75">{label}</span>
                    <textarea rows={2} maxLength={500} required={!!original} aria-invalid={edits[key] !== undefined && !edits[key].trim()} value={edits[key] ?? original} onFocus={() => {
                      player.current?.pause();
                      player.current?.seekTo(Math.min(Math.ceil((spec.song.end - spec.song.start) * spec.format.fps) - 1, Math.max(0, Math.round(at * spec.format.fps))));
                    }} onChange={(event) => setEdits({ ...edits, [key]: event.target.value })}
                      className="block w-full resize-y rounded-xl border border-white/10 bg-ink px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-leaf" />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </div>
        <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 bg-panel px-5 py-3">
          {error && <p role="alert" className="w-full text-sm text-[#f0a3ad]">{error}</p>}
          <Button type="button" variant="ghost" onClick={() => dialog.current?.close()} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={blocked}>{saving ? "Saving…" : "Save video"}</Button>
        </footer>
      </form>
    </dialog>
  );
}
