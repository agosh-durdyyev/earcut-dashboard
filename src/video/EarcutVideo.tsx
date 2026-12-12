import { AbsoluteFill, Html5Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/Inter";
import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadMarker } from "@remotion/google-fonts/PermanentMarker";
import { loadFont as loadMono } from "@remotion/google-fonts/SpaceMono";
import type { FootageCut, Layer, Line, Scene, SpecLook, VideoSpec, VoiceoverLayer } from "./spec";

// One component draws any VideoSpec. Used by the browser preview (@remotion/player) and the server renderer.
// Layout keeps text inside TikTok/Reels safe zones (top ~12%, bottom ~22%, right ~12% are covered by app UI).

const { fontFamily } = loadFont("normal", { weights: ["600", "800", "900"], subsets: ["latin", "latin-ext"] });
const latin = { weights: ["400" as const], subsets: ["latin" as const, "latin-ext" as const] };
const anton = loadAnton("normal", latin).fontFamily;
const serif = loadSerif("italic", latin).fontFamily;
const marker = loadMarker("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily;
const mono = loadMono("normal", { weights: ["700"], subsets: ["latin", "latin-ext"] }).fontFamily;

// Typography of the look: lyrics, captions and the end card. Hook boxes stay in the platform-native sans.
type Typo = { fontFamily: string; fontWeight: number; fontStyle?: "italic"; letterSpacing?: number; textTransform?: "uppercase" | "lowercase"; scale: number };
export function typo(look?: Pick<SpecLook, "font" | "textCase">): Typo {
  const textTransform = look?.textCase === "upper" ? "uppercase" as const : look?.textCase === "lower" ? "lowercase" as const : undefined;
  switch (look?.font) {
    case "condensed": return { fontFamily: anton, fontWeight: 400, letterSpacing: 1, textTransform, scale: 1.12 };
    case "editorial": return { fontFamily: serif, fontWeight: 400, fontStyle: "italic", letterSpacing: -1, textTransform, scale: 1.2 };
    case "marker": return { fontFamily: marker, fontWeight: 400, textTransform, scale: 1 };
    case "mono": return { fontFamily: mono, fontWeight: 700, letterSpacing: -2, textTransform, scale: 0.86 };
    default: return { fontFamily, fontWeight: 900, letterSpacing: -1, textTransform, scale: 1 };
  }
}
export const typoCss = ({ scale: _scale, ...t }: Typo): React.CSSProperties => t;

export type EarcutVideoProps = { spec: VideoSpec; audioUrl?: string; voiceoverUrl?: string; audioStart?: number }; // audioStart: where this video starts in the audio file (0 for a pre-cut preview clip)

export const durationFrames = (spec: VideoSpec) => Math.max(1, Math.ceil((spec.song.end - spec.song.start) * spec.format.fps));

export function EarcutVideo({ spec, audioUrl, voiceoverUrl, audioStart }: EarcutVideoProps) {
  const { fps } = spec.format;
  const time = useCurrentFrame() / fps;
  const voice = voiceoverUrl ? spec.voiceover : undefined;
  const narrating = !!voice && time >= voice.start && time < voice.end;
  const volume = voice ? musicVolume(time, voice) : 1;
  return (
    <AbsoluteFill style={{ background: spec.style.bg[0], fontFamily, color: spec.style.text }}>
      {spec.footage?.length ? <Footage spec={spec} cuts={spec.footage} /> : null}
      {spec.scenes.map((s) => (
        <Sequence key={s.id} from={Math.round(s.start * fps)} durationInFrames={Math.max(1, Math.round((s.end - s.start) * fps))} name={`${s.role} ${s.id}`}>
          <SceneView scene={s} spec={spec} narrating={narrating} voiced={!!voice} />
        </Sequence>
      ))}
      <Filter kind={spec.style.filter} />
      {spec.style.look && <GradeOverlay look={spec.style.look} />}
      <VideoBrand voiceLabel={voice?.label} aiLabel={!!spec.style.look?.aiLabel} />
      {spec.partner && <PartnerTag brand={spec.partner.brand} />}
      {audioUrl && <Html5Audio src={audioUrl} trimBefore={Math.round((audioStart ?? spec.song.start) * fps)} volume={volume} />}
      {voice && voiceoverUrl && (
        <Sequence name="AI voice" from={Math.round(voice.start * fps)} durationInFrames={Math.ceil((voice.end - voice.start) * fps)}>
          <Html5Audio src={voiceoverUrl} playbackRate={voice.rate} volume={0.9} />
          <VoiceoverCaptions words={voice.words} rate={voice.rate} accent={spec.style.accent} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
}

function SceneView({ scene, spec, narrating, voiced }: { scene: Scene; spec: VideoSpec; narrating: boolean; voiced: boolean }) {
  return (
    <AbsoluteFill>{scene.layers.map((layer) => {
      if (narrating && layer.type === "lyrics") return null;
      if (voiced && layer.type === "text" && layer.role === "story") {
        if (narrating && scene.role === "body") return null;
        if (scene.role === "hook") layer = { ...layer, position: "top" };
      }
      return <LayerView key={layer.id} layer={layer} spec={spec} scene={scene} />;
    })}</AbsoluteFill>
  );
}

function musicVolume(time: number, voice: VoiceoverLayer) {
  const start = voice.start + voice.words[0].t / voice.rate;
  const end = voice.end;
  return interpolate(time, [start - 0.18, start, end, end + 0.28], [1, 0.15, 0.15, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
}

function VoiceoverCaptions({ words, rate, accent }: { words: Line[]; rate: number; accent: string }) {
  const { fps } = useVideoConfig();
  const time = useCurrentFrame() / fps * rate;
  const phrases: Line[][] = [];
  for (const word of words) {
    const phrase = phrases.at(-1);
    const previous = phrase?.at(-1);
    if (!phrase || !previous || phrase.length === 4 || word.t - previous.end > 0.4) phrases.push([word]);
    else phrase.push(word);
  }
  const phrase = phrases.find((group, i) => {
    const end = Math.min(group.at(-1)!.end + 0.12, phrases[i + 1]?.[0].t ?? Infinity);
    return time >= group[0].t && time < end;
  });
  if (!phrase) return null;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", padding: "0 130px 615px 90px" }}>
      <div style={{ background: "#151515", color: "white", borderRadius: 22, padding: "15px 26px", maxWidth: "100%",
        fontSize: 64, fontWeight: 800, lineHeight: 1.2, textAlign: "center", overflowWrap: "anywhere" }}>
        {phrase.map((word, i) => (
          <span key={i} style={{ color: time >= word.t && time < word.end ? accent : undefined }}>{i > 0 ? " " : ""}{word.text}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
}

// Time helpers: frame inside the Sequence -> seconds inside the whole video
function useTimes(scene: Scene) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { local: frame / fps, global: scene.start + frame / fps, frame, fps };
}
function beatPulse(beats: number[], t: number, amount: number) {
  let d = Infinity;
  for (const b of beats) { const x = t - b; if (x >= 0 && x < d) d = x; }
  return d < 0.25 ? amount * (1 - d / 0.25) : 0;
}

function LayerView({ layer, spec, scene }: { layer: Layer; spec: VideoSpec; scene: Scene }) {
  switch (layer.type) {
    case "background": return <Background layer={layer} spec={spec} scene={scene} />;
    case "text": return <TextLayer layer={layer} spec={spec} scene={scene} />;
    case "reply": return <Reply layer={layer} scene={scene} />;
    case "lyrics": return <Lyrics layer={layer} spec={spec} scene={scene} />;
    case "waveform": return spec.footage?.length ? null : <Waveform layer={layer} spec={spec} scene={scene} />; // footage carries the motion
    case "endcard": return <EndCard layer={layer} spec={spec} scene={scene} />;
    case "product": return <ProductCard layer={layer} scene={scene} />;
  }
}

function Background({ layer, spec, scene }: { layer: Extract<Layer, { type: "background" }>; spec: VideoSpec; scene: Scene }) {
  const { local, global } = useTimes(scene);
  const dur = scene.end - scene.start;
  const zoom = interpolate(local, [0, dur], [1, layer.zoom]) + beatPulse(spec.beats, global, spec.style.pulse);
  const angle = 160 + Math.sin(global * 0.4) * 20;
  if (spec.footage?.length) {
    // Footage plays underneath (see <Footage>); here only a scrim that keeps text readable.
    const end = scene.role === "end" ? interpolate(local, [0, 0.4], [0, 0.5], { extrapolateRight: "clamp" }) : 0;
    return <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.6) 100%), rgba(0,0,0,${end})` }} />;
  }
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})`, filter: GRADE[spec.style.look?.grade ?? "none"] }}>
      {layer.image
        ? <img src={layer.image} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <AbsoluteFill style={{ background: `linear-gradient(${angle}deg, ${layer.colors[0]} 10%, ${layer.colors[1]} 95%)` }} />}
      {!layer.image && <Aurora colors={layer.colors} accent={spec.style.accent} t={global} beat={beatPulse(spec.beats, global, 1)} />}
    </AbsoluteFill>
  );
}

// Moving light for colour backgrounds: drifting colour blobs, a slow light sweep that flares on the beat, and grain.
function Aurora({ colors, accent, t, beat }: { colors: string[]; accent: string; t: number; beat: number }) {
  const blob = (c: string, x: number, y: number, r: number, o: number) =>
    `radial-gradient(circle at ${x}% ${y}%, ${c}${Math.round(o * 255).toString(16).padStart(2, "0")}, transparent ${r}%)`;
  return (
    <>
      <AbsoluteFill style={{ background: [
        blob(accent, 25 + Math.sin(t * 0.45) * 22, 30 + Math.cos(t * 0.35) * 18, 48, 0.55),
        blob(colors[1] ?? accent, 75 + Math.cos(t * 0.3) * 20, 65 + Math.sin(t * 0.4) * 20, 55, 0.6),
        blob("#ffffff", 50 + Math.sin(t * 0.6) * 30, 15 + Math.cos(t * 0.5) * 10, 30, 0.12 + beat * 0.25),
      ].join(", "), filter: "blur(30px)", mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: `linear-gradient(${110 + Math.sin(t * 0.2) * 25}deg, transparent ${38 + Math.sin(t * 0.5) * 20}%, rgba(255,255,255,${0.05 + beat * 0.18}) 50%, transparent ${62 + Math.sin(t * 0.5) * 20}%)`, mixBlendMode: "overlay" }} />
      <AbsoluteFill style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")", opacity: 0.12, mixBlendMode: "overlay" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.55) 100%)" }} />
    </>
  );
}

const POS: Record<string, React.CSSProperties> = {
  top: { justifyContent: "flex-start", paddingTop: 280 },
  center: { justifyContent: "center" },
  bottom: { justifyContent: "flex-end", paddingBottom: 470 },
};

function TextLayer({ layer, spec, scene }: { layer: Extract<Layer, { type: "text" }>; spec: VideoSpec; scene: Scene }) {
  const { local, frame, fps } = useTimes(scene);
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 160 } });
  const fade = interpolate(local, [0, 0.35], [0, 1], { extrapolateRight: "clamp" });
  const text = layer.anim === "type" ? layer.text.slice(0, Math.ceil(interpolate(local, [0, Math.min(1.4, layer.text.length * 0.045)], [0, layer.text.length], { extrapolateRight: "clamp" }))) : layer.text;
  const style: React.CSSProperties = layer.anim === "pop" ? { transform: `scale(${0.6 + 0.4 * pop})`, opacity: pop } : { opacity: layer.anim === "fade" ? fade : 1 };

  // Clean captions: the label-reel look, white text straight on the footage, always at the top.
  const clean = spec.style.look?.caption === "clean" && (layer.role === "hook" || layer.role === "caption");
  const shown: React.CSSProperties = clean && layer.role === "caption" ? {} : style;
  const box = clean
    ? { color: "#fff", fontSize: 64, fontWeight: 800, lineHeight: 1.18, textShadow: "0 2px 4px rgba(0,0,0,0.55), 0 6px 24px rgba(0,0,0,0.45)", letterSpacing: -0.5 }
    : layer.role === "hook" ? { background: "#fff", color: "#111", fontSize: 76, fontWeight: 800, padding: "22px 34px", borderRadius: 22, lineHeight: 1.18 }
    : layer.role === "reaction" ? { background: spec.style.accent, color: "#111", fontSize: 54, fontWeight: 800, padding: "14px 28px", borderRadius: 999 }
    : layer.role === "story" ? { background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 58, fontWeight: 700, padding: "26px 34px", borderRadius: 24, lineHeight: 1.25 }
    : { color: "#fff", fontSize: 60 * typo(spec.style.look).scale, fontWeight: 800, textShadow: "0 4px 18px rgba(0,0,0,0.6)", lineHeight: 1.2, ...(spec.style.look ? typoCss(typo(spec.style.look)) : {}) };

  return (
    <AbsoluteFill style={{ alignItems: "center", padding: "0 130px 0 90px", ...POS[layer.position] }}>
      <div style={{ ...box, ...shown, textAlign: "center", maxWidth: 860, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" } as React.CSSProperties}>{text}</div>
    </AbsoluteFill>
  );
}

function Reply({ layer, scene }: { layer: Extract<Layer, { type: "reply" }>; scene: Scene }) {
  const { frame, fps } = useTimes(scene);
  const s = spring({ frame, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ alignItems: "flex-start", justifyContent: "flex-start", padding: "300px 0 0 90px" }}>
      <div style={{ transform: `translateY(${(1 - s) * -40}px)`, opacity: s, background: "#fff", color: "#111", borderRadius: 26, padding: "22px 30px", maxWidth: 760, display: "flex", gap: 20, alignItems: "center", boxShadow: "0 12px 40px rgba(0,0,0,0.35)" }}>
        <div style={{ width: 64, height: 64, borderRadius: 999, background: "linear-gradient(135deg,#74A54D,#3f7f8f)", flexShrink: 0 }} />
        <div>
          <div style={{ fontSize: 30, color: "#666", fontWeight: 600 }}>Reply to {layer.username}'s comment</div>
          <div style={{ fontSize: 44, fontWeight: 800, marginTop: 4 }}>{layer.comment}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// Word timings inside a line: spread over ~85% of the line, weighted by word length (sung words are rarely even).
function wordTimes(line: Line) {
  const words = line.text.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => w.length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  const span = (line.end - line.t) * 0.85;
  let at = line.t;
  return words.map((text, i) => { const t = at; at += (span * weights[i]) / total; return { text, t, end: at }; });
}

function Lyrics({ layer, spec, scene }: { layer: Extract<Layer, { type: "lyrics" }>; spec: VideoSpec; scene: Scene }) {
  const { global } = useTimes(scene);
  const { fps } = useVideoConfig();
  const i = layer.lines.findIndex((l) => global >= l.t && global < l.end);
  if (i < 0) return null;
  const line = layer.lines[i];
  const look = spec.style.look;
  const ty = typo(look);
  const accent = spec.style.accent;
  const shadow = "drop-shadow(0 4px 18px rgba(0,0,0,0.55))";
  const place: React.CSSProperties = { alignItems: "center", padding: "0 130px 0 90px", ...(layer.position === "bottom" ? { justifyContent: "flex-end", paddingBottom: 660 } : POS.center) };
  const base = layer.position === "center" ? 92 : 68;

  if (look?.lyricStyle === "kinetic") {
    // One word at a time, big, popping on its own timing; alternating colour keeps the rhythm visible.
    const words = wordTimes(line);
    const w = Math.max(0, words.findLastIndex((x) => global >= x.t));
    const word = words[w];
    const pop = spring({ frame: Math.round((global - word.t) * fps), fps, config: { damping: 10, stiffness: 220 } });
    const size = Math.min(210, 1500 / Math.max(4, word.text.length)) * ty.scale;
    const tilt = ((w * 37 + i * 11) % 9) - 4;
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "120px 130px 0 90px" }}>
        <div style={{ ...typoCss(ty), fontSize: size, lineHeight: 1, textAlign: "center", color: w % 2 ? accent : "#fff", transform: `scale(${0.55 + 0.45 * pop}) rotate(${tilt * (1 - pop * 0.5)}deg)`, opacity: Math.min(1, pop * 1.4), filter: shadow, maxWidth: 880, overflowWrap: "anywhere" }}>
          {word.text}
        </div>
      </AbsoluteFill>
    );
  }
  if (look?.lyricStyle === "karaoke" || look?.lyricStyle === "stack") {
    const words = wordTimes(line);
    const stack = look.lyricStyle === "stack";
    return (
      <AbsoluteFill style={place}>
        <div style={{ ...typoCss(ty), fontSize: base * ty.scale * (stack ? 1.08 : 1), lineHeight: 1.12, textAlign: "center", maxWidth: 880, filter: shadow }}>
          {words.map((x, k) => {
            const on = global >= x.t;
            const now = on && global < x.end;
            const enter = interpolate(global, [x.t, x.t + 0.18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const style: React.CSSProperties = stack
              ? { opacity: enter, transform: `translateY(${(1 - enter) * 30}px)`, color: now ? accent : "#fff" }
              : { color: on ? (now ? accent : "#fff") : "rgba(255,255,255,0.5)", transform: `scale(${now ? 1.08 : 1})` };
            return <span key={k} style={{ display: "inline-block", marginRight: "0.25em", ...style }}>{x.text}</span>;
          })}
        </div>
      </AbsoluteFill>
    );
  }
  const progress = interpolate(global, [line.t, line.t + Math.max(0.8, (line.end - line.t) * 0.8)], [0, 100], { extrapolateRight: "clamp" });
  const enter = interpolate(global, [line.t, line.t + 0.2], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={place}>
      <div style={{ ...(look ? typoCss(ty) : { fontWeight: 900 }), opacity: enter, transform: `translateY(${(1 - enter) * 20}px)`, fontSize: base * ty.scale, lineHeight: 1.1, textAlign: "center", maxWidth: 860,
        backgroundImage: `linear-gradient(90deg, ${accent} ${progress}%, #fff ${progress}%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", filter: shadow }}>
        {line.text}
      </div>
    </AbsoluteFill>
  );
}

function Waveform({ layer, spec, scene }: { layer: Extract<Layer, { type: "waveform" }>; spec: VideoSpec; scene: Scene }) {
  const { global } = useTimes(scene);
  const len = spec.song.end - spec.song.start;
  const max = Math.max(...layer.peaks, 0.001);
  const at = global / len;
  const pulse = beatPulse(spec.beats, global, 0.35);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 450 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, height: 120, width: 820 }}>
        {layer.peaks.map((p, i) => {
          const done = i / layer.peaks.length <= at;
          return <div key={i} style={{ flex: 1, borderRadius: 6, height: `${Math.max(8, (p / max) * 100 * (1 + (done ? pulse : 0)))}%`, background: done ? spec.style.accent : "rgba(255,255,255,0.35)" }} />;
        })}
      </div>
    </AbsoluteFill>
  );
}

// "INNA - Cola Song (feat. J Balvin) | Official Music Video" -> { title: "Cola Song", feat: "feat. J Balvin" }
export function cleanTitle(raw: string, artist?: string) {
  let t = raw.replace(/\s*[|｜].*$/, "").replace(/\s*[([](?:official|lyric|audio|video|visuali[sz]er|4k|hd|hq|clip oficial|videoclip)[^)\]]*[)\]]/gi, "").trim();
  if (artist) t = t.replace(new RegExp(`^${artist.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[-–—:]\\s*`, "i"), "");
  const feat = t.match(/\s*[([]?\s*((?:feat\.?|ft\.?|featuring|with)\s+[^)\]]+)[)\]]?\s*$/i);
  if (feat) t = t.slice(0, feat.index).trim();
  return { title: t || raw, feat: feat?.[1].replace(/^(ft\.?|featuring)/i, "feat.") };
}

function EndCard({ layer, spec, scene }: { layer: Extract<Layer, { type: "endcard" }>; spec: VideoSpec; scene: Scene }) {
  const { frame, fps, global } = useTimes(scene);
  const s = spring({ frame, fps, config: { damping: 13 } });
  const s2 = spring({ frame: frame - 6, fps, config: { damping: 14 } });
  const s3 = spring({ frame: frame - 12, fps, config: { damping: 12 } });
  const { title, feat } = cleanTitle(layer.title, layer.artist);
  const size = Math.max(84, Math.min(150, 1500 / Math.max(6, title.length))) * typo(spec.style.look).scale;
  const pulse = 1 + beatPulse(spec.beats, global, 0.04);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 100px", textAlign: "center" }}>
      <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: 8, textTransform: "uppercase", opacity: 0.8 * s, transform: `translateY(${(1 - s) * 20}px)` }}>{layer.artist}</div>
      <div style={{ marginTop: 18, fontSize: size, fontWeight: 900, lineHeight: 0.95, letterSpacing: -2, ...(spec.style.look ? typoCss(typo(spec.style.look)) : {}), textShadow: "0 8px 40px rgba(0,0,0,0.55)", transform: `scale(${(0.8 + 0.2 * s2) * pulse})`, opacity: s2 }}>{title}</div>
      {feat && <div style={{ marginTop: 16, fontSize: 38, fontWeight: 600, opacity: 0.75 * s2 }}>{feat}</div>}
      <div style={{ marginTop: 54, display: "inline-flex", alignItems: "center", gap: 14, background: "rgba(255,255,255,0.12)", border: "2px solid rgba(255,255,255,0.35)", backdropFilter: "blur(8px)", color: "#fff", fontSize: layer.cta.length > 28 ? 34 : 42, fontWeight: 700, padding: "18px 36px", borderRadius: 999, maxWidth: 820, opacity: s3, transform: `translateY(${(1 - s3) * 30}px)` }}>
        <span style={{ width: 14, height: 14, borderRadius: 99, background: spec.style.accent, boxShadow: `0 0 18px ${spec.style.accent}` }} />{layer.cta}
      </div>
    </AbsoluteFill>
  );
}

// CSS colour grades for footage and gradient backgrounds.
const GRADE: Record<string, string | undefined> = {
  natural: "contrast(1.05) saturate(1.05)",
  film: "contrast(1.1) saturate(0.78) sepia(0.16) brightness(0.95)",
  bw: "grayscale(1) contrast(1.28) brightness(0.92)",
  teal_orange: "contrast(1.14) saturate(1.2) hue-rotate(-6deg)",
  vhs: "saturate(1.4) contrast(1.12) blur(0.7px)",
  dream: "brightness(1.08) saturate(0.85) contrast(0.9) blur(0.5px)",
  vivid: "saturate(1.5) contrast(1.16)",
};

// Background clips, cut on the beat, with the look's transition on every cut and a beat pulse.
function Footage({ spec, cuts }: { spec: VideoSpec; cuts: FootageCut[] }) {
  const { fps } = spec.format;
  const time = useCurrentFrame() / fps;
  const look = spec.style.look;
  const cut = [...cuts].reverse().find((c) => time >= c.from);
  const since = cut && cut.from > 0 ? time - cut.from : Infinity;
  const punch = look?.transition === "punch" ? interpolate(since, [0, 0.25], [0.14, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const flash = look?.transition === "flash" ? interpolate(since, [0, 0.16], [0.75, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const dip = look?.transition === "fade" ? interpolate(since, [0, 0.3], [0.7, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const zoom = 1.04 + beatPulse(spec.beats, time, spec.style.pulse) + punch + (cut ? ((time - cut.from) / Math.max(0.5, cut.to - cut.from)) * 0.04 : 0);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, filter: GRADE[look?.grade ?? "natural"] }}>
        {cuts.map((c, i) => (
          <Sequence key={i} from={Math.round(c.from * fps)} durationInFrames={Math.max(1, Math.round((c.to - c.from) * fps))} premountFor={fps} name={`clip ${i + 1}`}>
            <OffthreadVideo src={c.src} muted trimBefore={Math.round(c.offset * fps)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </Sequence>
        ))}
      </AbsoluteFill>
      {flash > 0 && <AbsoluteFill style={{ background: "#fff", opacity: flash }} />}
      {dip > 0 && <AbsoluteFill style={{ background: "#000", opacity: dip }} />}
    </AbsoluteFill>
  );
}

// Texture on top of everything: grain, scanlines, tints and the vignette.
function GradeOverlay({ look }: { look: SpecLook }) {
  const frame = useCurrentFrame();
  const grain = look.grade === "film" || look.grade === "bw" || look.grade === "vhs";
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {look.grade === "teal_orange" && <AbsoluteFill style={{ background: "linear-gradient(160deg, rgba(0,128,140,0.35), rgba(255,140,40,0.3))", mixBlendMode: "soft-light" }} />}
      {look.grade === "dream" && <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 30%, rgba(255,220,240,0.35), transparent 70%)", mixBlendMode: "screen" }} />}
      {look.grade === "vhs" && <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 2px, transparent 2px 5px)", opacity: 0.6 }} />}
      {grain && (
        <AbsoluteFill style={{ opacity: look.grade === "vhs" ? 0.22 : 0.14, mixBlendMode: "overlay" }}>
          <svg width="100%" height="100%"><filter id="lg"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={frame % 10} /></filter><rect width="100%" height="100%" filter="url(#lg)" /></svg>
        </AbsoluteFill>
      )}
      {look.vignette > 0 && <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,${look.vignette}) 100%)` }} />}
    </AbsoluteFill>
  );
}

function Filter({ kind }: { kind: VideoSpec["style"]["filter"] }) {
  const frame = useCurrentFrame();
  if (kind === "warm") return <AbsoluteFill style={{ background: "rgba(255,160,60,0.12)", mixBlendMode: "overlay" }} />;
  if (kind === "mono") return <AbsoluteFill style={{ backdropFilter: "grayscale(1) contrast(1.1)" }} />;
  if (kind === "grain")
    return (
      <AbsoluteFill style={{ opacity: 0.16, mixBlendMode: "overlay" }}>
        <svg width="100%" height="100%"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 8} /></filter><rect width="100%" height="100%" filter="url(#g)" /></svg>
      </AbsoluteFill>
    );
  return null;
}

