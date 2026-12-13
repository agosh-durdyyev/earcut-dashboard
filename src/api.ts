import { getToken } from "./auth";

export const API = import.meta.env.VITE_API_URL ?? "http://localhost:8787";

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(message: string, status: number, data: Record<string, unknown> = {}) { super(message); this.status = status; this.data = data; }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("content-type", "application/json");
  const r = await fetch(API + path, { ...init, headers });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError((data as { error?: string }).error ?? `Request failed (${r.status})`, r.status, data as Record<string, unknown>);
  return data as T;
}

// Server-sent events over POST (EventSource can't send a body or auth header).
export async function streamPost(path: string, body: unknown, onEvent: (event: string, data: any) => void) {
  const r = await fetch(API + path, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${getToken() ?? ""}` }, body: JSON.stringify(body) });
  if (!r.ok || !r.body) throw new ApiError(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `Request failed (${r.status})`, r.status);
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
      let event = "message", data = "";
      for (const line of chunk.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (data) onEvent(event, JSON.parse(data));
    }
  }
}

// ---- Types (mirror earcut-be) ----
export type Market = { name: string; language: string; tz: string };
export type SongSummary = { songId: string; title: string | null; artist: string | null; durationSec: number; bpm: number; hook?: { start: number; end: number }; hasVideo?: boolean; createdAt: string };
export type Song = { songId: string; title?: string; artist?: string; durationSec: number; bpm: number; beats: number[]; bars: number[]; hook: { start: number; end: number; score: number }; lyrics: { t: number; end: number; text: string }[]; peaks: number[]; lrc?: string; lyricsFrom?: "lrclib" | "transcribed" | "description" | "user"; aiShots?: { src: string; duration: number; line?: string; prompt: string }[]; aiShotsState?: { state: "running" | "done" | "failed"; done: number; total: number; generated?: number; failed?: number; error?: string } };
export type PostStatus = "draft" | "approved" | "scheduled" | "posted";
export type Channel = "instagram" | "tiktok" | "youtube";
export type Promotion = "organic" | "boost";
export type CampaignWindow = { start: string; end: string };
export type Post = { day: number; time: string; template: string; hook: string; angle: string; caption: string; goal: string; status: PostStatus; removed?: boolean; scheduledDate?: string; platform?: Channel; promotion?: Promotion };
export type MarketPlan = { market: string; name: string; language: string; tz: string; localNote: string; posts: Post[] };
export type Brief = { vibe: string; font: string; lyricStyle: string; grade: string; pace: string; background: "footage" | "clips" | "ai" | "gradient"; caption?: string; aiLabel?: boolean; lyrics?: boolean; footageNotes?: string };
export type Direction = { id: string; vibe: string; font: string; lyricStyle: string; grade: string; pace: string; transition: string; textCase: string; caption?: string; vignette: number; background: "footage" | "clips" | "ai" | "gradient"; shots: { concept: string; query: string }[]; rationale: string };
export type Plan = { planId: string; songId?: string; song: { artist: string; title: string }; releaseDate?: string; campaign?: CampaignWindow; createdAt: string; markets: MarketPlan[]; errors: { market: string; error: string }[]; brief?: Brief; direction?: Direction; deal?: Deal; offerAccepted: boolean };
export type PlanSummary = { planId: string; songId?: string; song: { artist: string; title: string }; markets: string[]; releaseDate?: string; createdAt: string; offerAccepted: boolean };
export type ArtistDetails = Partial<Record<"genre" | "bio" | "spotifyUrl" | "pressKitUrl" | "socialLinks" | "audience" | "contentThemes" | "avoid" | "campaignTrack" | "campaignGoal" | "campaignLink", string>>;
export type BrandKit = { id: string; artist: string; sourceUrl: string; palette: [string, string, string]; typography: string; notes: string; tone: string; facts?: string; details?: ArtistDetails };

export const TEMPLATE_LABEL: Record<string, string> = { pov_text: "POV text", reply_to_fan: "Reply to fan", green_screen: "Green screen", lyric_react: "Lyric react" };
export const MARKET_COLOR: Record<string, string> = {
  RO: "#74A54D", EN: "#5B9BD5", ES: "#E0A43A", LATAM: "#D9684A", BR: "#3FA37A", TR: "#C84B5C", PL: "#8A7BD8", DE: "#5B9BD5", FR: "#4FB3BF", IT: "#B58A5A", US: "#9AA3AE",
};
export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

import type { VideoSpec } from "./video/spec";
export type Video = { videoId: string; planId: string; market: string; index: number; template: string; status: "draft" | "queued" | "rendering" | "ready" | "failed"; error: string | null; version: number; renderedVersion: number | null; progress: number | null; downloadUrl: string | null; stale: boolean; spec: VideoSpec; audioUrl: string; previewAudioUrl?: string; voiceoverUrl?: string };

export type Deal = { brand: string; product: string; brief: string; cta: string; image?: string };
