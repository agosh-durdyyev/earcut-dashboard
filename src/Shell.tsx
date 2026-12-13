import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import { BadgeDollarSign, Check, CalendarDays, Clapperboard, Film, LogOut, MessageCircle, Music2, UserRound } from "lucide-react";
import { switchRole, type User } from "./auth";
import { StudioProvider, useStudio } from "./store";
import { Onboarding } from "./Onboarding";
import { ThemeToggle } from "./ThemeToggle";
import CalendarView from "./views/Calendar";
import AgentView from "./views/Agent";
import SongsView from "./views/Songs";
import BrandView from "./views/Brand";
import VideosView from "./views/Videos";
import ClipsView from "./views/Clips";
import DealsView from "./views/Deals";
import MessagesView from "./views/Messages";
import ArtistView from "./views/Artist";
import { api } from "./api";
import { threadsForRole } from "./messaging";
import type { Role } from "./auth";

const NAV = [
  { to: "/deals", label: "Offers", icon: BadgeDollarSign },
  { to: "/messages", label: "Messages", icon: MessageCircle },
  { to: "/artist", label: "Artist", icon: UserRound },
  { to: "/songs", label: "Songs", icon: Music2 },
  { to: "/clips", label: "Clips", icon: Film },
  { to: "/videos", label: "Videos", icon: Clapperboard },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
];
const TITLES: Record<string, string> = { "/artist": "Artist", "/calendar": "Calendar", "/agent": "Agent", "/songs": "Songs", "/videos": "Videos", "/brand": "Brand kit", "/clips": "Clips", "/deals": "Offers", "/messages": "Messages" };

const BRAND_NAV = [
  { to: "/deals", label: "Offers", icon: BadgeDollarSign },
  { to: "/messages", label: "Messages", icon: MessageCircle },
];

// Unread message count for the rail badge (polled; the inbox itself polls faster while open).
function useUnread(role: Role) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () => api<{ threads: { as: Role; unread: number }[] }>("/threads").then((r) => {
      if (active) setN(threadsForRole(r.threads, role).reduce((sum, t) => sum + t.unread, 0));
    }, () => {});
    load(); const t = setInterval(load, 15000); return () => { active = false; clearInterval(t); };
  }, [role]);
  return n;
}

