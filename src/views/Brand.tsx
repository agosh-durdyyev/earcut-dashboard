import { useEffect, useState } from "react";
import { Check, Plus, Sparkles } from "lucide-react";
import { api, type BrandKit } from "../api";
import { Button, Select, Spinner } from "../ui";

type Draft = Omit<BrandKit, "id">;
const EMPTY: Draft = { artist: "", sourceUrl: "", palette: ["#222222", "#405838", "#74A54D"], typography: "", notes: "", tone: "", facts: "" };
const PALETTE_LABELS = ["Base", "Secondary", "Accent"] as const;
const FIELD = "w-full rounded-xl border border-white/15 bg-ink px-3 py-2.5 text-base text-paper outline-none focus-visible:outline-2 focus-visible:outline-leaf";

export default function BrandView() {
  const [kits, setKits] = useState<BrandKit[]>([]);
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState<"" | "reading" | "saving">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    api<{ kits: BrandKit[] }>("/brand-kits").then(({ kits }) => {
      if (!active) return;
      setKits(kits);
      if (kits[0]) { setDraft(kits[0]); setSelected(kits[0].id); }
    }).catch((err) => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function choose(id: string) {
    setSelected(id);
    setDraft(kits.find((kit) => kit.id === id) ?? EMPTY);
    setError("");
    setMessage("");
  }

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setMessage("");
  }

  const source = () => ({ artist: draft.artist.trim(), sourceUrl: /^https?:\/\//i.test(draft.sourceUrl.trim()) ? draft.sourceUrl.trim() : `https://${draft.sourceUrl.trim()}` });
  const hasSource = !!draft.artist.trim() && !!draft.sourceUrl.trim();

  async function analyze() {
    setBusy("reading"); setError(""); setMessage("");
    try {
      const read = await api<Draft>("/brand-kits/analyze", { method: "POST", body: JSON.stringify(source()) });
      setDraft(read);
      setMessage("Suggestions ready to review.");
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  }

  async function save() {
    if (!hasSource || !draft.tone.trim() || busy) return;
    setBusy("saving"); setError(""); setMessage("");
    try {
      const saved = await api<BrandKit>("/brand-kits", { method: "POST", body: JSON.stringify({ ...draft, ...source() }) });
      setKits((current) => [saved, ...current.filter(({ id }) => id !== saved.id)]);
      setSelected(saved.id);
      setDraft(saved);
      setMessage(`Saved for ${saved.artist}.`);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  }

  if (loading) return <div className="grid h-full place-items-center text-paper/60"><Spinner /></div>;

  return (
    <div className="h-full overflow-y-auto">
      <form className="mx-auto max-w-5xl space-y-5 p-4 sm:p-8" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        {kits.length > 0 && <div className="flex flex-wrap items-center gap-2">
          <Select label="Saved brand kits" value={selected} onChange={choose} className="min-w-36 flex-1 sm:max-w-72">
            <option value="">New brand kit</option>
            {kits.map((kit) => <option key={kit.id} value={kit.id}>{kit.artist}</option>)}
          </Select>
          <Button type="button" variant="soft" onClick={() => choose("")} disabled={!!busy}><Plus size={16} /> New kit</Button>
        </div>}
        <fieldset disabled={!!busy} className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Artist website</h2>
            <label className="block space-y-1.5"><span className="text-sm text-paper/75">Artist name</span>
              <input className={FIELD} value={draft.artist} required maxLength={120} onChange={(e) => update("artist", e.target.value)} />
            </label>
            <label className="block space-y-1.5"><span className="text-sm text-paper/75">Website URL</span>
              <input className={FIELD} placeholder="artist.com" value={draft.sourceUrl} required maxLength={500} inputMode="url" autoCapitalize="none" onChange={(e) => update("sourceUrl", e.target.value)} />
            </label>
            <Button type="button" variant="soft" disabled={!hasSource || !!busy} onClick={analyze}>
              {busy === "reading" ? <Spinner /> : <Sparkles size={16} />} {busy === "reading" ? "Reading website…" : "Read website"}
            </Button>
            <p className="text-sm text-paper/65">We read the home, concerts, news and about pages. Check before saving.</p>
          </div>
          <div className="min-w-0 space-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Visual identity</h2>
            <div className="grid grid-cols-3 gap-2">
              {PALETTE_LABELS.map((label, index) => <label key={label} className="grid min-w-0 gap-1 text-xs text-paper/75">
                <span>{label}</span>
                <input type="color" className="h-12 w-full cursor-pointer rounded-lg border border-white/15 bg-ink p-1 focus-visible:outline-2 focus-visible:outline-leaf" value={draft.palette[index]}
                  onChange={(event) => { const palette: Draft["palette"] = [...draft.palette]; palette[index] = event.target.value; update("palette", palette); }} />
                <span className="truncate font-mono">{draft.palette[index]}</span>
              </label>)}
            </div>
            <label className="block space-y-1.5"><span className="text-sm text-paper/75">Fonts</span>
              <input className={FIELD} value={draft.typography} maxLength={180} onChange={(e) => update("typography", e.target.value)} />
            </label>
            <label className="block space-y-1.5"><span className="text-sm text-paper/75">About the artist</span>
              <textarea className={FIELD} rows={2} value={draft.notes} maxLength={400} onChange={(e) => update("notes", e.target.value)} />
            </label>
          </div>
          <label className="block min-w-0 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5 lg:col-span-2">
            <span className="text-sm text-paper/75">How your posts sound</span><span className="block text-xs text-paper/45">e.g. warm, Romanian, talks to fans as “tu”, few emojis</span>
            <textarea className={FIELD} rows={3} value={draft.tone} required maxLength={400} onChange={(e) => update("tone", e.target.value)} />
          </label>
          <label className="block min-w-0 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5 lg:col-span-2">
            <span className="text-sm text-paper/75">What's happening</span><span className="block text-xs text-paper/45">Concerts, new releases, visuals. Used for opening lines and shots.</span>
            <textarea className={FIELD} rows={5} value={draft.facts ?? ""} maxLength={1500} onChange={(e) => update("facts", e.target.value)} placeholder={"- Live at Sala Palatului, Bucharest, 14 Feb\n- New album out in March"} />
          </label>
        </fieldset>
        {error && <p role="alert" className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!!busy || !hasSource || !draft.tone.trim()}>
            {busy === "saving" ? <Spinner /> : <Check size={16} />} {busy === "saving" ? "Saving…" : "Save brand kit"}
          </Button>
          <span role="status" className="text-sm text-leaf">{message}</span>
        </div>
      </form>
    </div>
  );
}
