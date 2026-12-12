import { useState } from "react";
import { GoogleButton, type User, DemoButton, type Role } from "./auth";

export default function SignIn({ onUser }: { onUser: (u: User) => void }) {
  const [role, setRole] = useState<Role>(() => (new URLSearchParams(location.search).get("as") === "brand" ? "brand" : "artist"));
  return (
    <main className="flex min-h-screen bg-ink text-paper lg:h-screen lg:overflow-hidden lg:p-3">
      {/* Left: sign-in card */}
      <section className="flex w-full flex-col bg-panel px-6 py-10 sm:px-14 lg:max-w-[600px] lg:overflow-y-auto lg:rounded-3xl lg:py-12">
        <a href="https://earcut.com" aria-label="Earcut home"><img src="/brand/logo.png" alt="Earcut" className="h-14 w-auto" /></a>

        <div className="my-auto py-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-paper/45">Earcut studio · sign in</p>
          <h1 className="mt-3 text-[40px] font-extrabold leading-[1.05] tracking-tight">Sign in to<br />the studio</h1>
          <p className="mt-4 max-w-sm text-paper/60">{role === "brand" ? "Post offers to artists. They accept, Earcut makes the videos with your product in them." : "Turn your song into short videos, cut on the beat and ready for TikTok, Reels and Shorts."}</p>

          <p className="mb-3 mt-10 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/45">I am</p>
          <div role="radiogroup" aria-label="I am" className="grid max-w-[400px] grid-cols-2 gap-3">
            {([["artist", "An artist", "songs → videos"], ["brand", "A brand owner", "offers → videos"]] as const).map(([r, title, sub]) => (
              <button key={r} role="radio" aria-checked={role === r} onClick={() => setRole(r)}
                className={`rounded-2xl border px-4 py-3 text-left transition ${role === r ? "border-leaf bg-leaf/10" : "border-white/10 hover:border-white/25"}`}>
                <span className="flex items-center gap-2 text-sm font-semibold"><span className={`size-2 rounded-full ${role === r ? "bg-leaf" : "border border-paper/40"}`} />{title}</span>
                <span className="mt-1 block font-mono text-[11px] text-paper/50">{sub}</span>
              </button>
            ))}
          </div>

          <div className="mt-6 flex max-w-[400px] flex-col gap-3">
            <GoogleButton onUser={onUser} role={role} />
            <div className="flex items-center gap-3 font-mono text-[11px] text-paper/40"><span className="h-px flex-1 bg-white/10" />or<span className="h-px flex-1 bg-white/10" /></div>
            <DemoButton onUser={onUser} role={role} />
          </div>

          <Flow steps={role === "brand" ? ["Offer", "Artist", "Song", "Video", "#ad"] : ["Song", "Best part", "Shots", "Video", "Post"]} />
        </div>

        <p className="text-xs leading-relaxed text-paper/45">
          By continuing you agree to our <a href="https://earcut.com/terms" className="underline hover:text-paper">Terms of Service</a> and{" "}
          <a href="https://earcut.com/privacy" className="underline hover:text-paper">Privacy Policy</a>. We only use your name, email and profile picture.
        </p>
      </section>

      {/* Right: campaign examples (AI-generated images, fictional artists and brands) */}
      <section className="relative hidden flex-1 flex-col overflow-hidden px-12 pt-14 lg:flex">
        <h2 className="mx-auto max-w-2xl text-center text-[40px] font-extrabold leading-[1.1] tracking-tight">
          Short videos built around <span className="text-leaf">your song.</span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-paper/60">Brands test products with an artist's audience before paying for a full shoot.</p>
        <div className="fade-y mt-8 grid flex-1 grid-cols-3 gap-4 overflow-hidden">
          <CampaignColumn items={[CAMPAIGNS[0], CAMPAIGNS[3], CAMPAIGNS[0], CAMPAIGNS[3]]} dir="up" />
          <CampaignColumn items={[CAMPAIGNS[1], CAMPAIGNS[4], CAMPAIGNS[1], CAMPAIGNS[4]]} dir="down" />
          <CampaignColumn items={[CAMPAIGNS[2], CAMPAIGNS[5], CAMPAIGNS[2], CAMPAIGNS[5]]} dir="up" />
        </div>
        <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-paper/45">AI-generated examples. Fictional artists and brands.</p>
      </section>
    </main>
  );
}

const CAMPAIGNS = [
  { img: "/campaigns/fizz.jpg", brand: "Fizz & Co", product: "Sparkling Lime", line: "summer tastes like this" },
  { img: "/campaigns/nordwind.jpg", brand: "Nordwind", product: "Pulse sneakers", line: "the city at 2am" },
  { img: "/campaigns/lumen.jpg", brand: "Lumen", product: "Shot on Lumen X", line: "front row, every night" },
  { img: "/campaigns/velour.jpg", brand: "Velour", product: "Glow lipstick, Coral 07", line: "ten minutes to stage" },
  { img: "/campaigns/sunline.jpg", brand: "Sunline Festival", product: "Summer 2027 pass", line: "see you in the crowd" },
  { img: "/campaigns/ride.jpg", brand: "Ride", product: "E-scooters", line: "no last train needed" },
];

function CampaignColumn({ items, dir }: { items: (typeof CAMPAIGNS)[number][]; dir: "up" | "down" }) {
  return (
    <div className="overflow-hidden">
      <div className={`flex flex-col gap-4 ${dir === "up" ? "drift-up" : "drift-down"}`}>
        {[...items, ...items].map((c, i) => (
          <figure key={i} className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
            <img src={c.img} alt={`AI-generated example: a fictional artist with ${c.brand} ${c.product}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/70" />
            <div className="absolute inset-x-3 top-3 flex flex-wrap gap-1.5 text-[10px] font-semibold text-white">
              <span className="rounded-md bg-black/55 px-2 py-1">AI-generated</span>
              <span className="rounded-md bg-black/55 px-2 py-1">Paid partnership</span>
            </div>
            <p className="absolute inset-x-4 top-[38%] text-center text-xl font-extrabold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">{c.line}</p>
            <figcaption className="absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-black">
              <span className="min-w-0"><span className="block text-[9px] font-bold uppercase tracking-wider text-black/50">{c.brand}</span><span className="block truncate text-sm font-bold">{c.product}</span></span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

// Thin-line node chain (how Earcut works for this role).
function Flow({ steps }: { steps: readonly string[] }) {
  return (
    <div className="mt-12 max-w-[400px] border-t border-white/10 pt-8" aria-label={`How it works: ${steps.join(", then ")}`}>
      <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/45">How it works</p>
      <ol className="relative flex items-start justify-between">
        <span className="absolute left-3 right-3 top-3 h-px bg-white/15" aria-hidden />
        {steps.map((s, i) => (
          <li key={s} className="relative flex w-16 flex-col items-center gap-2 text-center">
            <span className={`grid size-6 place-items-center rounded-full border bg-panel ${i === steps.length - 1 ? "border-leaf" : "border-paper/40"}`}>
              <span className={`size-2 rounded-full ${i === 0 || i === steps.length - 1 ? "bg-leaf" : "bg-paper/60"}`} />
            </span>
            <span className="font-mono text-[11px] leading-tight text-paper/65">{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
