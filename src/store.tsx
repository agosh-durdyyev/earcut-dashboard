import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Market, type PlanSummary, type SongSummary } from "./api";

// Studio-wide selection (song, plan, markets) and lists, shared by Calendar, Agent and Songs.
type Studio = {
  songs: SongSummary[]; plans: PlanSummary[]; markets: Record<string, Market>;
  songId?: string; planId?: string; marketFilter: string[];
  setSongId(id?: string): void; setPlanId(id?: string): void; setMarketFilter(m: string[]): void;
  refresh(): Promise<void>; loaded: boolean;
};
const Ctx = createContext<Studio | null>(null);
const KEY = "earcut.studio";

function load(): { songId?: string; planId?: string } { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } }

export function StudioProvider({ children }: { children: ReactNode }) {
  const saved = load();
  const [songs, setSongs] = useState<SongSummary[]>([]);
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [markets, setMarkets] = useState<Record<string, Market>>({});
  const [songId, setSongId] = useState<string | undefined>(saved.songId);
  const [planId, setPlanId] = useState<string | undefined>(saved.planId);
  const [marketFilter, setMarketFilter] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const [s, p, m] = await Promise.all([
      api<{ songs: SongSummary[] }>("/songs"), api<{ plans: PlanSummary[] }>("/plans"), api<{ markets: Record<string, Market> }>("/markets"),
    ]);
    setSongs(s.songs); setPlans(p.plans); setMarkets(m.markets); setLoaded(true);
    setSongId((cur) => (cur && s.songs.some((x) => x.songId === cur) ? cur : s.songs[0]?.songId));
    setPlanId((cur) => (cur && p.plans.some((x) => x.planId === cur) ? cur : p.plans[0]?.planId));
  }, []);

  useEffect(() => { refresh().catch(() => setLoaded(true)); }, [refresh]);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ songId, planId })); } catch { /* ignore */ } }, [songId, planId]);

  return <Ctx.Provider value={{ songs, plans, markets, songId, planId, marketFilter, setSongId, setPlanId, setMarketFilter, refresh, loaded }}>{children}</Ctx.Provider>;
}

export function useStudio() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStudio outside StudioProvider");
  return v;
}
