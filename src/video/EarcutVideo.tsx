import { AbsoluteFill, Html5Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/Inter";
import type { Layer, Scene, VideoSpec } from "./spec";

// One component draws any VideoSpec. Used by the browser preview (@remotion/player) and the server renderer.
// Layout keeps text inside TikTok/Reels safe zones (top ~12%, bottom ~22%, right ~12% are covered by app UI).

const { fontFamily } = loadFont("normal", { weights: ["600", "800", "900"], subsets: ["latin", "latin-ext"] });

export type EarcutVideoProps = { spec: VideoSpec; audioUrl?: string };

export const durationFrames = (spec: VideoSpec) => Math.max(1, Math.ceil((spec.song.end - spec.song.start) * spec.format.fps));

export function EarcutVideo({ spec, audioUrl }: EarcutVideoProps) {
  const { fps } = spec.format;
  return (
    <AbsoluteFill style={{ background: spec.style.bg[0], fontFamily, color: spec.style.text }}>
      {spec.scenes.map((s) => (
        <Sequence key={s.id} from={Math.round(s.start * fps)} durationInFrames={Math.max(1, Math.round((s.end - s.start) * fps))} name={`${s.role} ${s.id}`}>
          <SceneView scene={s} spec={spec} />
        </Sequence>
      ))}
      <Filter kind={spec.style.filter} />
      <AiLabel />
      {audioUrl && <Html5Audio src={audioUrl} trimBefore={Math.round(spec.song.start * fps)} />}
    </AbsoluteFill>
  );
}

function SceneView({ scene, spec }: { scene: Scene; spec: VideoSpec }) {
  return <AbsoluteFill>{scene.layers.map((l) => <LayerView key={l.id} layer={l} spec={spec} scene={scene} />)}</AbsoluteFill>;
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
    case "waveform": return <Waveform layer={layer} spec={spec} scene={scene} />;
    case "endcard": return <EndCard layer={layer} spec={spec} scene={scene} />;
  }
}

function Background({ layer, spec, scene }: { layer: Extract<Layer, { type: "background" }>; spec: VideoSpec; scene: Scene }) {
  const { local, global } = useTimes(scene);
  const dur = scene.end - scene.start;
  const zoom = interpolate(local, [0, dur], [1, layer.zoom]) + beatPulse(spec.beats, global, spec.style.pulse);
  const angle = 160 + Math.sin(global * 0.4) * 20;
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
      {layer.image
        ? <img src={layer.image} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <AbsoluteFill style={{ background: `linear-gradient(${angle}deg, ${layer.colors[0]} 10%, ${layer.colors[1]} 95%)` }} />}
      {/* soft light blobs so plain gradients feel filmed, not flat */}
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${30 + Math.sin(global * 0.7) * 15}% ${35 + Math.cos(global * 0.5) * 10}%, rgba(255,255,255,0.16), transparent 45%)` }} />
    </AbsoluteFill>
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

  const box =
    layer.role === "hook" ? { background: "#fff", color: "#111", fontSize: 76, fontWeight: 800, padding: "22px 34px", borderRadius: 22, lineHeight: 1.18 }
    : layer.role === "reaction" ? { background: spec.style.accent, color: "#111", fontSize: 54, fontWeight: 800, padding: "14px 28px", borderRadius: 999 }
    : layer.role === "story" ? { background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 58, fontWeight: 700, padding: "26px 34px", borderRadius: 24, lineHeight: 1.25 }
    : { color: "#fff", fontSize: 60, fontWeight: 800, textShadow: "0 4px 18px rgba(0,0,0,0.6)", lineHeight: 1.2 };

  return (
    <AbsoluteFill style={{ alignItems: "center", padding: "0 130px 0 90px", ...POS[layer.position] }}>
      <div style={{ ...box, ...style, textAlign: "center", maxWidth: 860, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" } as React.CSSProperties}>{text}</div>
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

function Lyrics({ layer, spec, scene }: { layer: Extract<Layer, { type: "lyrics" }>; spec: VideoSpec; scene: Scene }) {
  const { global } = useTimes(scene);
  const i = layer.lines.findIndex((l) => global >= l.t && global < l.end);
  if (i < 0) return null;
  const line = layer.lines[i];
  const progress = interpolate(global, [line.t, line.t + Math.max(0.8, (line.end - line.t) * 0.8)], [0, 100], { extrapolateRight: "clamp" });
  const enter = interpolate(global, [line.t, line.t + 0.2], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ alignItems: "center", padding: "0 130px 0 90px", ...(layer.position === "bottom" ? { justifyContent: "flex-end", paddingBottom: 660 } : POS.center) }}>
      <div style={{ opacity: enter, transform: `translateY(${(1 - enter) * 20}px)`, fontSize: layer.position === "center" ? 92 : 68, fontWeight: 900, lineHeight: 1.1, textAlign: "center", maxWidth: 860,
        backgroundImage: `linear-gradient(90deg, ${spec.style.accent} ${progress}%, #fff ${progress}%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", filter: "drop-shadow(0 4px 14px rgba(0,0,0,0.5))" }}>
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

function EndCard({ layer, spec, scene }: { layer: Extract<Layer, { type: "endcard" }>; spec: VideoSpec; scene: Scene }) {
  const { frame, fps } = useTimes(scene);
  const s = spring({ frame, fps, config: { damping: 13 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 110px", textAlign: "center" }}>
      <div style={{ transform: `scale(${0.85 + 0.15 * s})`, opacity: s }}>
        <div style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, letterSpacing: -3 }}>{layer.title}</div>
        <div style={{ fontSize: 56, fontWeight: 600, marginTop: 18, opacity: 0.85 }}>{layer.artist}</div>
        <div style={{ display: "inline-block", marginTop: 46, background: spec.style.accent, color: "#111", fontSize: 44, fontWeight: 800, padding: "18px 40px", borderRadius: 999, maxWidth: 820 }}>{layer.cta}</div>
      </div>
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

function AiLabel() {
  return (
    <AbsoluteFill style={{ alignItems: "flex-start", justifyContent: "flex-start", padding: "190px 0 0 70px" }}>
      <div style={{ background: "rgba(0,0,0,0.45)", color: "#fff", fontSize: 26, fontWeight: 700, padding: "8px 16px", borderRadius: 10, letterSpacing: 0.5 }}>AI-assisted</div>
    </AbsoluteFill>
  );
}
