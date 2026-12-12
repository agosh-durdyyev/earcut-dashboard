import { Player, type PlayerRef } from "@remotion/player";
import type { Ref } from "react";
import { EarcutVideo, durationFrames } from "./EarcutVideo";
import type { VideoSpec } from "./spec";

export function Preview({ spec, audioUrl, voiceoverUrl, autoPlay, controls = true, playerRef }: { spec: VideoSpec; audioUrl?: string; voiceoverUrl?: string; autoPlay?: boolean; controls?: boolean; playerRef?: Ref<PlayerRef> }) {
  return (
    <Player ref={playerRef} component={EarcutVideo} inputProps={{ spec, audioUrl, voiceoverUrl }} durationInFrames={durationFrames(spec)} fps={spec.format.fps}
      compositionWidth={spec.format.width} compositionHeight={spec.format.height} controls={controls} autoPlay={autoPlay} loop clickToPlay
      style={{ width: "100%", aspectRatio: "9 / 16", borderRadius: 18, overflow: "hidden", background: "#111" }} acknowledgeRemotionLicense />
  );
}