export default function Shell({ user, onSignOut, onUser }: { user: User; onSignOut(): void; onUser(u: User): void }) {
  const isBrand = user.role === "brand";
  const nav = isBrand ? BRAND_NAV : NAV;
  const [switching, setSwitching] = useState(false);
  const [editing, setEditing] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const role = isBrand ? "brand" : "artist";
  const unread = useUnread(role);
  const go = useNavigate();
  async function toggleRole() {
    setSwitching(true); setSwitchError("");
    const role = isBrand ? "artist" : "brand";
    try {
      const next = await switchRole(role, user);
      go("/deals", { replace: true });
      onUser(next);
    } catch (e) { setSwitchError((e as Error).message); }
    finally { setSwitching(false); }
  }
  const { pathname } = useLocation();
  const title = TITLES["/" + pathname.split("/")[1]] ?? "Studio";
  return (
    <StudioProvider>
      <Onboarding key={user.role} role={isBrand ? "brand" : "artist"} />
      {editing && <Onboarding role={isBrand ? "brand" : "artist"} mode="edit" onClose={() => setEditing(false)} />}
      <div className="flex h-dvh gap-2 bg-ink p-2 text-paper">
        <nav aria-label="Studio" className="flex w-14 shrink-0 flex-col items-center overflow-y-auto rounded-2xl bg-panel py-3 sm:w-[76px] sm:py-4">
          <a href="https://earcut.com" className="mb-6 grid h-11 w-11 place-items-center rounded-xl bg-ink" aria-label="Earcut home">
            <img src="/favicon.svg" alt="" className="h-9 w-9" />
          </a>
          <div className="flex flex-col gap-1.5">
            {nav.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-11 w-12 flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-medium transition sm:w-16 sm:text-[10.5px] ${isActive ? "bg-sel text-on-sel" : "text-paper/60 hover:bg-white/[0.06] hover:text-paper"}`}>
                <span className="relative"><Icon size={19} strokeWidth={1.8} />{to === "/messages" && unread > 0 && <span aria-label={`${unread} unread`} className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-leaf px-1 text-[9px] font-bold text-ink">{unread > 9 ? "9+" : unread}</span>}</span><span className="w-full px-1 text-center leading-tight">{label}</span>
              </NavLink>
            ))}
          </div>
          <div className="mt-auto flex flex-col items-center gap-3">
            <ThemeToggle />
            <button onClick={toggleRole} disabled={switching} title={isBrand ? "Switch to the artist Studio" : "Switch to the brand Studio"}
              className="w-12 rounded-xl bg-white/[0.05] px-1 py-2 text-[10px] font-semibold leading-tight text-paper/70 hover:bg-white/10 hover:text-paper disabled:opacity-50 sm:w-16">{isBrand ? "Brand" : "Artist"}<br /><span className="font-normal text-paper/45">switch</span></button>
            {user.picture ? <img src={user.picture} alt="" title={user.email} referrerPolicy="no-referrer" className="h-9 w-9 rounded-full" />
              : <span className="grid h-9 w-9 place-items-center rounded-full bg-leaf font-bold text-ink">{(user.name ?? user.email)[0]}</span>}
            <button onClick={() => setEditing(true)} title={isBrand ? "Company profile" : "Artist profile"} aria-label={isBrand ? "Company profile" : "Artist profile"} className="grid h-10 w-10 place-items-center rounded-xl text-paper/60 hover:bg-white/[0.06] hover:text-paper"><UserRound size={18} /></button>
            <button onClick={onSignOut} title="Sign out" aria-label="Sign out" className="grid h-10 w-10 place-items-center rounded-xl text-paper/60 hover:bg-white/[0.06] hover:text-paper"><LogOut size={18} /></button>
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-panel">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] px-4 sm:h-16 sm:px-6">
            <h1 className="sr-only">{title}</h1>
            {isBrand ? <p className="text-sm font-semibold text-paper/80">Brand Studio</p> : <Steps />}
          </header>
          {switchError && <p role="alert" className="px-4 py-2 text-sm text-red-400">{switchError}</p>}
          <main className="min-h-0 flex-1">
            <Routes>
              <Route path="/" element={<Navigate to="/deals" replace />} />
              <Route path="/calendar" element={<CalendarView />} />
              <Route path="/agent" element={<AgentView />} />
              <Route path="/artist" element={<ArtistView />} />
              <Route path="/songs" element={<SongsView />} />
              <Route path="/videos" element={<VideosView />} />
              <Route path="/clips" element={<ClipsView />} />
              <Route path="/messages" element={<MessagesView role={role} />} />
              <Route path="/deals" element={<DealsView accountId={user.sub} role={isBrand ? "brand" : "artist"} />} />
              <Route path="/brand" element={<BrandView />} />
              <Route path="*" element={<Navigate to="/deals" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </StudioProvider>
  );
}

function Steps() {
  const { pathname, search } = useLocation();
  const go = useNavigate();
  const { songs, plans } = useStudio();
  const at = pathname.split("/")[1];
  const campaignView = new URLSearchParams(search).get("view") === "campaigns";
  const steps = [
    { n: 1, label: "Add a released song", done: songs.length > 0, active: at === "songs", onClick: () => go("/songs") },
    { n: 2, label: "Agree on an offer", done: plans.some((p) => p.offerAccepted), active: at === "deals" && !campaignView, onClick: () => go("/deals") },
    { n: 3, label: "Campaign videos", done: false, active: at === "videos", onClick: () => go("/videos") },
    { n: 4, label: "Schedule and post", done: false, active: at === "calendar", onClick: () => go("/calendar") },
    { n: 5, label: "Invoice and payment", done: false, active: at === "deals" && campaignView, onClick: () => go("/deals?view=campaigns") },
  ];
  // Highlight the next step only when it lies ahead of where the user is, never behind the current page.
  const activeIndex = steps.findIndex((s) => s.active);
  const firstOpen = steps.findIndex((s) => !s.done);
  const next = firstOpen > activeIndex ? steps[firstOpen] : undefined;
  return (
      <ol aria-label="Campaign steps" className="flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-1.5 text-sm">
        {steps.map((s, i) => (
          <li key={s.n} className="flex shrink-0 items-center gap-1">
            {i > 0 && <span className="h-px w-3 bg-white/15 sm:w-6" aria-hidden />}
            <button onClick={s.onClick} aria-label={s.label} aria-current={s.active ? "step" : undefined}
              className={`flex min-h-9 items-center gap-2 rounded-full px-2.5 transition sm:px-3 ${s.active ? "bg-sel text-on-sel" : s === next ? "bg-leaf/20 text-leaf ring-1 ring-leaf/50" : "text-paper/60 hover:bg-white/[0.06] hover:text-paper"}`}>
              <span className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${s.done ? "bg-leaf text-ink" : s.active ? "bg-ink text-paper" : "bg-white/10"}`}>{s.done ? <Check size={12} strokeWidth={3} /> : s.n}</span>
              <span className="hidden md:inline">{s.label}</span>
            </button>
          </li>
        ))}
      </ol>
  );
}
