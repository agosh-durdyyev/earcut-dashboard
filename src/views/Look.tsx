import { useStudio } from "../store";
import { useState } from "react";
import { Clapperboard, Palette, RefreshCw, Sparkles, Wand2, X } from "lucide-react";
import { api, type Brief, type Direction, type Plan } from "../api";
import { Button, Spinner } from "../ui";
import { typo, typoCss } from "../video/EarcutVideo";
import type { SpecLook } from "../video/spec";

// The creative brief: a vibe (a complete look) plus optional fixed choices. Anything left on Auto
// is decided by Earcut's creative director (Claude) from the song itself.

type Vibe = { id: string; name: string; line: string; bg: string; font: SpecLook["font"]; textCase: SpecLook["textCase"] };
export const VIBES: Vibe[] = [
  { id: "auto", name: "Let Earcut decide", line: "Picked from your song", bg: "linear-gradient(135deg,#2b3a24,#74A54D 60%,#DBDAD7)", font: "bold", textCase: "none" },
  { id: "cinematic", name: "Cinematic", line: "Slow cuts, film grain", bg: "linear-gradient(160deg,#1b1a17,#5a4a35 55%,#c9a46a)", font: "editorial", textCase: "none" },
  { id: "hype", name: "Hype", line: "Fast cuts, big words", bg: "linear-gradient(160deg,#1a0b2e,#e3236b 55%,#ffcf3a)", font: "condensed", textCase: "upper" },
  { id: "dreamy", name: "Dreamy", line: "Soft glow, word by word", bg: "linear-gradient(160deg,#2c2440,#b28fd6 55%,#ffd9ec)", font: "editorial", textCase: "lower" },
  { id: "raw", name: "Raw", line: "Phone-shot feel", bg: "linear-gradient(160deg,#202020,#4f5b4a 55%,#a9b59c)", font: "bold", textCase: "lower" },
  { id: "retro", name: "Retro VHS", line: "Scanlines, zoom hits", bg: "linear-gradient(160deg,#25122b,#e0673b 55%,#38c9c0)", font: "marker", textCase: "none" },
  { id: "dark", name: "Dark", line: "Black and white, flashes", bg: "linear-gradient(160deg,#050505,#3a3a3a 55%,#bdbdbd)", font: "condensed", textCase: "upper" },
];

const OPTIONS: { key: keyof Brief; label: string; items: [string, string][] }[] = [
  { key: "lyricStyle", label: "Lyrics on screen", items: [["wipe", "Line wipe"], ["karaoke", "Karaoke"], ["kinetic", "Kinetic words"], ["stack", "Word stack"]] },
  { key: "font", label: "Typography", items: [["bold", "Bold sans"], ["condensed", "Poster"], ["editorial", "Serif italic"], ["marker", "Marker"], ["mono", "Typewriter"]] },
  { key: "grade", label: "Colour grade", items: [["natural", "Natural"], ["film", "Film"], ["bw", "B&W"], ["teal_orange", "Teal & orange"], ["vhs", "VHS"], ["dream", "Dream glow"], ["vivid", "Vivid"]] },
  { key: "pace", label: "Cutting pace", items: [["calm", "Calm"], ["groove", "Groove"], ["frantic", "Frantic"]] },
  { key: "caption", label: "Opening line", items: [["clean", "Clean text"], ["box", "White box"]] },
];
export const optionLabel = (key: string, value: string) => OPTIONS.find((o) => o.key === key)?.items.find(([v]) => v === value)?.[1] ?? value;

export const defaultBrief = (): Brief => ({ vibe: "auto", font: "auto", lyricStyle: "auto", grade: "auto", pace: "auto", caption: "auto", background: "footage", aiLabel: false });

