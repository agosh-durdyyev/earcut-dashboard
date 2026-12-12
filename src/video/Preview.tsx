import { Player, type PlayerRef } from "@remotion/player";
import { useState, type Ref } from "react";
import { EarcutVideo, durationFrames } from "./EarcutVideo";
import type { VideoSpec } from "./spec";

// lazyAudio: in grids, the song only loads once you touch that player (ten players loading the same MP3 at once
// left playback silent until the downloads finished).
export function Preview({ spec, audioUrl, voiceoverUrl, autoPlay, controls = true, playerRef, lazyAudio }: { spec: VideoSpec; audioUrl?: string; voiceoverUrl?: string; autoPlay?: boolean; controls?: boolean; playerRef?: Ref<PlayerRef>; lazyAudio?: boolean }) {
  const [armed, setArmed] = useState(!lazyAudio);
  return (
    <div onPointerDownCapture={() => setArmed(true)} onKeyDownCapture={() => setArmed(true)} >
      <Player ref={playerRef} component={EarcutVideo} inputProps={{ spec, audioUrl: armed ? audioUrl : undefined, voiceoverUrl: armed ? voiceoverUrl : undefined, audioStart: audioUrl && /[?&]from=/.test(audioUrl) ? 0 : undefined }} durationInFrames={durationFrames(spec)} fps={spec.format.fps}
        compositionWidth={spec.format.width} compositionHeight={spec.format.height} controls={controls} autoPlay={autoPlay} loop clickToPlay numberOfSharedAudioTags={lazyAudio ? 0 : 5}
        style={{ width: "100%", aspectRatio: "9 / 16", borderRadius: 18, overflow: "hidden", background: "#111" }} acknowledgeRemotionLicense />
    </div>
  );
}
