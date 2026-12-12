import { Player } from "@remotion/player";
import { EarcutVideo, durationFrames } from "./EarcutVideo";
import type { VideoSpec } from "./spec";

export function Preview({ spec, audioUrl, autoPlay, controls = true }: { spec: VideoSpec; audioUrl?: string; autoPlay?: boolean; controls?: boolean }) {
  return (
    <Player component={EarcutVideo} inputProps={{ spec, audioUrl }} durationInFrames={durationFrames(spec)} fps={spec.format.fps}
      compositionWidth={spec.format.width} compositionHeight={spec.format.height} controls={controls} autoPlay={autoPlay} loop clickToPlay
      style={{ width: "100%", aspectRatio: "9 / 16", borderRadius: 18, overflow: "hidden", background: "#111" }} acknowledgeRemotionLicense />
  );
}
