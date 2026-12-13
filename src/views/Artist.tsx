import { ExternalLink, Globe, Music2 } from "lucide-react";
import { useStudio } from "../store";

// The artist's kit: photos and website. Shown for the demo artist (The Motans, Global Records).
// Photos are a reference for the brand and the press kit; generated videos still use a fictional lead,
// because an AI likeness of a real person needs that person's written consent.
const ARTIST = {
  name: "The Motans",
  label: "Global Records · Romania",
  website: "https://themotans.com",
  photos: [
    { src: "/artist/the-motans-2018.jpg", alt: "The Motans in 2018, standing by a lake in a white linen shirt and grey waistcoat", credit: "Global Records, LLC · CC BY-SA 4.0 · Wikimedia Commons" },
    { src: "/artist/the-motans-live-2018.jpg", alt: "The Motans playing live in a studio with guitar, bass and drums", credit: "The Motans Live 2018 · CC BY 3.0 · Wikimedia Commons" },
    { src: "/artist/the-motans-2023.jpg", alt: "The Motans singing on stage in red and purple light", credit: "AutumnalForest · CC0 · Wikimedia Commons" },
    { src: "/artist/the-motans-awards-2021.jpg", alt: "The Motans performing to a large crowd at The Artist Awards 2021, black and white", credit: "Global Records, LLC · CC BY-SA 4.0 · Wikimedia Commons" },
    { src: "/artist/the-motans-portrait.jpg", alt: "The Motans, portrait in a dark suit and teal shirt", credit: "Press photo" },
  ],
};

export default function ArtistView() {
  // Only the artist's own songs (the demo account also holds other roster songs).
  const songs = useStudio().songs.filter((s) => /motans/i.test(`${s.artist ?? ""} ${s.title ?? ""}`));
  return (
    <div className="space-y-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-leaf">{ARTIST.label}</p>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight">{ARTIST.name}</h2>
          <p className="mt-1 text-sm text-paper/60">Your studio already knows you: your photos, your website and your released songs shape every brief and every video.</p>
        </div>
        <a href={ARTIST.website} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/[0.06] px-4 text-sm font-semibold hover:bg-white/10">
          <Globe size={16} aria-hidden /> themotans.com <ExternalLink size={14} aria-hidden />
        </a>
      </div>

      <section aria-labelledby="photos">
        <h3 id="photos" className="mb-3 text-sm font-semibold text-paper/70">Photos</h3>
        <div className="grid max-w-5xl grid-cols-3 gap-3 lg:grid-cols-5">
          {ARTIST.photos.map((p) => (
            <figure key={p.src} className="overflow-hidden rounded-xl bg-ink ring-1 ring-white/[0.06]">
              <img src={p.src} alt={p.alt} className="aspect-[4/5] w-full object-cover" loading="lazy" />
              <figcaption className="truncate px-2 py-1.5 text-[10px] text-paper/45" title={p.credit}>{p.credit}</figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-3 text-xs text-paper/50">Brands see these photos with your offers. Generated videos use a fictional lead: an AI likeness of you needs your written consent first.</p>
      </section>

      {songs.length > 0 && <section aria-labelledby="music">
        <h3 id="music" className="mb-3 text-sm font-semibold text-paper/70">Released songs</h3>
        <ul className="divide-y divide-white/[0.06] rounded-2xl bg-ink ring-1 ring-white/[0.06]">
          {songs.map((s) => <li key={s.songId} className="flex items-center gap-3 px-4 py-3 text-sm"><Music2 size={16} className="text-leaf" aria-hidden /><span className="font-semibold">{s.title ?? "Untitled"}</span>{s.artist && <span className="text-paper/50">{s.artist}</span>}</li>)}
        </ul>
      </section>}
    </div>
  );
}
