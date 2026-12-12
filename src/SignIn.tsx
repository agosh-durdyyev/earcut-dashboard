import { useState } from "react";
import { GoogleButton, type User, DemoButtons, type Role } from "./auth";

// Sample content for the showcase. Artist and song are fictional (Mara Vale, "Night Drive").
type Tile = { kind: "video"; template: string; hook: string; bg: string } | { kind: "hook"; market: string; lang: string; hook: string; note: string };

const TILES: Tile[] = [
  { kind: "video", template: "POV text", hook: "pov: it's 2am and this song just gets it", bg: "from-[#3b3f2a] to-[#74A54D]" },
  { kind: "hook", market: "RO", lang: "Română", hook: "când melodia asta pornește la 2 noaptea și brusc ai chef de un drum fără destinație", note: "Tease · D−2 · 21:00" },
  { kind: "video", template: "Reply to fan", hook: "replying to @nightowl: yes, the bridge is about him", bg: "from-[#1f2f3a] to-[#3f7f8f]" },
  { kind: "hook", market: "ES", lang: "Español", hook: "esa canción que pones cuando no quieres llegar a casa todavía", note: "Drop · D0 · 20:30" },
  { kind: "video", template: "Lyric react", hook: "wait for the second line…", bg: "from-[#2a2a2a] to-[#5c6b4a]" },
  { kind: "hook", market: "TR", lang: "Türkçe", hook: "gece 2'de bu şarkı çalınca kimse eve dönmek istemiyor", note: "Momentum · D+3 · 22:00" },
  { kind: "video", template: "Green screen", hook: "story time: why we wrote this in one night", bg: "from-[#3a301f] to-[#a8873f]" },
  { kind: "hook", market: "BR", lang: "Português", hook: "aquela música que transforma qualquer volta pra casa em clipe", note: "Drop · D0 · 19:00" },
  { kind: "video", template: "POV text", hook: "the drop at 0:42 >>>", bg: "from-[#2f2a3a] to-[#6a5c8f]" },
  { kind: "hook", market: "DE", lang: "Deutsch", hook: "wenn der Song um 2 Uhr nachts läuft und du einfach weiterfährst", note: "Tease · D−1 · 20:00" },
];

const BARS = [30, 55, 80, 45, 95, 60, 35, 70, 100, 50, 75, 40];

function Card({ t }: { t: Tile }) {
  if (t.kind === "video")
    return (
      <div className={`relative aspect-[9/16] overflow-hidden rounded-2xl bg-gradient-to-b ${t.bg} ring-1 ring-white/10`}>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 text-[10px] font-bold uppercase tracking-wider text-white/80">
          <span>{t.template}</span><span className="rounded bg-black/40 px-1.5 py-0.5">AI</span>
        </div>
        <p className="absolute inset-x-4 top-[38%] text-center text-[15px] font-extrabold leading-snug text-white">{t.hook}</p>
        <div className="absolute inset-x-3 bottom-3 flex h-6 items-end gap-[3px]">
          {BARS.map((h, i) => <span key={i} className="flex-1 rounded-sm bg-white/50" style={{ height: `${h}%` }} />)}
        </div>
      </div>
    );
  return (
    <div className="rounded-2xl border border-white/10 bg-panel p-4">
      <div className="mb-2 flex items-center gap-2 text-xs">
        <span className="rounded-md bg-leaf/15 px-1.5 py-0.5 font-bold text-leaf">{t.market}</span>
        <span className="text-paper/50">{t.lang}</span>
      </div>
      <p className="text-[15px] font-semibold leading-snug text-paper">“{t.hook}”</p>
      <p className="mt-3 text-xs text-paper/45">{t.note}</p>
    </div>
  );
}

function Column({ tiles, dir }: { tiles: Tile[]; dir: "up" | "down" }) {
  return (
    <div className="h-full overflow-hidden">
      <div className={`flex flex-col gap-4 ${dir === "up" ? "drift-up" : "drift-down"}`}>
        {[...tiles, ...tiles].map((t, i) => <Card key={i} t={t} />)}
      </div>
    </div>
  );
}

export default function SignIn({ onUser }: { onUser: (u: User) => void }) {
  const [role, setRole] = useState<Role>(() => (new URLSearchParams(location.search).get("as") === "brand" ? "brand" : "artist"));
  const cols = [TILES.filter((_, i) => i % 3 === 0), TILES.filter((_, i) => i % 3 === 1), TILES.filter((_, i) => i % 3 === 2)];
  return (
    <main className="flex min-h-screen bg-ink text-paper lg:h-screen lg:overflow-hidden lg:p-3">
      {/* Left: sign-in card */}
      <section className="flex w-full flex-col bg-panel px-6 py-10 sm:px-14 lg:max-w-[600px] lg:overflow-y-auto lg:rounded-3xl lg:py-12">
        <a href="https://earcut.com" aria-label="Earcut home"><img src="/brand/logo.png" alt="Earcut" className="h-14 w-auto" /></a>

        <div className="my-auto py-12">
          <h1 className="text-[44px] font-extrabold leading-[1.05] tracking-tight">Sign in to<br />the studio</h1>
          <p className="mt-4 max-w-sm text-paper/60">{role === "brand" ? "Post offers to artists. They accept, Earcut makes the videos with your product in them." : "Turn your song into short videos with lyrics, beat-cut footage and hooks, ready for TikTok, Reels and Shorts."}</p>

          <div role="radiogroup" aria-label="I am" className="mt-10 inline-flex rounded-xl bg-white/[0.06] p-1">
            {(["artist", "brand"] as const).map((r) => (
              <button key={r} role="radio" aria-checked={role === r} onClick={() => setRole(r)}
                className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition ${role === r ? "bg-paper text-ink" : "text-paper/70 hover:text-paper"}`}>{r === "artist" ? "I'm an artist" : "I'm a brand"}</button>
            ))}
          </div>
          <p className="mb-3 mt-6 text-sm font-medium text-paper/80">Continue with</p>
          <GoogleButton onUser={onUser} role={role} />
          <div className="mt-5"><DemoButtons onUser={onUser} /></div>

          <ol className="mt-12 space-y-4 border-t border-white/10 pt-8 text-sm text-paper/70">
            {["Add a song from a file or a link", "Pick a look: AI writes the hooks and cuts the footage", "Edit any video, then download or schedule"].map((s, i) => (
              <li key={i} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-leaf/15 text-xs font-bold text-leaf">{i + 1}</span>{s}</li>
            ))}
          </ol>
        </div>

        <p className="text-xs leading-relaxed text-paper/45">
          By continuing you agree to our <a href="https://earcut.com/terms" className="underline hover:text-paper">Terms of Service</a> and{" "}
          <a href="https://earcut.com/privacy" className="underline hover:text-paper">Privacy Policy</a>. We only use your name, email and profile picture.
        </p>
      </section>

      {/* Right: headline + drifting sample output */}
      <section className="relative hidden flex-1 flex-col overflow-hidden px-12 pt-14 lg:flex">
        <h2 className="mx-auto max-w-2xl text-center text-[40px] font-extrabold leading-[1.1] tracking-tight">
          Your song in. <span className="text-leaf">Videos people stop for</span> out.
        </h2>
        <div className="fade-y mt-10 grid flex-1 grid-cols-3 gap-4 overflow-hidden">
          <Column tiles={cols[0]} dir="up" />
          <Column tiles={cols[1]} dir="down" />
          <Column tiles={cols[2]} dir="up" />
        </div>
        <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-paper/40">Sample output for a fictional artist.</p>
      </section>
    </main>
  );
}