export function BriefPicker({ value, onChange, footage }: { value: Brief; onChange(b: Brief): void; footage: boolean }) {
  const { aiVideo } = useStudio();
  const [more, setMore] = useState(false);
  const set = (patch: Partial<Brief>) => onChange({ ...value, ...patch });
  const fixed = OPTIONS.filter((o) => value[o.key] !== "auto").length;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {VIBES.map((v) => {
          const on = value.vibe === v.id;
          return (
            <button key={v.id} type="button" onClick={() => set({ vibe: v.id })} aria-pressed={on}
              className={`group relative overflow-hidden rounded-2xl text-left ring-2 transition ${on ? "ring-leaf" : "ring-transparent hover:ring-white/20"} ${v.id === "auto" ? "col-span-2 sm:col-span-1" : ""}`}>
              <div className="flex h-20 items-end p-2.5" style={{ background: v.bg }}>
                <span className="text-2xl leading-none text-white drop-shadow" style={typoCss(typo({ font: v.font, textCase: v.textCase }))}>{v.id === "auto" ? <Sparkles size={22} /> : "out now"}</span>
              </div>
              <div className="bg-ink/80 px-2.5 py-2">
                <p className="text-sm font-semibold">{v.name}</p>
                <p className="line-clamp-2 text-[11px] leading-snug text-paper/50">{v.line}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-paper/50">Background</span>
        {([...(aiVideo ? ["ai"] : []), "footage", "clips"] as Brief["background"][]).map((b) => (
          <button key={b} type="button" onClick={() => set({ background: b })} aria-pressed={value.background === b} disabled={b === "footage" && !footage}
            title={b === "footage" && !footage ? "Stock footage isn't connected yet" : undefined}
            className={`min-h-9 rounded-xl px-3 text-sm font-medium transition disabled:opacity-40 ${value.background === b ? "bg-leaf text-ink" : "bg-white/[0.05] text-paper/70 hover:bg-white/10"}`}>
            {b === "ai" ? "AI shots (~$1.60 once per song)" : b === "footage" ? "Stock footage" : "My clips"}
          </button>
        ))}
      </div>
      {value.background !== "gradient" && (
        <input value={value.footageNotes ?? ""} maxLength={300} onChange={(e) => set({ footageNotes: e.target.value || undefined })}
          placeholder="What should we see? e.g. night drive, rain, sea"
          className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-sm placeholder:text-paper/30" />
      )}

      <label className="flex items-center gap-2 text-xs text-paper/60">
        <input type="checkbox" checked={!!value.aiLabel} onChange={(e) => set({ aiLabel: e.target.checked })} className="accent-leaf" />
        Show “AI-assisted” on videos
      </label>
      <label className="flex items-center gap-2 text-xs text-paper/60">
        <input type="checkbox" checked={!!value.lyrics} onChange={(e) => set({ lyrics: e.target.checked })} className="accent-leaf" />
        Lyrics on screen
      </label>
      <button type="button" onClick={() => setMore(!more)} className="text-xs font-medium text-leaf hover:underline">
        {more ? "Hide fine-tuning" : `Fine-tune the look${fixed ? ` (${fixed} fixed)` : ""}`}
      </button>
      {more && OPTIONS.map((o) => (
        <div key={o.key}>
          <p className="mb-1 text-xs font-medium text-paper/50">{o.label}</p>
          <div className="flex flex-wrap gap-1.5">
            {[["auto", "Auto"] as [string, string], ...o.items].map(([v, label]) => (
              <button key={v} type="button" onClick={() => set({ [o.key]: v })} aria-pressed={value[o.key] === v}
                className={`min-h-8 rounded-lg px-2.5 text-xs font-medium transition ${value[o.key] === v ? "bg-paper text-ink" : "bg-white/[0.05] text-paper/70 hover:bg-white/10"}`}
                style={o.key === "font" && v !== "auto" ? typoCss(typo({ font: v as SpecLook["font"], textCase: "none" })) : undefined}>{label}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// Shown above the videos: what the creative director chose and why, with restyle controls.
export function LookPanel({ plan, footage, onRestyled }: { plan: Plan; footage: boolean; onRestyled(p: Plan): void }) {
  const d = plan.direction;
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState<Brief>(plan.brief ?? defaultBrief());
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function apply(fresh: boolean) {
    setBusy(fresh ? "Directing a new look…" : "Applying…"); setError("");
    try { onRestyled(await api<Plan>(`/plans/${plan.planId}/restyle`, { method: "POST", body: JSON.stringify({ brief, fresh }) })); setOpen(false); }
    catch (e) { setError((e as Error).message); }
    setBusy("");
  }
  return (
    <section className="mx-5 mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-leaf/15 text-leaf"><Palette size={18} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{d ? <>Look: {VIBES.find((v) => v.id === d.vibe)?.name ?? d.vibe}</> : "No creative direction yet"}</p>
          <p className="mt-0.5 text-sm text-paper/60">{d ? d.rationale : "Pick a look for these videos."}</p>
          {d && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              {[optionLabel("lyricStyle", d.lyricStyle), optionLabel("font", d.font), optionLabel("grade", d.grade), optionLabel("pace", d.pace), d.background === "footage" ? "Stock footage" : d.background === "clips" ? "My clips" : "Colour"].map((t) => (
                <span key={t} className="rounded-full bg-white/[0.06] px-2 py-0.5 text-paper/70">{t}</span>
              ))}
            </div>
          )}
        </div>
        <Button variant="soft" onClick={() => setOpen(true)}><Wand2 size={15} /> Restyle</Button>
      </div>
      {d?.background === "footage" && !!d.shots.length && (
        <details className="mt-3 text-sm">
          <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-paper/50"><Clapperboard size={13} /> Shot list <span className="font-normal text-paper/35">· footage from <a href="https://pixabay.com/" target="_blank" rel="noreferrer" className="underline hover:text-paper/70">Pixabay</a></span></summary>
          <ol className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {d.shots.map((s, i) => <li key={i} className="rounded-lg bg-white/[0.03] px-3 py-2"><span className="text-paper/85">{s.concept}</span> <span className="text-[11px] text-paper/40">“{s.query}”</span></li>)}
          </ol>
        </details>
      )}
      {open && (
        <div role="dialog" aria-modal aria-label="Restyle videos" className="fixed inset-0 z-20 grid place-items-center bg-black/60 p-4" onClick={(e) => e.target === e.currentTarget && !busy && setOpen(false)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-panel p-6">
            <div className="mb-4 flex items-center"><h2 className="text-xl font-bold">Restyle every video</h2>
              <button onClick={() => setOpen(false)} disabled={!!busy} aria-label="Close" className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06]"><X size={18} /></button></div>
            <BriefPicker value={brief} onChange={setBrief} footage={footage} />
            {error && <p className="mt-3 rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button className="flex-1" disabled={!!busy} onClick={() => apply(false)}>{busy === "Applying…" ? <Spinner /> : <RefreshCw size={16} />} Apply look</Button>
              <Button variant="soft" disabled={!!busy} onClick={() => apply(true)}>{busy.startsWith("Directing") ? <Spinner /> : <Sparkles size={16} />} New shot list too</Button>
            </div>
            
          </div>
        </div>
      )}
    </section>
  );
}

export type { Direction };
