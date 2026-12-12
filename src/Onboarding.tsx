import { useState } from "react";
import { Check, X } from "lucide-react";
import { useNavigate } from "react-router";
import { api } from "./api";
import { useStudio } from "./store";
import { Button } from "./ui";
import { UploadForm } from "./views/Songs";

// First run: who you are and which song you want to pitch.
const KEY = "earcut.onboarded";
const STEPS = [{ label: "Artist profile" }, { label: "Released song" }];

export function Onboarding() {
  const { songs, loaded, refresh, setSongId } = useStudio();
  const navigate = useNavigate();
  const [done, setDone] = useState(() => { try { return !!localStorage.getItem(KEY); } catch { return false; } });
  const [step, setStep] = useState(0);
  const [artist, setArtist] = useState("");
  const [site, setSite] = useState("");
  const [socials, setSocials] = useState({ instagram: "", tiktok: "", youtube: "" });
  const [reading, setReading] = useState<"" | "reading" | "done" | "failed">("");

  const finish = () => { try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ } setDone(true); };
  if (done || !loaded || (songs.length > 0 && step === 0)) return null;

  function aboutYou(e: React.FormEvent) {
    e.preventDefault();
    const url = site.trim() && (/^https?:\/\//i.test(site.trim()) ? site.trim() : `https://${site.trim()}`);
    if (artist.trim() && url) {
      // Runs while they upload: reads home, concerts, news and about pages, then saves the brand kit.
      setReading("reading");
      const source = { artist: artist.trim(), sourceUrl: url };
      api<Record<string, unknown>>("/brand-kits/analyze", { method: "POST", body: JSON.stringify(source) })
        .then((draft) => {
          const links = Object.values(socials).map((v) => v.trim()).filter(Boolean);
          const details = { ...((draft.details as Record<string, string> | undefined) ?? {}) };
          if (links.length) details.socialLinks = [details.socialLinks, ...links].filter(Boolean).join("\n").slice(0, 800);
          return api("/brand-kits", { method: "POST", body: JSON.stringify({ ...draft, ...source, details }) });
        })
        .then(() => setReading("done"), () => setReading("failed"));
    }
    setStep(1);
  }

  return (
    <div role="dialog" aria-modal aria-label="Welcome to Earcut" className="fixed inset-0 z-30 grid place-items-center bg-black/70 p-4">
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-panel p-6 shadow-2xl ring-1 ring-white/10 sm:p-8">
        <div className="mb-6 flex items-center gap-2">
          <ol className="flex flex-1 items-center gap-2 text-sm">
            {STEPS.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-6 bg-white/15" aria-hidden />}
                <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${i < step ? "bg-leaf text-ink" : i === step ? "bg-paper text-ink" : "bg-white/10 text-paper/60"}`}>{i < step ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
                <span className={`hidden sm:inline ${i === step ? "font-semibold" : "text-paper/55"}`}>{s.label}</span>
              </li>
            ))}
          </ol>
          <button onClick={finish} aria-label="Skip the welcome" className="grid size-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06] hover:text-paper"><X size={18} /></button>
        </div>

        {step === 0 && (
          <form onSubmit={aboutYou} className="space-y-5">
            <div><h2 className="text-2xl font-bold">Set up your artist profile</h2><p className="mt-1 text-sm text-paper/60">Add an artist name, website or socials to help Earcut match your campaign videos to your style.</p></div>
            <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Artist name</span>
              <input value={artist} onChange={(e) => setArtist(e.target.value)} autoFocus placeholder="e.g. The Motans" className="min-h-11 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
            <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">Website or Linktree</span>
              <input value={site} onChange={(e) => setSite(e.target.value)} inputMode="url" autoCapitalize="none" placeholder="themotans.com or linktr.ee/themotans" className="min-h-11 w-full rounded-xl border border-white/10 bg-ink px-3 text-base" /></label>
            <div className="grid gap-2 sm:grid-cols-3">
              {([["instagram", "Instagram", "instagram.com/…"], ["tiktok", "TikTok", "tiktok.com/@…"], ["youtube", "YouTube", "youtube.com/@…"]] as const).map(([k, label, ph]) => (
                <label key={k} className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">{label}</span>
                  <input value={socials[k]} onChange={(e) => setSocials({ ...socials, [k]: e.target.value })} inputMode="url" autoCapitalize="none" placeholder={ph} className="min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-sm" /></label>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(1)} className="text-sm text-paper/55 hover:text-paper">Skip this</button>
              <Button type="submit" className="min-h-11 px-6">Choose a released song</Button>
            </div>
          </form>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div><h2 className="text-2xl font-bold">Add a released song</h2>
              <p className="mt-1 text-sm text-paper/60">Use a track you have permission to pair with a brand’s product.</p></div>
            {reading && <p className="text-xs text-paper/50">{reading === "reading" ? "Reading your website…" : reading === "done" ? "Artist profile saved." : "We couldn't read the website."}</p>}
            <div className="-mx-4 sm:-mx-8"><UploadForm bare onDone={async (id) => { await refresh(); setSongId(id); finish(); navigate("/deals"); }} /></div>
          </div>
        )}
      </div>
    </div>
  );
}
