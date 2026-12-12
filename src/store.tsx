import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Market, type PlanSummary, type SongSummary } from "./api";

// Studio-wide selection (song, plan, markets) and lists, shared by Calendar, Agent and Songs.
type Studio = {
  songs: SongSummary[]; plans: PlanSummary[]; markets: Record<string, Market>; footage: boolean; aiVideo: boolean;
  songId?: string; planId?: string; marketFilter: string[];
  setSongId(id?: string): void; setPlanId(id?: string): void; setMarketFilter(m: string[]): void;
  refresh(): Promise<void>; loaded: boolean; loadErrors: { songs: boolean; plans: boolean };
};
const Ctx = createContext<Studio | null>(null);
const KEY = "earcut.studio";

function load(): { songId?: string; planId?: string } { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } }

export function StudioProvider({ children }: { children: ReactNode }) {
  const saved = load();
  const [songs, setSongs] = useState<SongSummary[]>([]);
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [markets, setMarkets] = useState<Record<string, Market>>({});
  const [footage, setFootage] = useState(false);
  const [aiVideo, setAiVideo] = useState(false);
  const [songId, setSongId] = useState<string | undefined>(saved.songId);
  const [planId, setPlanId] = useState<string | undefined>(saved.planId);
  const [marketFilter, setMarketFilter] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadErrors, setLoadErrors] = useState({ songs: false, plans: false });

  const refresh = useCallback(async () => {
    const [songsResult, plansResult, marketsResult] = await Promise.allSettled([
      api<{ songs: SongSummary[] }>("/songs"), api<{ plans: PlanSummary[] }>("/plans"), api<{ markets: Record<string, Market>; footage?: boolean; aiVideo?: boolean }>("/markets"),
    ]);
    if (songsResult.status === "fulfilled") {
      const { songs } = songsResult.value;
      setSongs(songs);
      setSongId((cur) => (cur && songs.some((x) => x.songId === cur) ? cur : songs[0]?.songId));
    }
    if (plansResult.status === "fulfilled") {
      const { plans } = plansResult.value;
      setPlans(plans);
      setPlanId((cur) => (cur && plans.some((x) => x.planId === cur) ? cur : plans[0]?.planId));
    }
    if (marketsResult.status === "fulfilled") { setMarkets(marketsResult.value.markets); setFootage(!!marketsResult.value.footage); setAiVideo(!!marketsResult.value.aiVideo); }
    setLoadErrors({ songs: songsResult.status === "rejected", plans: plansResult.status === "rejected" });
    setLoaded(true);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ songId, planId })); } catch { /* ignore */ } }, [songId, planId]);

  return <Ctx.Provider value={{ songs, plans, markets, footage, aiVideo, songId, planId, marketFilter, setSongId, setPlanId, setMarketFilter, refresh, loaded, loadErrors }}>{children}</Ctx.Provider>;
}

export function useStudio() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStudio outside StudioProvider");
  return v;
}
