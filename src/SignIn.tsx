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
          <h1 className="text-[44px] font-extrabold leading-[1.05] tracking-tight">Sign in to<br />the studio</h1>
          <p className="mt-4 max-w-sm text-paper/60">{role === "brand" ? "Post offers to artists. They accept, Earcut makes the videos with your product in them." : "Turn your song into short videos with lyrics, beat-cut footage and hooks, ready for TikTok, Reels and Shorts."}</p>

          <p className="mb-2 mt-10 text-sm font-medium text-paper/80">I am</p>
          <div role="radiogroup" aria-label="I am" className="inline-flex rounded-full bg-white/[0.06] p-1">
            {(["artist", "brand"] as const).map((r) => (
              <button key={r} role="radio" aria-checked={role === r} onClick={() => setRole(r)}
                className={`min-h-10 rounded-full px-5 text-sm font-semibold transition ${role === r ? "bg-paper text-ink" : "text-paper/70 hover:text-paper"}`}>{r === "artist" ? "an artist" : "a brand owner"}</button>
            ))}
          </div>
          <div className="mt-8 flex max-w-[400px] flex-col gap-3">
            <GoogleButton onUser={onUser} role={role} />
            <div className="flex items-center gap-3 text-xs text-paper/40"><span className="h-px flex-1 bg-white/10" />or<span className="h-px flex-1 bg-white/10" /></div>
            <DemoButton onUser={onUser} role={role} />
          </div>

          <ol className="mt-12 space-y-4 border-t border-white/10 pt-8 text-sm text-paper/70">
            {(role === "brand"
              ? ["Post an offer: product, brief and budget", "Artists accept it for one of their songs", "Earcut makes the videos with your product in them"]
              : ["Add your song or its music video", "Pick a look: Earcut finds the best part and cuts on the beat", "Edit, then post from your own account"]).map((s, i) => (
              <li key={i} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-leaf/15 text-xs font-bold text-leaf">{i + 1}</span>{s}</li>
            ))}
          </ol>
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
