import { useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import { BadgeDollarSign, Check, CalendarDays, Clapperboard, Film, LogOut, MessageSquareText, Music2, Palette } from "lucide-react";
import { switchRole, type User } from "./auth";
import { StudioProvider, useStudio } from "./store";
import { MakeVideos } from "./views/MakeVideos";
import { Onboarding } from "./Onboarding";
import { ThemeToggle } from "./ThemeToggle";
import CalendarView from "./views/Calendar";
import AgentView from "./views/Agent";
import SongsView from "./views/Songs";
import BrandView from "./views/Brand";
import VideosView from "./views/Videos";
import ClipsView from "./views/Clips";
import DealsView from "./views/Deals";

const NAV = [
  { to: "/songs", label: "Songs", icon: Music2 },
  { to: "/clips", label: "Clips", icon: Film },
  { to: "/videos", label: "Videos", icon: Clapperboard },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/deals", label: "Deals", icon: BadgeDollarSign },
  { to: "/agent", label: "Agent", icon: MessageSquareText },
  { to: "/brand", label: "Brand kit", icon: Palette },
];
const TITLES: Record<string, string> = { "/calendar": "Calendar", "/agent": "Agent", "/songs": "Songs", "/videos": "Videos", "/brand": "Brand kit", "/clips": "Clips", "/deals": "Offers" };

const BRAND_NAV = [
  { to: "/deals", label: "Offers", icon: BadgeDollarSign },
];

export default function Shell({ user, onSignOut, onUser }: { user: User; onSignOut(): void; onUser(u: User): void }) {
  const isBrand = user.role === "brand";
  const nav = isBrand ? BRAND_NAV : NAV;
  const [switching, setSwitching] = useState(false);
  async function toggleRole() {
    setSwitching(true);
    const role = isBrand ? "artist" : "brand";
    try { await switchRole(role); onUser({ ...user, role }); } finally { setSwitching(false); }
  }
  const { pathname } = useLocation();
  const title = TITLES["/" + pathname.split("/")[1]] ?? "Studio";
  return (
    <StudioProvider>
      {!isBrand && <Onboarding />}
      <div className="flex h-dvh gap-2 bg-ink p-2 text-paper">
        <nav aria-label="Studio" className="flex w-14 shrink-0 flex-col items-center overflow-y-auto rounded-2xl bg-panel py-3 sm:w-[76px] sm:py-4">
          <a href="https://earcut.com" className="mb-6 grid h-11 w-11 place-items-center rounded-xl bg-ink" aria-label="Earcut home">
            <img src="/favicon.svg" alt="" className="h-9 w-9" />
          </a>
          <div className="flex flex-col gap-1.5">
            {nav.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-11 w-12 flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-medium transition sm:w-16 sm:text-[10.5px] ${isActive ? "bg-paper text-ink" : "text-paper/60 hover:bg-white/[0.06] hover:text-paper"}`}>
                <Icon size={19} strokeWidth={1.8} /><span className="w-full px-1 text-center leading-tight">{label}</span>
              </NavLink>
            ))}
          </div>
          <div className="mt-auto flex flex-col items-center gap-3">
            <ThemeToggle />
            <button onClick={toggleRole} disabled={switching} title={isBrand ? "Switch to the artist Studio" : "Switch to the brand Studio"}
              className="w-12 rounded-xl bg-white/[0.05] px-1 py-2 text-[10px] font-semibold leading-tight text-paper/70 hover:bg-white/10 hover:text-paper disabled:opacity-50 sm:w-16">{isBrand ? "Brand" : "Artist"}<br /><span className="font-normal text-paper/45">switch</span></button>
            {user.picture ? <img src={user.picture} alt="" title={user.email} referrerPolicy="no-referrer" className="h-9 w-9 rounded-full" />
              : <span className="grid h-9 w-9 place-items-center rounded-full bg-leaf font-bold text-ink">{(user.name ?? user.email)[0]}</span>}
            <button onClick={onSignOut} title="Sign out" aria-label="Sign out" className="grid h-10 w-10 place-items-center rounded-xl text-paper/60 hover:bg-white/[0.06] hover:text-paper"><LogOut size={18} /></button>
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-panel">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] px-4 sm:h-16 sm:px-6">
            <h1 className="sr-only">{title}</h1>
            {isBrand ? <p className="text-sm font-semibold text-paper/80">Brand Studio</p> : <Steps />}
          </header>
          <main className="min-h-0 flex-1">
            <Routes>
              <Route path="/" element={<Navigate to={isBrand ? "/deals" : "/songs"} replace />} />
              <Route path="/calendar" element={<CalendarView />} />
              <Route path="/agent" element={<AgentView />} />
              <Route path="/songs" element={<SongsView />} />
              <Route path="/videos" element={<VideosView />} />
              <Route path="/clips" element={<ClipsView />} />
              <Route path="/deals" element={<DealsView role={isBrand ? "brand" : "artist"} />} />
              <Route path="/brand" element={<BrandView />} />
              <Route path="*" element={<Navigate to="/songs" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </StudioProvider>
  );
}

// The same four steps as the landing page, always visible: where you are and what comes next.
function Steps() {
  const { pathname } = useLocation();
  const go = useNavigate();
  const { songs, plans, songId } = useStudio();
  const [making, setMaking] = useState(false);
  const at = pathname.split("/")[1];
  const steps = [
    { n: 1, label: "Add your song", done: songs.length > 0, active: at === "songs", onClick: () => go("/songs") },
    { n: 2, label: "Pick a look", done: plans.length > 0, active: false, onClick: () => (songs.length ? setMaking(true) : go("/songs")) },
    { n: 3, label: "Get videos", done: false, active: at === "videos", onClick: () => go("/videos") },
    { n: 4, label: "Edit and post", done: false, active: at === "calendar", onClick: () => go("/calendar") },
  ];
  const next = steps.find((s) => !s.done);
  return (
    <>
      <ol className="flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-1.5 text-sm">
        {steps.map((s, i) => (
          <li key={s.n} className="flex shrink-0 items-center gap-1">
            {i > 0 && <span className="h-px w-3 bg-white/15 sm:w-6" aria-hidden />}
            <button onClick={s.onClick} aria-current={s.active ? "step" : undefined}
              className={`flex min-h-9 items-center gap-2 rounded-full px-2.5 transition sm:px-3 ${s.active ? "bg-paper text-ink" : s === next ? "bg-leaf/20 text-leaf ring-1 ring-leaf/50" : "text-paper/60 hover:bg-white/[0.06] hover:text-paper"}`}>
              <span className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${s.done ? "bg-leaf text-ink" : s.active ? "bg-ink text-paper" : "bg-white/10"}`}>{s.done ? <Check size={12} strokeWidth={3} /> : s.n}</span>
              <span className="hidden md:inline">{s.label}</span>
            </button>
          </li>
        ))}
      </ol>
      {making && <MakeVideos songId={songId} onClose={() => setMaking(false)} />}
    </>
  );
}
