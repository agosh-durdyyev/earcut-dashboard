// Copied from earcut-be/src/video.ts — keep in sync.
export type Line = { t: number; end: number; text: string };
export type Layer =
  | { id: string; type: "background"; colors: [string, string]; image?: string; zoom: number }
  | { id: string; type: "text"; role: "hook" | "caption" | "reaction" | "story"; text: string; anim: "pop" | "type" | "fade"; position: "top" | "center" | "bottom" }
  | { id: string; type: "reply"; username: string; comment: string }
  | { id: string; type: "lyrics"; lines: Line[]; position: "center" | "bottom" }
  | { id: string; type: "waveform"; peaks: number[] }
  | { id: string; type: "endcard"; title: string; artist: string; cta: string };
export type Scene = { id: string; role: "hook" | "body" | "end"; start: number; end: number; layers: Layer[] };
export type VideoSpec = {
  version: number;
  template: string;
  format: { width: number; height: number; fps: number };
  song: { songId: string; start: number; end: number; title: string; artist: string };
  style: { accent: string; text: string; bg: [string, string]; filter: "none" | "grain" | "warm" | "mono"; captionPosition: "top" | "center"; pulse: number };
  beats: number[]; // seconds from video start, for beat-synced motion
  scenes: Scene[];
  label: "ai_assisted";
  market?: string;
};