function VideoBrand({ voiceLabel, aiLabel }: { voiceLabel?: VoiceoverLayer["label"]; aiLabel: boolean }) {
  const tag = [aiLabel && "AI-assisted", voiceLabel].filter(Boolean).join(" · ");
  return (
    <AbsoluteFill style={{ alignItems: "flex-end", justifyContent: "flex-start", padding: "64px 56px 0 0", pointerEvents: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 12px 0 6px", borderRadius: 12, background: "rgba(0,0,0,0.35)", opacity: 0.85 }}>
        <Img src={staticFile("brand/logo-light.png")} alt="Earcut" style={{ width: 118, height: 44, objectFit: "contain" }} />
        {tag && <span style={{ borderLeft: "1px solid rgba(255,255,255,0.25)", paddingLeft: 10, color: "#fff", fontSize: 20, fontWeight: 700 }}>{tag}</span>}
      </div>
    </AbsoluteFill>
  );
}

// Brand deal: the product slides in as a card in the lower third, a gentle float, then slides out before the end card.
function ProductCard({ layer, scene }: { layer: Extract<Layer, { type: "product" }>; scene: Scene }) {
  const { frame, fps, local } = useTimes(scene);
  const dur = scene.end - scene.start;
  const inS = spring({ frame: frame - Math.round(fps * 0.6), fps, config: { damping: 14 } });
  const out = interpolate(local, [dur - 0.5, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const x = (1 - inS) * 520 + out * 520;
  const float = Math.sin(local * 2.2) * 6;
  return (
    <AbsoluteFill style={{ alignItems: "flex-end", justifyContent: "flex-start", padding: "130px 56px 0 0", pointerEvents: "none" }}>
      <div style={{ transform: `translate(${x}px, ${float}px) rotate(-2deg)`, display: "flex", alignItems: "center", gap: 18, background: "#fff", color: "#111", borderRadius: 28, padding: 16, paddingRight: 28, maxWidth: 560, boxShadow: "0 18px 50px rgba(0,0,0,0.45)" }}>
        {layer.image && <Img src={layer.image} style={{ width: 120, height: 120, objectFit: "contain", borderRadius: 16, background: "#f3f3f3" }} />}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: "#777", textTransform: "uppercase", letterSpacing: 2 }}>{layer.brand}</div>
          <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1, marginTop: 4 }}>{layer.product}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// Ad disclosure, visible for the whole video.
function PartnerTag({ brand }: { brand: string }) {
  return (
    <AbsoluteFill style={{ alignItems: "flex-start", justifyContent: "flex-start", padding: "70px 0 0 56px", pointerEvents: "none" }}>
      <div style={{ background: "rgba(0,0,0,0.5)", color: "#fff", fontSize: 24, fontWeight: 700, padding: "8px 16px", borderRadius: 12 }}>Paid partnership · {brand}</div>
    </AbsoluteFill>
  );
}
