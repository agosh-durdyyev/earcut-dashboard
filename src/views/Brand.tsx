import { useEffect, useState, type ReactNode } from "react";
import { Check, Plus, Sparkles } from "lucide-react";
import { api, type ArtistDetails, type BrandKit } from "../api";
import { Button, Select, Spinner } from "../ui";

type Draft = Omit<BrandKit, "id">;
const EMPTY: Draft = { artist: "", sourceUrl: "", palette: ["#222222", "#405838", "#74A54D"], typography: "", notes: "", tone: "", facts: "", details: {} };
const PALETTE_LABELS = ["Base", "Secondary", "Accent"] as const;
const FIELD = "w-full rounded-xl border border-white/15 bg-ink px-3 py-2.5 text-sm text-paper outline-none placeholder:text-paper/40 focus-visible:outline-2 focus-visible:outline-leaf";

function Section({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return <section className={`min-w-0 space-y-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5 ${wide ? "lg:col-span-2" : ""}`}>
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>;
}

function Field({ label, hint, value, onChange, maxLength, rows, url, required, placeholder }: { label: string; hint?: string; value: string; onChange(value: string): void; maxLength: number; rows?: number; url?: boolean; required?: boolean; placeholder?: string }) {
  const props = { value, maxLength, required, placeholder, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value), className: FIELD };
  return <label className="block min-w-0 space-y-1">
    <span className="block text-sm text-paper/80">{label}</span>
    {hint && <span className="block text-xs text-paper/55">{hint}</span>}
    {rows ? <textarea {...props} rows={rows} /> : <input {...props} inputMode={url ? "url" : undefined} autoCapitalize={url ? "none" : undefined} />}
  </label>;
}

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
    if (busy) return;
    setSelected(id);
    setDraft(kits.find((kit) => kit.id === id) ?? EMPTY);
    setError("");
    setMessage("");
  }

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setMessage("");
  }

  function detail(key: keyof ArtistDetails) {
    return { value: draft.details?.[key] ?? "", onChange: (value: string) => update("details", { ...draft.details, [key]: value }) };
  }

  function link(value: string) {
    const trimmed = value.trim();
    return trimmed && !/^https?:\/\//i.test(trimmed) ? `https://${trimmed}` : trimmed;
  }
  const source = () => ({ artist: draft.artist.trim(), sourceUrl: link(draft.sourceUrl) });

  async function analyze() {
    setBusy("reading"); setError(""); setMessage("");
    try {
      const read = await api<Draft>("/brand-kits/analyze", { method: "POST", body: JSON.stringify(source()) });
      setDraft((current) => ({
        ...current, sourceUrl: read.sourceUrl,
        palette: current.palette === EMPTY.palette ? read.palette : current.palette,
        typography: current.typography || read.typography, notes: current.notes || read.notes,
        tone: current.tone || read.tone, facts: current.facts || read.facts,
        details: { ...read.details, ...Object.fromEntries(Object.entries(current.details ?? {}).filter(([, value]) => value?.trim())) },
      }));
      setMessage("Website suggestions are ready to review.");
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  }

  async function save() {
    if (!draft.artist.trim() || !draft.tone.trim() || busy) return;
    setBusy("saving"); setError(""); setMessage("");
    try {
      const details = { ...draft.details };
      for (const key of ["spotifyUrl", "pressKitUrl", "campaignLink"] as const) {
        if (details[key] !== undefined) details[key] = link(details[key]);
      }
      const saved = await api<BrandKit>("/brand-kits", { method: "POST", body: JSON.stringify({ ...draft, ...source(), details }) });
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
      <form className="mx-auto max-w-6xl px-4 pt-5 sm:px-8 sm:pt-8" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Artist brand kit</h2>
            <p className="mt-1 text-sm text-paper/60">Give the agent the context it needs to plan releases and write in the artist’s voice.</p>
          </div>
          {kits.length > 0 && <div className="flex flex-wrap gap-2">
            <Select label="Saved brand kits" value={selected} onChange={choose} className="min-w-36 flex-1 sm:max-w-64">
              <option value="">New brand kit</option>
              {kits.map((kit) => <option key={kit.id} value={kit.id}>{kit.artist}</option>)}
            </Select>
            <Button type="button" variant="soft" onClick={() => choose("")} disabled={!!busy}><Plus size={16} /> New kit</Button>
          </div>}
        </header>
        <fieldset disabled={!!busy} className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
          <Section title="Artist profile">
            <Field label="Artist name" value={draft.artist} required maxLength={120} onChange={(value) => update("artist", value)} />
            <Field label="Genre or scene" {...detail("genre")} maxLength={120} placeholder="e.g. Romanian dance-pop, club and festival circuit" />
            <Field label="Short bio" {...detail("bio")} maxLength={800} rows={3} placeholder="Where the artist is from, what they make, and what sets them apart" />
            <Field label="Website, Linktree or label page" value={draft.sourceUrl} maxLength={500} url placeholder="artist.com, linktr.ee/artist or a label roster page" onChange={(value) => update("sourceUrl", value)} />
            <Button type="button" variant="soft" disabled={!draft.artist.trim() || !draft.sourceUrl.trim()} onClick={analyze}>
              {busy === "reading" ? <Spinner /> : <Sparkles size={16} />} {busy === "reading" ? "Reading website…" : "Fill from website"}
            </Button>
          </Section>
          <Section title="Visual identity">
            <div className="grid grid-cols-3 gap-2">
              {PALETTE_LABELS.map((label, index) => <label key={label} className="grid min-w-0 gap-1 text-xs text-paper/75">
                <span>{label}</span>
                <input type="color" className="h-12 w-full cursor-pointer rounded-lg border border-white/15 bg-ink p-1 focus-visible:outline-2 focus-visible:outline-leaf" value={draft.palette[index]}
                  onChange={(event) => { const palette: Draft["palette"] = [...draft.palette]; palette[index] = event.target.value; update("palette", palette); }} />
                <span className="truncate font-mono">{draft.palette[index]}</span>
              </label>)}
            </div>
            <Field label="Typography" value={draft.typography} maxLength={180} onChange={(value) => update("typography", value)} placeholder="e.g. bold condensed headlines, sentence-case lyrics" />
            <Field label="Visual references" value={draft.notes} rows={3} maxLength={400} onChange={(value) => update("notes", value)} placeholder="e.g. handheld backstage footage, warm flash, dark green accents" />
            <Field label="Press kit or approved assets link" {...detail("pressKitUrl")} maxLength={500} url placeholder="https://…" />
          </Section>
          <Section title="Audience and content">
            <Field label="Priority fans, markets and languages" {...detail("audience")} maxLength={500} rows={2} placeholder="e.g. Romanian core fans and international club listeners" />
            <Field label="Voice and sample caption" value={draft.tone} required rows={2} maxLength={400} onChange={(value) => update("tone", value)} placeholder="e.g. direct, playful, talks to fans as ‘tu’. Include a line that sounds like the artist." />
            <Field label="Recurring content themes" {...detail("contentThemes")} maxLength={500} rows={2} placeholder="e.g. festival POV, studio sessions, lyrics fans sing back" />
            <Field label="Topics or visuals to avoid" {...detail("avoid")} maxLength={500} rows={2} placeholder="e.g. unrelated performers, unannounced features, sponsor logos" />
          </Section>
          <Section title="Release campaign">
            <Field label="Focus track" {...detail("campaignTrack")} maxLength={200} placeholder="Match the title in Songs" />
            <Field label="Campaign goal and call to action" {...detail("campaignGoal")} maxLength={500} rows={2} placeholder="e.g. Get pre-saves before Friday, then send fans to the official video" />
            <Field label="Campaign link" {...detail("campaignLink")} maxLength={500} url placeholder="Pre-save, smart link, official video or tickets" />
            <Field label="Key dates, credits and release details" value={draft.facts ?? ""} maxLength={1500} rows={3} onChange={(value) => update("facts", value)} placeholder="Confirmed features, release dates, tour stops or catalog milestones" />
          </Section>
          <Section title="Official profiles" wide>
            <Field label="Spotify artist profile" {...detail("spotifyUrl")} maxLength={500} url placeholder="https://open.spotify.com/artist/…" />
            <Field label="Social and video profiles" {...detail("socialLinks")} maxLength={800} rows={3} placeholder="Add official TikTok, Instagram, YouTube and other profiles, one per line" />
          </Section>
        </fieldset>
        <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-white/10 bg-panel py-3">
          <Button type="submit" disabled={!!busy || !draft.artist.trim() || !draft.tone.trim()}>
            {busy === "saving" ? <Spinner /> : <Check size={16} />} {busy === "saving" ? "Saving…" : "Save brand kit"}
          </Button>
          {error && <p role="alert" className="text-sm text-[#f0a3ad]">{error}</p>}
          <span role="status" className="text-sm text-leaf">{message}</span>
        </div>
      </form>
    </div>
  );
}
