// Copied from earcut-be/src/video.ts — keep in sync.
export type Line = { t: number; end: number; text: string };
export type VoiceoverLayer = {
  type: "voiceover";
  hash: string;
  voiceId: string;
  label: "AI voice";
  start: number;
  end: number;
  rate: number;
  words: Line[]; // timings in the source audio, before playback-rate adjustment
};
export type Layer =
  | { id: string; type: "background"; colors: [string, string]; image?: string; zoom: number }
  | { id: string; type: "text"; role: "hook" | "caption" | "reaction" | "story"; text: string; anim: "pop" | "type" | "fade"; position: "top" | "center" | "bottom" }
  | { id: string; type: "reply"; username: string; comment: string }
  | { id: string; type: "lyrics"; lines: Line[]; position: "center" | "bottom" }
  | { id: string; type: "waveform"; peaks: number[] }
  | { id: string; type: "endcard"; title: string; artist: string; cta: string }
  | { id: string; type: "product"; image?: string; brand: string; product: string };
export type Scene = { id: string; role: "hook" | "body" | "end"; start: number; end: number; layers: Layer[] };
export type VideoSpec = {
  version: number;
  template: string;
  format: { width: number; height: number; fps: number };
  song: { songId: string; start: number; end: number; title: string; artist: string };
  style: { accent: string; text: string; bg: [string, string]; filter: "none" | "grain" | "warm" | "mono"; captionPosition: "top" | "center"; pulse: number; look?: SpecLook };
  beats: number[]; // seconds from video start, for beat-synced motion
  scenes: Scene[];
  voiceover?: VoiceoverLayer; // spans scenes on the video timeline
  brandPalette?: [string, string, string];
  footage?: FootageCut[]; // background clips on the video timeline, cut on the beat
  credits?: { author: string; page: string }[];
  partner?: { brand: string }; // paid partnership: shown as a tag for the whole video
  clean?: boolean; // generated videos: footage and music only, no text, cards or logo (the partner tag stays)
  label: "ai_assisted";
  market?: string;
  source?: { hook: string; caption: string; template: string; look?: string; visuals?: string }; // the post (and look) this was built from; a change triggers a new version
};
export type SpecLook = {
  vibe: string;
  font: "bold" | "condensed" | "editorial" | "marker" | "mono";
  lyricStyle: "wipe" | "karaoke" | "kinetic" | "stack";
  grade: "natural" | "film" | "bw" | "teal_orange" | "vhs" | "dream" | "vivid";
  transition: "cut" | "flash" | "punch" | "fade";
  textCase: "none" | "upper" | "lower";
  caption?: "clean" | "box";
  vignette: number;
  aiLabel?: boolean;
};
export type FootageCut = { src: string; from: number; to: number; offset: number; sourceDuration?: number };
